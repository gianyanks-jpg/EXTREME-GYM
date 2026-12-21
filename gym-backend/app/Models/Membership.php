<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Membership extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'package_id',
        'assigned_coach_id',
        'start_date',
        'end_date',
        'status',
        'sessions_total',
        'sessions_remaining',
        'qr_token',
    ];

    protected $casts = [
        'start_date' => 'date',
        'end_date' => 'date',
        'sessions_total' => 'integer',
        'sessions_remaining' => 'integer',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function package(): BelongsTo
    {
        return $this->belongsTo(MembershipPackage::class, 'package_id');
    }

    public function coach(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_coach_id');
    }

    public function schedules(): HasMany
    {
        return $this->hasMany(Schedule::class);
    }

    public function requests(): HasMany
    {
        return $this->hasMany(MembershipRequest::class, 'current_membership_id');
    }
}
