<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('memberships', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->foreignId('package_id')->constrained('membership_packages')->restrictOnDelete();
            $table->foreignId('assigned_coach_id')->nullable()->constrained('users')->nullOnDelete();
            $table->date('start_date');
            $table->date('end_date');
            $table->string('status')->default('active');
            $table->unsignedSmallInteger('sessions_total')->nullable();
            $table->unsignedSmallInteger('sessions_remaining')->nullable();
            $table->string('qr_token', 64)->unique();
            $table->timestamps();

            $table->index(['user_id', 'status', 'end_date']);
            $table->index(['assigned_coach_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('memberships');
    }
};
