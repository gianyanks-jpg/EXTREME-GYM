<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Membership;
use App\Models\MembershipPackage;
use App\Models\MembershipRequest;
use App\Models\Attendance;
use App\Models\RescheduleRequest;
use App\Models\Schedule;
use App\Services\MembershipRequestService;
use App\Services\WhatsAppOutboxService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class MemberController extends Controller
{
    public function dashboard(Request $request): JsonResponse
    {
        $user = $request->user();
        $membership = $user->memberships()
            ->with(['package', 'coach:id,name,phone'])
            ->whereIn('status', ['active', 'expired', 'superseded'])
            ->orderByDesc('end_date')
            ->first();

        if ($membership && $membership->status === 'active' && $membership->end_date->lt(today())) {
            $membership->update(['status' => 'expired']);
            $membership->status = 'expired';
        }

        $pendingRequest = MembershipRequest::query()
            ->with('package:id,name,package_type,class_category,duration_days,sessions_count,price')
            ->where('user_id', $user->id)
            ->whereIn('status', ['pending', 'pending_cash'])
            ->latest('submitted_at')
            ->first();

        $nextSchedule = Schedule::query()
            ->with(['membership.package:id,name,class_category', 'coach:id,name'])
            ->where('member_id', $user->id)
            ->where('status', 'scheduled')
            ->where('start_at', '>=', now())
            ->orderBy('start_at')
            ->first();

        return response()->json([
            'membership' => $membership,
            'pending_request' => $pendingRequest,
            'next_schedule' => $nextSchedule,
            'attendance_count' => Attendance::query()->where('user_id', $user->id)->count(),
            'remaining_days' => $membership && $membership->status === 'active'
                ? max(0, today()->diffInDays($membership->end_date, false))
                : 0,
        ]);
    }

    public function packages(): JsonResponse
    {
        return response()->json([
            'packages' => MembershipPackage::query()
                ->where('is_active', true)
                ->orderBy('package_type')
                ->orderBy('price')
                ->get(),
            'fees' => [
                'registration_fee' => (int) config('gym.registration_fee'),
                'walk_in_daily_fee' => (int) config('gym.walk_in_default_price'),
                'gym_member_visit_fee' => (int) config('gym.gym_member_visit_fee'),
            ],
        ]);
    }

    public function membershipRequests(Request $request): JsonResponse
    {
        $requests = MembershipRequest::query()
            ->with(['package:id,name,package_type,class_category,duration_days,sessions_count,price', 'coach:id,name'])
            ->where('user_id', $request->user()->id)
            ->latest('submitted_at')
            ->paginate(20);

        return response()->json(['requests' => $requests]);
    }

    public function storeMembershipRequest(
        Request $request,
        MembershipRequestService $membershipRequests
    ): JsonResponse {
        $validated = $request->validate([
            'package_id' => ['required', 'integer', 'exists:membership_packages,id'],
            'payment_method' => ['required', Rule::in(['transfer', 'cash'])],
            'payment_proof' => ['nullable', 'required_if:payment_method,transfer', 'image', 'mimes:jpg,jpeg,png', 'max:2048'],
        ]);

        $package = MembershipPackage::query()
            ->whereKey($validated['package_id'])
            ->where('is_active', true)
            ->first();

        if (! $package) {
            throw ValidationException::withMessages([
                'package_id' => ['Paket tidak tersedia. Silakan pilih paket aktif.'],
            ]);
        }

        if ($package->package_type === 'class' && (float) $package->price <= 0) {
            throw ValidationException::withMessages([
                'package_id' => ['Harga paket kelas belum ditentukan. Silakan pilih paket lain.'],
            ]);
        }

        $currentMembership = Membership::query()
            ->where('user_id', $request->user()->id)
            ->where('status', 'active')
            ->whereDate('end_date', '>=', today())
            ->latest('end_date')
            ->first();

        $previousMembership = $currentMembership ?? Membership::query()
            ->where('user_id', $request->user()->id)
            ->latest('end_date')
            ->first();

        $requestType = 'registration';
        if ($previousMembership) {
            $requestType = $previousMembership->package_id === $package->id ? 'renewal' : 'upgrade';
        }

        $membershipRequest = $membershipRequests->create(
            $request->user(),
            $package,
            $validated['payment_method'],
            $request->file('payment_proof'),
            $requestType,
            $previousMembership
        );

        return response()->json([
            'message' => 'Pengajuan membership berhasil dikirim dan menunggu verifikasi Admin.',
            'request' => $membershipRequest->load('package'),
        ], 201);
    }

    public function schedules(Request $request): JsonResponse
    {
        $schedules = Schedule::query()
            ->with(['membership.package:id,name,class_category', 'coach:id,name'])
            ->with(['rescheduleRequests' => fn ($query) => $query
                ->where('status', 'pending')
                ->select('id', 'schedule_id', 'status', 'proposed_start_at', 'proposed_end_at')])
            ->where('member_id', $request->user()->id)
            ->orderByDesc('start_at')
            ->paginate(30);
        $cutoff = (int) config('gym.reschedule_cutoff_hours', 4);
        $schedules->getCollection()->transform(function (Schedule $schedule) use ($cutoff) {
            $hasPendingRequest = $schedule->rescheduleRequests->contains('status', 'pending');
            $schedule->setAttribute(
                'can_reschedule',
                $schedule->status === 'scheduled'
                    && $schedule->start_at->greaterThan(now()->addHours($cutoff))
                    && ! $hasPendingRequest
            );

            return $schedule;
        });

        return response()->json([
            'schedules' => $schedules,
            'reschedule_cutoff_hours' => (int) config('gym.reschedule_cutoff_hours', 4),
        ]);
    }

    public function requestReschedule(
        Request $request,
        Schedule $schedule,
        WhatsAppOutboxService $outbox
    ): JsonResponse {
        $validated = $request->validate([
            'proposed_start_at' => ['required', 'date', 'after:now'],
            'proposed_end_at' => ['required', 'date', 'after:proposed_start_at'],
            'reason' => ['required', 'string', 'min:5', 'max:1000'],
        ]);

        $reschedule = DB::transaction(function () use ($request, $schedule, $validated, $outbox) {
            $lockedSchedule = Schedule::query()
                ->where('member_id', $request->user()->id)
                ->lockForUpdate()
                ->findOrFail($schedule->id);

            if ($lockedSchedule->status !== 'scheduled') {
                throw ValidationException::withMessages([
                    'schedule' => ['Hanya jadwal yang masih terjadwal dapat diubah.'],
                ]);
            }

            $cutoff = (int) config('gym.reschedule_cutoff_hours', 4);
            if ($lockedSchedule->start_at->lessThanOrEqualTo(now()->addHours($cutoff))) {
                throw ValidationException::withMessages([
                    'schedule' => ["Pengajuan perubahan harus dilakukan minimal {$cutoff} jam sebelum sesi dimulai."],
                ]);
            }

            if (RescheduleRequest::query()->where('schedule_id', $lockedSchedule->id)->where('status', 'pending')->exists()) {
                throw ValidationException::withMessages([
                    'schedule' => ['Anda sudah memiliki pengajuan reschedule yang menunggu respons coach.'],
                ]);
            }

            $proposedStart = \Illuminate\Support\Carbon::parse($validated['proposed_start_at']);
            $proposedEnd = \Illuminate\Support\Carbon::parse($validated['proposed_end_at']);
            $originalDuration = $lockedSchedule->start_at->diffInMinutes($lockedSchedule->end_at);
            if ($proposedStart->diffInMinutes($proposedEnd) !== $originalDuration) {
                throw ValidationException::withMessages([
                    'proposed_end_at' => ['Durasi sesi baru harus sama dengan durasi jadwal saat ini.'],
                ]);
            }

            $reschedule = RescheduleRequest::create([
                'schedule_id' => $lockedSchedule->id,
                'member_id' => $request->user()->id,
                'coach_id' => $lockedSchedule->coach_id,
                'proposed_start_at' => $proposedStart,
                'proposed_end_at' => $proposedEnd,
                'reason' => $validated['reason'],
                'status' => 'pending',
            ]);

            $lockedSchedule->load('member:id,name', 'coach:id,name,phone', 'membership.package:id,class_category');
            $outbox->queue(
                $lockedSchedule->coach,
                'reschedule_requested',
                "{$lockedSchedule->member->name} mengajukan perubahan jadwal {$lockedSchedule->membership->package->class_category} ke {$proposedStart->format('d-m-Y H.i')}.",
                "reschedule-request:{$reschedule->id}:coach"
            );

            return $reschedule;
        });

        return response()->json([
            'message' => 'Pengajuan reschedule telah dikirim kepada coach.',
            'reschedule_request' => $reschedule->load('schedule'),
        ], 201);
    }
}
