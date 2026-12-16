<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Facades\DB;

abstract class TestCase extends BaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        $this->registerSqliteCompatibilityFunctions();
    }

    protected function registerSqliteCompatibilityFunctions(): void
    {
        $connection = DB::connection();

        if ($connection->getDriverName() !== 'sqlite') {
            return;
        }

        $pdo = $connection->getPdo();

        if (! method_exists($pdo, 'sqliteCreateFunction')) {
            return;
        }

        $pdo->sqliteCreateFunction('CONCAT', static function (...$args): ?string {
            foreach ($args as $arg) {
                if ($arg === null) {
                    return null;
                }
            }

            return implode('', array_map('strval', $args));
        });

        $pdo->sqliteCreateFunction('CONCAT_WS', static function ($separator, ...$args): ?string {
            if ($separator === null) {
                return null;
            }

            $filtered = array_values(array_filter(
                $args,
                static fn ($arg) => $arg !== null
            ));

            return implode((string) $separator, array_map('strval', $filtered));
        });
    }
}
