<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('students', function (Blueprint $table) {
            $table->index(['deleted_at', 'created_at'], 'students_deleted_created_idx');
        });

        Schema::table('requests', function (Blueprint $table) {
            $table->index(['deleted_at', 'created_at'], 'requests_deleted_created_idx');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('students', function (Blueprint $table) {
            $table->dropIndex('students_deleted_created_idx');
        });

        Schema::table('requests', function (Blueprint $table) {
            $table->dropIndex('requests_deleted_created_idx');
        });
    }
};
