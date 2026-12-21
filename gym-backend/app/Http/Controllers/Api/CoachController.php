<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Membership;
use App\Models\MembershipPackage;
use App\Models\RescheduleRequest;
use App\Models\Schedule;
use App\Models\User;
use App\Services\WhatsAppOutboxService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CoachController extends Controller
{
    public function packages(Request $request): JsonResponse
    {
        $coach = $request->user();
        abort_unless($coach->is_active, 403);

        $canManagePilates = $coach->coachCategories()
            ->where('class_category', 'Pilates')
            ->exists();
        if (! $canManagePilates) {
            return response()->json(['packages' => []]);
        }

        $packages = MembershipPackage::query()
            ->where('is_active', true)
            ->where('package_type', 'class')
            ->where('class_category', 'Pilates')
            ->orderBy('name')
            ->get();

        return response()->json(['packages' => $packages]);
    }

    public function updatePilatesPrice(Request $request, MembershipPackage $membershipPackage): JsonResponse
    {
        $coach = $request->user();
        abort_unless($coach->is_active, 403);
        abort_unless(
            $membershipPackage->is_active
                && $membershipPackage->package_type === 'class'
                && $membershipPackage->class_category === 'Pilates'
                && $coach->coachCategories()->where('class_category', 'Pilates')->exists(),
            404
        );

        $validated = $request->validate([
            'price' => ['required', 'numeric', 'min:1', 'max:9999999999'],
        ]);
        $membershipPackage->update(['price' => $validated['price']]);

        return response()->json([
            'message' => 'Harga Pilates berhasil diperbarui.',
            'package' => $membershipPackage->fresh(),
        ]);
    }

    public function dashboard(Request $request): JsonResponse
    {
        $coach = $request->user();

        return response()->json([
            'stats' => [
                'members' => Membership::query()
                    ->where('assigned_coach_id', $coach->id)
                    ->where('status', 'active')
                    ->whereDate('end_date', '>=', today())
                    ->distinct('user_id')
                    ->count('user_id'),
                'today_schedules' => Schedule::query()
                    ->where('coach_id', $coach->id)
                    ->where('status', 'scheduled')
                    ->whereDate('start_at', today())
                    ->count(),
                'pending_reschedules' => RescheduleRequest::query()
                    ->where('coach_id', $coach->id)
                    ->where('status', 'pending')
                    ->count(),
            ],
        ]);
    }

    public function members(Request $request): JsonResponse
    {
        $memberships = Membership::query()
            ->with(['user:id,name,email,phone', 'package:id,name,class_category,sessions_count'])
            ->withCount(['schedules as planned_sessions' => fn ($query) => $query->where('status', 'scheduled')])
            ->where('assigned_coach_id', $request->user()->id)
            ->where('status', 'active')
            ->whereDate('end_date', '>=', today())
            ->whereHas('package', fn ($query) => $query->where('package_type', 'class'))
            ->orderBy('end_date')
            ->get();

        return response()->json(['memberships' => $memberships]);
    }

    public function scheduledSessions(Request $request): JsonResponse
    {
        $validated = $request->validate(['date' => ['nullable', 'date']]);
        $date = $validated['date'] ?? today()->toDateString();
        $schedules = Schedule::query()
            ->with(['member:id,name', 'membership.package:id,name,class_category'])
            ->where('coach_id', $request->user()->id)
            ->whereDate('start_at', $date)
            ->where('status', 'scheduled')
            ->orderBy('start_at')
            ->get();

        return response()->json(['schedules' => $schedules]);
    }

    public function schedules(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'member_id' => ['required', 'integer', 'exists:users,id'],
            'start_at' => ['required', 'date', 'after:now'],
            'end_at' => ['required', 'date', 'after:start_at'],
        ]);

        $schedule = DB::transaction(function () use ($request, $validated) {
            $coach = User::query()->lockForUpdate()->findOrFail($request->user()->id);
            if (! $coach->is_active) {
                throw ValidationException::withMessages(['coach' => ['Akun coach tidak aktif.']]);
            }

            $membership = Membership::query()
                ->with('package')
                ->where('user_id', $validated['member_id'])
                ->where('assigned_coach_id', $coach->id)
                ->where('status', 'active')
                ->whereDate('end_date', '>=', today())
                ->lockForUpdate()
                ->latest('end_date')
                ->first();

            if (! $membership || $membership->package->package_type !== 'class') {
                throw ValidationException::withMessages([
                    'member_id' => ['Member kelas aktif tidak ditemukan pada daftar binaan Anda.'],
                ]);
            }

            $plannedSessions = Schedule::query()
                ->where('membership_id', $membership->id)
                ->where('status', 'scheduled')
                ->count();

            if ($membership->sessions_remaining !== null && $plannedSessions >= $membership->sessions_remaining) {
                throw ValidationException::withMessages([
                    'member_id' => ['Jadwal tidak dapat ditambah karena seluruh sisa kuota sudah terjadwal.'],
                ]);
            }

            $start = Carbon::parse($validated['start_at']);
            $end = Carbon::parse($validated['end_at']);
            $conflict = Schedule::query()
                ->with('member:id,name')
                ->where('coach_id', $coach->id)
                ->where('status', 'scheduled')
                ->where('start_at', '<', $end)
                ->where('end_at', '>', $start)
                ->first();

            if ($conflict) {
                throw ValidationException::withMessages([
                    'start_at' => ["Jadwal bentrok dengan member {$conflict->member->name} pada pukul {$conflict->start_at->format('H.i')} - {$conflict->end_at->format('H.i')}."],
                ]);
            }

            return Schedule::create([
                'membership_id' => $membership->id,
                'member_id' => $membership->user_id,
                'coach_id' => $coach->id,
                'start_at' => $start,
                'end_at' => $end,
                'status' => 'scheduled',
            ])->load(['member:id,name', 'membership.package:id,name,class_category']);
        });

        return response()->json(['message' => 'Jadwal berhasil dibuat.', 'schedule' => $schedule], 201);
    }

    public function reschedules(Request $request): JsonResponse
    {
        $requests = RescheduleRequest::query()
            ->with([
                'member:id,name,email,phone',
                'schedule:id,membership_id,member_id,coach_id,start_at,end_at,status',
                'schedule.membership.package:id,name,class_category',
            ])
            ->where('coach_id', $request->user()->id)
            ->where('status', 'pending')
            ->orderBy('created_at')
            ->get();

        return response()->json(['requests' => $requests]);
    }

    public function approveReschedule(
        Request $request,
        RescheduleRequest $rescheduleRequest,
        WhatsAppOutboxService $outbox
    ): JsonResponse {
        $result = DB::transaction(function () use ($request, $rescheduleRequest, $outbox) {
            $pending = RescheduleRequest::query()
                ->with('member:id,name,phone')
                ->lockForUpdate()
                ->findOrFail($rescheduleRequest->id);

            if ($pending->coach_id !== $request->user()->id || $pending->status !== 'pending') {
                throw ValidationException::withMessages(['request' => ['Permintaan tidak tersedia atau sudah ditinjau.']]);
            }

            User::query()->whereKey($pending->coach_id)->lockForUpdate()->firstOrFail();
            $schedule = Schedule::query()->lockForUpdate()->findOrFail($pending->schedule_id);
            if ($schedule->status !== 'scheduled' || $pending->proposed_start_at->lte(now())) {
                throw ValidationException::withMessages(['request' => ['Jadwal lama tidak aktif atau waktu usulan sudah lewat.']]);
            }

            $conflict = Schedule::query()
                ->with('member:id,name')
                ->where('coach_id', $pending->coach_id)
                ->where('status', 'scheduled')
                ->where('id', '!=', $schedule->id)
                ->where('start_at', '<', $pending->proposed_end_at)
                ->where('end_at', '>', $pending->proposed_start_at)
                ->first();

            if ($conflict) {
                throw ValidationException::withMessages([
                    'request' => ["Jadwal bentrok dengan member {$conflict->member->name} pada pukul {$conflict->start_at->format('H.i')} - {$conflict->end_at->format('H.i')}."],
                ]);
            }

            $schedule->update([
                'start_at' => $pending->proposed_start_at,
                'end_at' => $pending->proposed_end_at,
                'is_reminded' => false,
            ]);
            $pending->update(['status' => 'approved', 'reviewed_at' => now(), 'coach_note' => null]);

            $outbox->queue(
                $pending->member,
                'reschedule_approved',
                "Pengajuan perubahan jadwal Anda telah disetujui. Jadwal baru: {$pending->proposed_start_at->format('d-m-Y H.i')}.",
                "reschedule-reviewed:{$pending->id}"
            );

            return $pending->fresh(['schedule', 'member']);
        });

        return response()->json(['message' => 'Reschedule disetujui.', 'request' => $result]);
    }

    public function rejectReschedule(
        Request $request,
        RescheduleRequest $rescheduleRequest,
        WhatsAppOutboxService $outbox
    ): JsonResponse {
        $validated = $request->validate([
            'coach_note' => ['required', 'string', 'min:5', 'max:1000'],
        ]);

        $result = DB::transaction(function () use ($request, $rescheduleRequest, $validated, $outbox) {
            $pending = RescheduleRequest::query()
                ->with('member:id,name,phone')
                ->lockForUpdate()
                ->findOrFail($rescheduleRequest->id);

            if ($pending->coach_id !== $request->user()->id || $pending->status !== 'pending') {
                throw ValidationException::withMessages(['request' => ['Permintaan tidak tersedia atau sudah ditinjau.']]);
            }

            $pending->update([
                'status' => 'rejected',
                'coach_note' => $validated['coach_note'],
                'reviewed_at' => now(),
            ]);

            $outbox->queue(
                $pending->member,
                'reschedule_rejected',
                "Pengajuan perubahan jadwal ditolak. Catatan coach: {$validated['coach_note']}",
                "reschedule-reviewed:{$pending->id}"
            );

            return $pending->fresh(['schedule', 'member']);
        });

        return response()->json(['message' => 'Reschedule ditolak.', 'request' => $result]);
    }
}
