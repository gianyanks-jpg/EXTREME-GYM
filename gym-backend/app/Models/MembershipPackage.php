<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MembershipPackage extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'package_type',
        'class_category',
        'duration_days',
        'sessions_count',
        'price',
        'is_active',
    ];

    protected $casts = [
        'duration_days' => 'integer',
        'sessions_count' => 'integer',
        'price' => 'decimal:2',
        'is_active' => 'boolean',
    ];

    public function memberships(): HasMany
    {
        return $this->hasMany(Membership::class, 'package_id');
    }

    public function requests(): HasMany
    {
        return $this->hasMany(MembershipRequest::class, 'package_id');
    }
}
