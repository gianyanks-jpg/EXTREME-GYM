<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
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
            $existing = DB::table('membership_packages')
                ->where('name', $package['name'])
                ->first();

            if ($existing) {
                DB::table('membership_packages')
                    ->where('id', $existing->id)
                    ->update([
                        'package_type' => $package['package_type'],
                        'class_category' => $package['class_category'],
                        'duration_days' => $package['duration_days'],
                        'sessions_count' => $package['sessions_count'],
                        'is_active' => true,
                        'updated_at' => now(),
                    ]);
                continue;
            }

            DB::table('membership_packages')->insert([
                ...$package,
                'is_active' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }

    public function down(): void
    {
        // Preserve package data because this migration repairs existing records.
    }
};
