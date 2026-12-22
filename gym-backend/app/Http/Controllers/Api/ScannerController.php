<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\GymTransaction;
use App\Models\Membership;
use App\Models\Schedule;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ScannerController extends Controller
{
    public function checkIn(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'qr_token' => ['required', 'string', 'max:64'],
        ]);

        $membershipId = Membership::query()->where('qr_token', $validated['qr_token'])->value('id');
        if (! $membershipId) {
            return response()->json(['message' => 'QR Code tidak dikenali.'], 404);
        }

        $result = DB::transaction(function () use ($membershipId, $request) {
            $membership = Membership::query()
                ->with(['user:id,name,email,phone,is_active', 'package:id,name,package_type,class_category'])
                ->lockForUpdate()
                ->findOrFail($membershipId);

            if ($membership->end_date->lt(today()) && $membership->status === 'active') {
                $membership->update(['status' => 'expired']);
                $membership->status = 'expired';
            }

            if ($membership->status !== 'active') {
                return [
                    'status' => 'inactive',
                    'end_date' => $membership->end_date->format('d-m-Y'),
                ];
            }

            if (! $membership->user->is_active) {
                return ['status' => 'inactive_account'];
            }

            $lastAttendance = Attendance::query()
                ->where('user_id', $membership->user_id)
                ->where('checked_in_at', '>=', now()->subMinutes(30))
                ->lockForUpdate()
                ->latest('checked_in_at')
                ->first();

            if ($lastAttendance) {
                if ($lastAttendance->checked_out_at === null) {
                    $checkedOutAt = now();
                    $lastAttendance->update(['checked_out_at' => $checkedOutAt]);

                    return [
                        'status' => 'checked_out',
                        'attendance' => $lastAttendance->fresh(),
                        'user' => $membership->user,
                        'checked_out_at' => $checkedOutAt,
                    ];
                }

                return [
                    'status' => 'already_checked_out',
                    'checked_out_at' => $lastAttendance->checked_out_at->format('H:i'),
                ];
            }

            $schedule = Schedule::query()
                ->where('membership_id', $membership->id)
                ->where('status', 'scheduled')
                ->whereDate('start_at', today())
                ->orderBy('start_at')
                ->first();

            if ($schedule && $membership->sessions_remaining !== null && $membership->sessions_remaining < 1) {
                return ['status' => 'quota_exhausted'];
            }

            $attendanceType = $schedule ? 'class' : 'gym';
            $visitFee = ! $schedule && $membership->package->package_type === 'gym_only'
                ? (int) config('gym.gym_member_visit_fee')
                : null;
            $checkedInAt = now();
            $attendance = Attendance::create([
                'user_id' => $membership->user_id,
                'membership_id' => $membership->id,
                'schedule_id' => $schedule?->id,
                'recorded_by_id' => $request->user()->id,
                'attendance_type' => $attendanceType,
                'amount' => $visitFee,
                'checked_in_at' => $checkedInAt,
            ]);

            if ($visitFee !== null) {
                GymTransaction::create([
                    'user_id' => $membership->user_id,
                    'recorded_by_id' => $request->user()->id,
                    'category' => 'member_gym_visit',
                    'description' => "Kunjungan gym member: {$membership->user->name}",
                    'amount' => $visitFee,
                    'payment_method' => 'cash',
                    'status' => 'paid',
                    'occurred_at' => $checkedInAt,
                ]);
            }

            if ($schedule) {
                $schedule->update(['status' => 'completed', 'completed_at' => now()]);
                $membership->decrement('sessions_remaining');
            }

            return [
                'status' => 'checked_in',
                'attendance' => $attendance,
                'membership' => $membership->fresh(['package:id,name,class_category']),
                'user' => $membership->user,
                'attendance_type' => $attendanceType,
                'amount_charged' => $visitFee ?? 0,
            ];
        });

        return match ($result['status']) {
            'inactive' => response()->json([
                'message' => "Akses ditolak: masa aktif habis pada {$result['end_date']}.",
                'status' => 'expired',
            ], 403),
            'inactive_account' => response()->json(['message' => 'Akses ditolak: akun member tidak aktif.'], 403),
            'already_checked_out' => response()->json([
                'message' => "Member sudah check-out pada pukul {$result['checked_out_at']}.",
                'status' => 'already_checked_out',
            ], 409),
            'checked_out' => response()->json([
                'message' => 'Check-out berhasil.',
                'status' => 'checked_out',
                'attendance' => $result['attendance'],
                'user' => $result['user'],
                'checked_out_at' => $result['checked_out_at'],
            ]),
            'quota_exhausted' => response()->json(['message' => 'Kuota sesi kelas sudah habis.'], 403),
            default => response()->json([
                'message' => 'Check-in berhasil.',
                'status' => 'checked_in',
                'attendance' => $result['attendance'],
                'membership' => $result['membership'],
                'user' => $result['user'],
                'attendance_type' => $result['attendance_type'],
                'amount_charged' => $result['amount_charged'],
                'remaining_days' => max(0, today()->diffInDays($result['membership']->end_date, false)),
            ]),
        };
    }

    public function walkIn(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'guest_name' => ['required', 'string', 'max:120'],
        ]);

        $attendance = DB::transaction(function () use ($validated, $request) {
            $checkedInAt = now();
            $amount = (int) config('gym.walk_in_default_price');
            $attendance = Attendance::create([
                'recorded_by_id' => $request->user()->id,
                'guest_name' => trim($validated['guest_name']),
                'attendance_type' => 'walk_in',
                'amount' => $amount,
                'checked_in_at' => $checkedInAt,
            ]);

            GymTransaction::create([
                'recorded_by_id' => $request->user()->id,
                'category' => 'walk_in',
                'description' => "Walk-in: {$attendance->guest_name}",
                'amount' => $amount,
                'payment_method' => 'cash',
                'status' => 'paid',
                'occurred_at' => $checkedInAt,
            ]);

            return $attendance;
        });

        return response()->json(['message' => 'Kunjungan dan transaksi walk-in berhasil dicatat.', 'attendance' => $attendance], 201);
    }
}
