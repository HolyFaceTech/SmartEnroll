<?php

namespace App\Http\Middleware;

use Illuminate\Http\Middleware\TrustProxies as Middleware;
use Illuminate\Http\Request;

class TrustProxies extends Middleware
{
    /**
     * Headers used to detect proxies (explicitly excludes X-Forwarded-Prefix).
     *
     * @var int
     */
    protected $headers =
        Request::HEADER_X_FORWARDED_FOR |
        Request::HEADER_X_FORWARDED_HOST |
        Request::HEADER_X_FORWARDED_PORT |
        Request::HEADER_X_FORWARDED_PROTO |
        Request::HEADER_X_FORWARDED_AWS_ELB;

    /**
     * Resolve trusted proxies from cached configuration.
     *
     * @return array|string|null
     */
    protected function proxies()
    {
        $configured = config('app.trusted_proxies');

        if ($configured === null || $configured === '') {
            return null;
        }

        if (is_array($configured)) {
            return $configured;
        }

        $trimmed = trim((string) $configured);

        if ($trimmed === '') {
            return null;
        }

        if (in_array($trimmed, ['*', '**'], true)) {
            return $trimmed;
        }

        $proxies = array_values(array_filter(
            array_map('trim', explode(',', $trimmed)),
            static fn (string $value): bool => $value !== ''
        ));

        return $proxies === [] ? null : $proxies;
    }
}
