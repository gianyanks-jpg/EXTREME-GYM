<?php

namespace App\Console\Commands;

use App\Models\Membership;
use App\Models\Schedule as GymSchedule;
use App\Services\WhatsAppOutboxService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class QueueGymReminders extends Command
{
    protected $signature = 'gym:queue-reminders';

    protected $description = 'Queue WhatsApp reminders for upcoming training schedules';

    public function handle(WhatsAppOutboxService $outbox): int
    {
        $windowEnd = now()->addHours(3);
        $windowStart = $windowEnd->copy()->subMinutes(15);

        $schedules = GymSchedule::query()
            ->with(['member', 'coach', 'membership.package'])
            ->where('status', 'scheduled')
            ->where('is_reminded', false)
            ->whereBetween('start_at', [$windowStart, $windowEnd])
            ->get();

        foreach ($schedules as $schedule) {
            DB::transaction(function () use ($schedule, $outbox) {
                $lockedSchedule = GymSchedule::query()->lockForUpdate()->find($schedule->id);
                if (! $lockedSchedule || $lockedSchedule->status !== 'scheduled' || $lockedSchedule->is_reminded) {
                    return;
                }

                $lockedSchedule->load(['member', 'coach', 'membership.package']);
                $className = $lockedSchedule->membership->package->class_category ?? 'latihan';
                $time = $lockedSchedule->start_at->format('H.i');
                $memberMessage = "Pengingat jadwal {$className} hari ini pukul {$time} bersama Coach {$lockedSchedule->coach->name}. Sampai jumpa di gym!";
                $coachMessage = "Pengingat sesi {$className} hari ini pukul {$time} bersama member {$lockedSchedule->member->name}.";

                $outbox->queue(
                    $lockedSchedule->member,
                    'schedule_reminder',
                    $memberMessage,
                    "schedule-reminder:{$lockedSchedule->id}:{$lockedSchedule->start_at->timestamp}:member"
                );
                $outbox->queue(
                    $lockedSchedule->coach,
                    'schedule_reminder',
                    $coachMessage,
                    "schedule-reminder:{$lockedSchedule->id}:{$lockedSchedule->start_at->timestamp}:coach"
                );

                $lockedSchedule->update(['is_reminded' => true]);
            });
        }

        return self::SUCCESS;
    }
}
