<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MembershipRequest extends Model
{
    use HasFactory;

    protected $hidden = ['payment_proof_path'];

    protected $fillable = [
        'user_id',
        'package_id',
        'current_membership_id',
        'assigned_coach_id',
        'reviewed_by_id',
        'package_price',
        'request_type',
        'payment_method',
        'registration_fee',
        'payment_proof_path',
        'status',
        'rejection_reason',
        'submitted_at',
        'reviewed_at',
    ];

    protected $casts = [
        'package_price' => 'decimal:2',
        'registration_fee' => 'integer',
        'submitted_at' => 'datetime',
        'reviewed_at' => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function package(): BelongsTo
    {
        return $this->belongsTo(MembershipPackage::class, 'package_id');
    }

    public function currentMembership(): BelongsTo
    {
        return $this->belongsTo(Membership::class, 'current_membership_id');
    }

    public function coach(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_coach_id');
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by_id');
    }

    public function registrationFee(): int
    {
        return (int) $this->registration_fee;
    }

    public static function feeForRequestType(string $requestType): int
    {
        return $requestType === 'registration'
            ? (int) config('gym.registration_fee')
            : 0;
    }

    public function totalAmount(): float
    {
        $packagePrice = $this->package_price ?? $this->package->price;

        return (float) $packagePrice + $this->registrationFee();
    }
}
