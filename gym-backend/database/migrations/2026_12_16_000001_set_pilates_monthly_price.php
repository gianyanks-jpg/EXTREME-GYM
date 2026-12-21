<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('membership_packages')
            ->where('package_type', 'class')
            ->whereIn('class_category', ['MMA', 'Pilates'])
            ->update([
                'name' => 'Pilates Bulanan',
                'class_category' => 'Pilates',
                'duration_days' => 30,
                'sessions_count' => null,
                'price' => 100000,
                'updated_at' => now(),
            ]);

        if (! DB::table('membership_packages')->where('class_category', 'Pilates')->exists()) {
            DB::table('membership_packages')->insert([
                'name' => 'Pilates Bulanan',
                'package_type' => 'class',
                'class_category' => 'Pilates',
                'duration_days' => 30,
                'sessions_count' => null,
                'price' => 100000,
                'is_active' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }

    public function down(): void
    {
        DB::table('membership_packages')
            ->where('package_type', 'class')
            ->where('class_category', 'Pilates')
            ->where('price', 100000)
            ->update(['price' => 0, 'updated_at' => now()]);
    }
};
