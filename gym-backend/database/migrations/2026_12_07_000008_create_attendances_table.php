<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('attendances', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('membership_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('schedule_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('recorded_by_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('guest_name')->nullable();
            $table->string('attendance_type');
            $table->decimal('amount', 12, 2)->nullable();
            $table->dateTime('checked_in_at');
            $table->timestamps();

            $table->index(['user_id', 'checked_in_at']);
            $table->index(['schedule_id', 'attendance_type']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('attendances');
    }
};
