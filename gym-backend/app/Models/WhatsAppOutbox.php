<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class WhatsAppOutbox extends Model
{
    use HasFactory;

    protected $table = 'whatsapp_outbox';

    protected $fillable = [
        'user_id',
        'recipient_phone',
        'event_type',
        'dedupe_key',
        'message',
        'status',
        'attempts',
        'scheduled_at',
        'sent_at',
        'last_error',
    ];

    protected $casts = [
        'attempts' => 'integer',
        'scheduled_at' => 'datetime',
        'sent_at' => 'datetime',
    ];
}
