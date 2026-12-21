<?php

namespace App\Console\Commands;

use App\Models\WhatsAppOutbox;
use App\Services\WhatsAppGateway;
use Illuminate\Console\Command;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;

class SendWhatsAppOutbox extends Command
{
    protected $signature = 'whatsapp:send-pending {--limit=100}';

    protected $description = 'Send queued WhatsApp messages through the configured gateway';

    public function handle(WhatsAppGateway $gateway): int
    {
        if (! config('services.whatsapp.url') || ! config('services.whatsapp.token')) {
            $this->error('WhatsApp gateway belum dikonfigurasi. Isi WHATSAPP_GATEWAY_URL dan WHATSAPP_GATEWAY_TOKEN.');

            return self::FAILURE;
        }

        $limit = max(1, min((int) $this->option('limit'), 500));
        $sent = 0;
        $ids = WhatsAppOutbox::query()
            ->whereIn('status', ['pending', 'failed'])
            ->where('attempts', '<', 5)
            ->where(function ($query) {
                $query->whereNull('scheduled_at')->orWhere('scheduled_at', '<=', now());
            })
            ->orderBy('id')
            ->limit($limit)
            ->pluck('id');

        foreach ($ids as $id) {
            $message = DB::transaction(function () use ($id) {
                $row = WhatsAppOutbox::query()->lockForUpdate()->find($id);
                if (! $row || ! in_array($row->status, ['pending', 'failed'], true) || $row->attempts >= 5) {
                    return null;
                }

                $row->update(['status' => 'sending', 'attempts' => $row->attempts + 1]);

                return $row->fresh();
            });

            if (! $message) {
                continue;
            }

            try {
                $gateway->send($message);
                $message->update(['status' => 'sent', 'sent_at' => now(), 'last_error' => null]);
                $sent++;
            } catch (ConnectionException|RequestException $exception) {
                $message->update([
                    'status' => 'failed',
                    'last_error' => Str::limit($exception->getMessage(), 1000),
                ]);
                $this->error("Pengiriman outbox #{$message->id} gagal: {$exception->getMessage()}");
            } catch (RuntimeException $exception) {
                $message->update([
                    'status' => 'failed',
                    'last_error' => Str::limit($exception->getMessage(), 1000),
                ]);
                $this->error("Pengiriman outbox #{$message->id} gagal: {$exception->getMessage()}");
            }
        }

        $this->info("Pesan WhatsApp berhasil dikirim: {$sent}.");

        return self::SUCCESS;
    }
}
