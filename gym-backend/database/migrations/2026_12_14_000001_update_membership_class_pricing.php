<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('membership_packages')
            ->where('name', 'Gym Reguler')
            ->update(['price' => 450000, 'updated_at' => now()]);

        DB::table('membership_packages')
            ->where('package_type', 'class')
            ->whereIn('class_category', ['Boxing', 'Kickboxing', 'MMA'])
            ->update([
                'name' => DB::raw("CASE class_category
                    WHEN 'Boxing' THEN 'Boxing Bulanan'
                    WHEN 'Kickboxing' THEN 'Kickboxing Bulanan'
                    WHEN 'MMA' THEN 'MMA Bulanan'
                    ELSE name
                END"),
                'duration_days' => 30,
                'sessions_count' => null,
                'price' => 130000,
                'updated_at' => now(),
            ]);
    }

    public function down(): void
    {
        DB::table('membership_packages')
            ->where('name', 'Gym Reguler')
            ->update(['price' => 450000, 'updated_at' => now()]);

        DB::table('membership_packages')
            ->where('package_type', 'class')
            ->whereIn('class_category', ['Boxing', 'Kickboxing', 'MMA'])
            ->update([
                'name' => DB::raw("CASE class_category
                    WHEN 'Boxing' THEN 'Boxing · 8 Sesi'
                    WHEN 'Kickboxing' THEN 'Kickboxing · 8 Sesi'
                    WHEN 'MMA' THEN 'MMA · 8 Sesi'
                    ELSE name
                END"),
                'duration_days' => DB::raw("CASE WHEN class_category = 'MMA' THEN 45 ELSE 30 END"),
                'sessions_count' => 8,
                'price' => DB::raw("CASE WHEN class_category = 'MMA' THEN 1500000 ELSE 1200000 END"),
                'updated_at' => now(),
            ]);
    }
};
