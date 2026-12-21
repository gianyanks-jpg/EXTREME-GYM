<?php

namespace App\Services;

use App\Models\User;
use App\Models\WhatsAppOutbox;
use Illuminate\Support\Carbon;
use Illuminate\Validation\ValidationException;

class WhatsAppOutboxService
{
    public function queue(
        User $user,
        string $eventType,
        string $message,
        string $dedupeKey,
        ?Carbon $scheduledAt = null
    ): WhatsAppOutbox {
        if (! $user->phone) {
            throw ValidationException::withMessages([
                'phone' => ["Nomor WhatsApp {$user->name} belum tersedia."],
            ]);
        }

        return WhatsAppOutbox::firstOrCreate(
            ['dedupe_key' => $dedupeKey],
            [
                'user_id' => $user->id,
                'recipient_phone' => $user->phone,
                'event_type' => $eventType,
                'message' => $message,
                'status' => 'pending',
                'scheduled_at' => $scheduledAt,
            ]
        );
    }
}
