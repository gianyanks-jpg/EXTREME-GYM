<?php

namespace App\Services;

use App\Models\GymTransaction;
use App\Models\Membership;
use App\Models\MembershipRequest;
use App\Models\MembershipPackage;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class MembershipApprovalService
{
    public function __construct(private readonly WhatsAppOutboxService $outbox)
    {
    }

    public function approve(MembershipRequest $membershipRequest, User $reviewer, ?int $coachId): Membership
    {
        return DB::transaction(function () use ($membershipRequest, $reviewer, $coachId) {
            $request = MembershipRequest::query()
                ->with(['user', 'package'])
                ->lockForUpdate()
                ->findOrFail($membershipRequest->id);

            if (! in_array($request->status, ['pending', 'pending_cash'], true)) {
                throw ValidationException::withMessages([
                    'status' => ['Pengajuan ini sudah ditinjau.'],
                ]);
            }

            $package = $request->package;
            $coach = null;
            if ($package->package_type === 'class') {
                if (! $coachId) {
                    throw ValidationException::withMessages([
                        'assigned_coach_id' => ['Pilih pelatih untuk paket kelas.'],
                    ]);
                }

                $coach = User::query()
                    ->whereKey($coachId)
                    ->where('role', 'coach')
                    ->where('is_active', true)
                    ->whereHas('coachCategories', fn ($query) => $query->where('class_category', $package->class_category))
                    ->first();

                if (! $coach) {
                    throw ValidationException::withMessages([
                        'assigned_coach_id' => ['Pelatih tidak aktif atau tidak mengampu kategori kelas ini.'],
                    ]);
                }
            }

            $today = Carbon::today();
            $membership = null;
            if ($request->request_type === 'renewal' && $request->currentMembership) {
                $membership = Membership::query()->lockForUpdate()->findOrFail($request->currentMembership->id);
                if ($membership->package_id === $package->id) {
                    $baseDate = $membership->end_date->greaterThanOrEqualTo($today)
                        ? $membership->end_date
                        : $today;
                    $membership->end_date = $baseDate->copy()->addDays($package->duration_days);
                    $membership->status = 'active';
                    if ($package->sessions_count !== null) {
                        $membership->sessions_total = ($membership->sessions_total ?? 0) + $package->sessions_count;
                        $membership->sessions_remaining = ($membership->sessions_remaining ?? 0) + $package->sessions_count;
                    }
                    if ($coach) {
                        $membership->assigned_coach_id = $coach->id;
                    }
                    $membership->save();
                }
            }

            if (! $membership || $membership->package_id !== $package->id) {
                if ($request->current_membership_id) {
                    Membership::query()
                        ->whereKey($request->current_membership_id)
                        ->where('status', 'active')
                        ->update(['status' => 'superseded', 'updated_at' => now()]);
                }

                $membership = Membership::create([
                    'user_id' => $request->user_id,
                    'package_id' => $package->id,
                    'assigned_coach_id' => $coach?->id,
                    'start_date' => $today,
                    'end_date' => $today->copy()->addDays($package->duration_days),
                    'status' => 'active',
                    'sessions_total' => $package->sessions_count,
                    'sessions_remaining' => $package->sessions_count,
                    'qr_token' => bin2hex(random_bytes(24)),
                ]);
            }

            $request->update([
                'status' => 'approved',
                'assigned_coach_id' => $coach?->id,
                'reviewed_by_id' => $reviewer->id,
                'reviewed_at' => now(),
                'rejection_reason' => null,
            ]);

            $category = match ($request->request_type) {
                'upgrade' => 'upgrade',
                'renewal' => 'renewal',
                default => $package->package_type === 'class' ? 'member_class' : 'member_gym',
            };
            $registrationFee = $request->registrationFee();

            GymTransaction::create([
                'user_id' => $request->user_id,
                'membership_request_id' => $request->id,
                'recorded_by_id' => $reviewer->id,
                'category' => $category,
                'description' => $registrationFee > 0
                    ? "{$package->name} + biaya pendaftaran"
                    : $package->name,
                'amount' => $request->totalAmount(),
                'payment_method' => $request->payment_method,
                'status' => 'paid',
                'occurred_at' => now(),
            ]);

            $this->outbox->queue(
                $request->user,
                'membership_approved',
                "Selamat bergabung di Gym Xtrame! Paket {$package->name} Anda telah disetujui.",
                "membership-approved:{$request->id}:member"
            );

            if ($coach) {
                $this->outbox->queue(
                    $coach,
                    'new_member_assigned',
                    "Member baru {$request->user->name} telah ditugaskan kepada Anda untuk kelas {$package->class_category}.",
                    "membership-approved:{$request->id}:coach"
                );
            }

            return $membership->load(['package', 'coach']);
        });
    }

    public function reject(MembershipRequest $membershipRequest, User $reviewer, string $reason): MembershipRequest
    {
        return DB::transaction(function () use ($membershipRequest, $reviewer, $reason) {
            $request = MembershipRequest::query()
                ->with('user')
                ->lockForUpdate()
                ->findOrFail($membershipRequest->id);

            if (! in_array($request->status, ['pending', 'pending_cash'], true)) {
                throw ValidationException::withMessages([
                    'status' => ['Pengajuan ini sudah ditinjau.'],
                ]);
            }

            $request->update([
                'status' => 'rejected',
                'rejection_reason' => $reason,
                'reviewed_by_id' => $reviewer->id,
                'reviewed_at' => now(),
            ]);

            $this->outbox->queue(
                $request->user,
                'membership_rejected',
                "Pengajuan membership Anda ditolak. Alasan: {$reason}. Silakan unggah ulang bukti pembayaran.",
                "membership-rejected:{$request->id}"
            );

            return $request->fresh(['user', 'package']);
        });
    }
}
