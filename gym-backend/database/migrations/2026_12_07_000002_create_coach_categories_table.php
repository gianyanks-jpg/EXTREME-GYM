<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('coach_categories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('coach_id')->constrained('users')->cascadeOnDelete();
            $table->string('class_category');
            $table->timestamps();

            $table->unique(['coach_id', 'class_category']);
            $table->index('class_category');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('coach_categories');
    }
};
