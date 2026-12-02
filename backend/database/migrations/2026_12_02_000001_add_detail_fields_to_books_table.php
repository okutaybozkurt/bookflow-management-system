<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Kitap detay alanları (kitapyurdu benzeri künye bilgileri). Mevcut kayıtlar korunur. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('books', function (Blueprint $table) {
            $table->string('publisher', 150)->nullable()->after('isbn')->index();
            $table->string('translator', 150)->nullable()->after('publisher');
            $table->string('original_title')->nullable()->after('translator');
            $table->string('binding_type', 40)->nullable()->after('page_count');
            $table->string('paper_type', 40)->nullable()->after('binding_type');
            $table->string('dimensions', 30)->nullable()->after('paper_type');
            $table->unsignedSmallInteger('edition_number')->nullable()->after('published_year');
            $table->unsignedSmallInteger('first_edition_year')->nullable()->after('edition_number');
            $table->string('product_code', 30)->nullable()->unique()->after('first_edition_year');
        });
    }

    public function down(): void
    {
        Schema::table('books', function (Blueprint $table) {
            $table->dropUnique(['product_code']);
            $table->dropIndex(['publisher']);
            $table->dropColumn([
                'publisher', 'translator', 'original_title', 'binding_type', 'paper_type',
                'dimensions', 'edition_number', 'first_edition_year', 'product_code',
            ]);
        });
    }
};
