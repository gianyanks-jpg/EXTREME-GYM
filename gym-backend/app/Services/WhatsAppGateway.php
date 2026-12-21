<?php

namespace App\Services;

use App\Models\WhatsAppOutbox;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class WhatsAppGateway
{
    public function send(WhatsAppOutbox $outbox): void
    {
        $url = config('services.whatsapp.url');
        $token = config('services.whatsapp.token');

        if (! $url || ! $token) {
            throw new RuntimeException('WhatsApp gateway belum dikonfigurasi. Isi WHATSAPP_GATEWAY_URL dan WHATSAPP_GATEWAY_TOKEN.');
        }

        /** @var PendingRequest $request */
        $request = Http::withToken($token)
            ->acceptJson()
            ->timeout(config('services.whatsapp.timeout'));

        $request->post($url, [
            'phone' => $outbox->recipient_phone,
            'message' => $outbox->message,
        ])->throw();
    }
}
