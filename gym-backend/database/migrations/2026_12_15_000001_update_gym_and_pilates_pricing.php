<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('membership_requests', function (Blueprint $table) {
            $table->decimal('package_price', 12, 2)->nullable();
        });

        DB::table('membership_requests')
            ->orderBy('id')
            ->chunkById(100, function ($requests) {
                foreach ($requests as $request) {
                    $price = DB::table('membership_packages')
                        ->where('id', $request->package_id)
                        ->value('price');

                    DB::table('membership_requests')
                        ->where('id', $request->id)
                        ->update(['package_price' => $price]);
                }
            });

        DB::table('membership_packages')
            ->where('name', 'Gym Reguler')
            ->update(['price' => 0, 'updated_at' => now()]);

        DB::table('membership_packages')
            ->where('package_type', 'class')
            ->whereIn('class_category', ['Boxing', 'Kickboxing'])
            ->update([
                'name' => DB::raw("CASE class_category
                    WHEN 'Boxing' THEN 'Boxing Bulanan'
                    WHEN 'Kickboxing' THEN 'Kickboxing Bulanan'
                    ELSE name
                END"),
                'duration_days' => 30,
                'sessions_count' => null,
                'price' => 175000,
                'updated_at' => now(),
            ]);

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

        DB::table('coach_categories')
            ->where('class_category', 'MMA')
            ->orderBy('id')
            ->get()
            ->each(function ($category) {
                $hasPilates = DB::table('coach_categories')
                    ->where('coach_id', $category->coach_id)
                    ->where('class_category', 'Pilates')
                    ->exists();

                if ($hasPilates) {
                    DB::table('coach_categories')->where('id', $category->id)->delete();
                    return;
                }

                DB::table('coach_categories')
                    ->where('id', $category->id)
                    ->update(['class_category' => 'Pilates', 'updated_at' => now()]);
            });
    }

    public function down(): void
    {
        DB::table('membership_packages')
            ->where('name', 'Gym Reguler')
            ->update(['price' => 450000, 'updated_at' => now()]);

        DB::table('membership_packages')
            ->where('package_type', 'class')
            ->whereIn('class_category', ['Boxing', 'Kickboxing'])
            ->update(['price' => 130000, 'updated_at' => now()]);

        DB::table('membership_packages')
            ->where('package_type', 'class')
            ->where('class_category', 'Pilates')
            ->update([
                'name' => 'MMA Bulanan',
                'class_category' => 'MMA',
                'price' => 130000,
                'updated_at' => now(),
            ]);

        DB::table('coach_categories')
            ->where('class_category', 'Pilates')
            ->update(['class_category' => 'MMA', 'updated_at' => now()]);

        Schema::table('membership_requests', function (Blueprint $table) {
            $table->dropColumn('package_price');
        });
    }
};
