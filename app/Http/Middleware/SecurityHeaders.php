<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class SecurityHeaders
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        $response->headers->set('X-Content-Type-Options', 'nosniff');
        $response->headers->set('X-Frame-Options', 'SAMEORIGIN');
        $response->headers->set('Referrer-Policy', 'strict-origin-when-cross-origin');
        $response->headers->set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

        if ($request->isSecure() && app()->isProduction()) {
            $response->headers->set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
        }

        // Apply Content-Security-Policy on built assets (skip when Vite HMR dev server is active)
        $isViteHot = file_exists(public_path('hot'));
        if (! $isViteHot && ! $request->is('api/*')) {
            $csp = implode('; ', [
                "default-src 'self'",
                "script-src 'self' https://www.google.com https://www.gstatic.com",
                "style-src 'self' 'unsafe-inline'",
                "img-src 'self' data: blob: https://ui-avatars.com",
                "font-src 'self' data:",
                "connect-src 'self' ws: wss: https://www.google.com",
                "frame-src 'self' https://www.google.com https://recaptcha.google.com",
                "object-src 'none'",
                "base-uri 'self'",
                "frame-ancestors 'self'",
            ]);
            $response->headers->set('Content-Security-Policy', $csp);
        }

        return $response;
    }
}
