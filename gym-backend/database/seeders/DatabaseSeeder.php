<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Membership;
use App\Models\MembershipPackage;
use App\Models\MembershipRequest;
use App\Models\Schedule;
use App\Models\User;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $accounts = [
            ['name' => 'Administrator', 'email' => 'admin@gym.local', 'phone' => '628111000001', 'role' => 'admin'],
            ['name' => 'Coach Utama', 'email' => 'coach@gym.local', 'phone' => '628111000002', 'role' => 'coach'],
            ['name' => 'Member Demo', 'email' => 'member@gym.local', 'phone' => '628111000003', 'role' => 'member'],
            ['name' => 'Member Pending', 'email' => 'pending@gym.local', 'phone' => '628111000004', 'role' => 'member'],
        ];

        foreach ($accounts as $account) {
            User::updateOrCreate(
                ['email' => $account['email']],
                [
                    'name' => $account['name'],
                    'phone' => $account['phone'],
                    'role' => $account['role'],
                    'is_active' => true,
                    'password' => Hash::make('password'),
                ]
            );
        }

        $packages = [
            [
                'name' => 'Gym Reguler',
                'package_type' => 'gym_only',
                'class_category' => null,
                'duration_days' => 30,
                'sessions_count' => null,
                'price' => 0,
            ],
            [
                'name' => 'Boxing Bulanan',
                'package_type' => 'class',
                'class_category' => 'Boxing',
                'duration_days' => 30,
                'sessions_count' => null,
                'price' => 175000,
            ],
            [
                'name' => 'Kickboxing Bulanan',
                'package_type' => 'class',
                'class_category' => 'Kickboxing',
                'duration_days' => 30,
                'sessions_count' => null,
                'price' => 175000,
            ],
            [
                'name' => 'Pilates Bulanan',
                'package_type' => 'class',
                'class_category' => 'Pilates',
                'duration_days' => 30,
                'sessions_count' => null,
                'price' => 100000,
            ],
        ];

        foreach ($packages as $package) {
            $existing = MembershipPackage::where('name', $package['name'])->first();
            if ($package['class_category'] === 'Pilates' && $existing && (float) $existing->price > 0) {
                $package['price'] = $existing->price;
            }

            MembershipPackage::updateOrCreate(
                ['name' => $package['name']],
                [...$package, 'is_active' => true]
            );
        }

        $coach = User::where('email', 'coach@gym.local')->firstOrFail();
        foreach (['Boxing', 'Kickboxing', 'Pilates'] as $category) {
            $coach->coachCategories()->firstOrCreate(['class_category' => $category]);
        }

        $member = User::where('email', 'member@gym.local')->firstOrFail();
        $pendingMember = User::where('email', 'pending@gym.local')->firstOrFail();
        $boxingPackage = MembershipPackage::where('name', 'Boxing Bulanan')->firstOrFail();
        $gymPackage = MembershipPackage::where('name', 'Gym Reguler')->firstOrFail();

        $membership = Membership::firstOrCreate(
            [
                'user_id' => $member->id,
                'package_id' => $boxingPackage->id,
                'status' => 'active',
            ],
            [
                'assigned_coach_id' => $coach->id,
                'start_date' => today()->subDays(10),
                'end_date' => today()->addDays(20),
                'sessions_total' => 8,
                'sessions_remaining' => 5,
                'qr_token' => bin2hex(random_bytes(24)),
            ]
        );

        Schedule::firstOrCreate(
            [
                'membership_id' => $membership->id,
                'start_at' => now()->addDay()->setTime(16, 0),
            ],
            [
                'member_id' => $member->id,
                'coach_id' => $coach->id,
                'end_at' => now()->addDay()->setTime(17, 0),
                'status' => 'scheduled',
            ]
        );

        MembershipRequest::firstOrCreate(
            [
                'user_id' => $pendingMember->id,
                'package_id' => $gymPackage->id,
                'status' => 'pending',
            ],
            [
                'request_type' => 'registration',
                'registration_fee' => config('gym.registration_fee'),
                'payment_method' => 'transfer',
                'submitted_at' => now()->subMinutes(20),
            ]
        );
    }
}
