<?php

namespace App\Console\Commands;

use App\Models\Membership;
use App\Services\WhatsAppOutboxService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class ProcessMembershipExpiries extends Command
{
    protected $signature = 'gym:process-membership-expiries';

    protected $description = 'Queue membership expiry reminders and expire ended memberships';

    public function handle(WhatsAppOutboxService $outbox): int
    {
        Membership::query()
            ->where('status', 'active')
            ->whereDate('end_date', '<', today())
            ->update(['status' => 'expired', 'updated_at' => now()]);

        $memberships = Membership::query()
            ->with(['user', 'package'])
            ->where('status', 'active')
            ->whereDate('end_date', today()->addDays(3))
            ->get();

        foreach ($memberships as $membership) {
            DB::transaction(function () use ($membership, $outbox) {
                $lockedMembership = Membership::query()->lockForUpdate()->find($membership->id);
                if (! $lockedMembership || $lockedMembership->status !== 'active') {
                    return;
                }

                $lockedMembership->load(['user', 'package']);
                $outbox->queue(
                    $lockedMembership->user,
                    'membership_expiry_reminder',
                    "Membership {$lockedMembership->package->name} Anda akan berakhir pada {$lockedMembership->end_date->format('d-m-Y')}. Perpanjang paket agar latihan tetap berjalan.",
                    "membership-expiry:{$lockedMembership->id}:{$lockedMembership->end_date->toDateString()}"
                );
            });
        }

        return self::SUCCESS;
    }
}
