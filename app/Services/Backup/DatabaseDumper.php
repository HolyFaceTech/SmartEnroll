<?php

namespace App\Services\Backup;

use Illuminate\Support\Facades\DB;
use PDO;
use RuntimeException;

class DatabaseDumper
{
    /** Tables exported as schema-only (no row data) */
    private const SCHEMA_ONLY_TABLES = [
        'backups',
        'cache',
        'cache_locks',
        'failed_jobs',
        'job_batches',
        'jobs',
        'password_reset_tokens',
        'personal_access_tokens',
        'sessions',
    ];

    private const CHUNK_SIZE = 500;

    private const INSERT_BATCH_SIZE = 100;

    /**
     * Dump all MySQL base tables into a .sql file and return summary metadata.
     */
    public function dumpToFile(string $outputFilePath): array
    {
        $connection = DB::connection();
        $driver = $connection->getDriverName();

        if (! in_array($driver, ['mysql', 'mariadb'], true)) {
            throw new RuntimeException("Unsupported database driver for SQL backup: {$driver}");
        }

        $pdo = $connection->getPdo();
        $handle = fopen($outputFilePath, 'wb');

        if ($handle === false) {
            throw new RuntimeException('Unable to open temporary SQL dump file for writing.');
        }

        $tablesSummary = [];
        $totalRows = 0;
        $inSnapshotTransaction = false;

        try {
            $dbName = $connection->getDatabaseName();
            $timestamp = now()->toDateTimeString();

            fwrite($handle, "-- SmartEnroll Database Backup\n");
            fwrite($handle, "-- Database: {$dbName}\n");
            fwrite($handle, "-- Generated At: {$timestamp}\n");
            fwrite($handle, "-- Driver: {$driver}\n\n");
            fwrite($handle, "SET NAMES utf8mb4;\n");
            fwrite($handle, "SET TIME_ZONE = '+00:00';\n");
            fwrite($handle, "SET SQL_MODE = 'NO_AUTO_VALUE_ON_ZERO';\n");
            fwrite($handle, "SET FOREIGN_KEY_CHECKS = 0;\n\n");

            $tablesStmt = $pdo->query("SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'");
            $tables = $tablesStmt->fetchAll(PDO::FETCH_COLUMN, 0);

            if (! $pdo->inTransaction()) {
                $pdo->exec('SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ');
                $pdo->exec('START TRANSACTION WITH CONSISTENT SNAPSHOT');
                $inSnapshotTransaction = true;
            }

            foreach ($tables as $tableName) {
                $quotedTable = $this->quoteIdentifier($tableName);

                $createStmt = $pdo->query("SHOW CREATE TABLE {$quotedTable}");
                $createRow = $createStmt->fetch(PDO::FETCH_NUM);

                if (! isset($createRow[1])) {
                    continue;
                }

                fwrite($handle, "-- --------------------------------------------------------\n");
                fwrite($handle, "-- Table structure for {$quotedTable}\n");
                fwrite($handle, "-- --------------------------------------------------------\n\n");
                fwrite($handle, "DROP TABLE IF EXISTS {$quotedTable};\n");
                fwrite($handle, $createRow[1].";\n\n");

                if (in_array($tableName, self::SCHEMA_ONLY_TABLES, true)) {
                    $tablesSummary[$tableName] = [
                        'rows' => 0,
                        'schema_only' => true,
                    ];

                    continue;
                }

                $exportedRows = $this->dumpTableRows($pdo, $handle, $tableName, $quotedTable);
                $totalRows += $exportedRows;

                $tablesSummary[$tableName] = [
                    'rows' => $exportedRows,
                    'schema_only' => false,
                ];
            }

            fwrite($handle, "SET FOREIGN_KEY_CHECKS = 1;\n");
        } finally {
            if ($inSnapshotTransaction && $pdo->inTransaction()) {
                $pdo->exec('COMMIT');
            }
            fclose($handle);
        }

        return [
            'database_name' => $connection->getDatabaseName(),
            'table_count' => count($tablesSummary),
            'total_rows' => $totalRows,
            'tables' => $tablesSummary,
            'sql_sha256' => hash_file('sha256', $outputFilePath),
        ];
    }

    /**
     * Stream rows in chunks and emit batched INSERT statements.
     */
    private function dumpTableRows(PDO $pdo, $handle, string $tableName, string $quotedTable): int
    {
        $exportedRows = 0;
        $offset = 0;
        $columnList = null;

        while (true) {
            $sql = sprintf(
                'SELECT * FROM %s LIMIT %d OFFSET %d',
                $quotedTable,
                self::CHUNK_SIZE,
                $offset
            );

            $stmt = $pdo->query($sql);
            $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

            if (empty($rows)) {
                break;
            }

            if ($columnList === null) {
                $columns = array_keys($rows[0]);
                $columnList = implode(', ', array_map([$this, 'quoteIdentifier'], $columns));
                fwrite($handle, "-- Dumping data for table {$quotedTable}\n\n");
            }

            $valueGroups = [];

            foreach ($rows as $row) {
                $escapedValues = [];

                foreach ($row as $value) {
                    if ($value === null) {
                        $escapedValues[] = 'NULL';
                    } elseif (is_bool($value)) {
                        $escapedValues[] = $value ? '1' : '0';
                    } else {
                        $escapedValues[] = $pdo->quote((string) $value);
                    }
                }

                $valueGroups[] = '('.implode(', ', $escapedValues).')';
                $exportedRows++;

                if (count($valueGroups) >= self::INSERT_BATCH_SIZE) {
                    fwrite($handle, "INSERT INTO {$quotedTable} ({$columnList}) VALUES\n".implode(",\n", $valueGroups).";\n");
                    $valueGroups = [];
                }
            }

            if (! empty($valueGroups)) {
                fwrite($handle, "INSERT INTO {$quotedTable} ({$columnList}) VALUES\n".implode(",\n", $valueGroups).";\n");
            }

            if (count($rows) < self::CHUNK_SIZE) {
                break;
            }

            $offset += self::CHUNK_SIZE;
        }

        if ($exportedRows > 0) {
            fwrite($handle, "\n");
        }

        return $exportedRows;
    }

    private function quoteIdentifier(string $identifier): string
    {
        return '`'.str_replace('`', '``', $identifier).'`';
    }
}
