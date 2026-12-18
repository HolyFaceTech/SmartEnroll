<?php

$configuredOrigins = env('CORS_ALLOWED_ORIGINS', '');
$allowedOrigins = array_values(array_filter(
    array_map('trim', explode(',', (string) $configuredOrigins)),
    static fn (string $origin): bool => $origin !== ''
));

if ($allowedOrigins === []) {
    $fallback = array_filter([
        rtrim((string) env('FRONTEND_URL', ''), '/'),
        rtrim((string) env('APP_URL', ''), '/'),
    ]);
    $allowedOrigins = array_values(array_unique($fallback ?: ['http://127.0.0.1:8000']));
}

return [
    'paths' => ['api/*', 'sanctum/csrf-cookie'],

    'allowed_methods' => ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],

    'allowed_origins' => $allowedOrigins,

    'allowed_origins_patterns' => [],

    'allowed_headers' => ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'X-Socket-ID'],

    'exposed_headers' => ['Content-Disposition', 'Retry-After', 'X-RateLimit-Limit', 'X-RateLimit-Remaining'],

    'max_age' => 600,

    'supports_credentials' => false,
];
