<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RescheduleRequest extends Model
{
    use HasFactory;

    protected $fillable = [
        'schedule_id',
        'member_id',
        'coach_id',
        'proposed_start_at',
        'proposed_end_at',
        'reason',
        'coach_note',
        'status',
        'reviewed_at',
    ];

    protected $casts = [
        'proposed_start_at' => 'datetime',
        'proposed_end_at' => 'datetime',
        'reviewed_at' => 'datetime',
    ];

    public function schedule(): BelongsTo
    {
        return $this->belongsTo(Schedule::class);
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(User::class, 'member_id');
    }

    public function coach(): BelongsTo
    {
        return $this->belongsTo(User::class, 'coach_id');
    }
}
