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
            $table->index(['deleted_at', 'status', 'created_at'], 'students_deleted_status_created_idx');
        });

        Schema::table('student_academics', function (Blueprint $table) {
            $table->index(['school_year', 'strand_id'], 'sa_sy_strand_idx');
            $table->index(['school_year', 'grade_level'], 'sa_sy_grade_idx');
            $table->index(['section_id', 'student_id'], 'sa_section_student_idx');
        });

        Schema::table('requests', function (Blueprint $table) {
            $table->index(['deleted_at', 'status', 'created_at'], 'requests_deleted_status_created_idx');
        });

        Schema::table('activity_logs', function (Blueprint $table) {
            $table->index(['deleted_at', 'created_at', 'user_id'], 'al_deleted_created_user_idx');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('students', function (Blueprint $table) {
            $table->dropIndex('students_deleted_status_created_idx');
        });

        Schema::table('student_academics', function (Blueprint $table) {
            $table->dropIndex('sa_sy_strand_idx');
            $table->dropIndex('sa_sy_grade_idx');
            $table->dropIndex('sa_section_student_idx');
        });

        Schema::table('requests', function (Blueprint $table) {
            $table->dropIndex('requests_deleted_status_created_idx');
        });

        Schema::table('activity_logs', function (Blueprint $table) {
            $table->dropIndex('al_deleted_created_user_idx');
        });
    }
};
