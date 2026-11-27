<?php

namespace App\Http\Controllers;

use App\Http\Middleware\CheckMaintenanceMode;
use App\Models\ActivityLog;
use App\Models\User;
use Exception;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Password as PasswordBroker;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class AuthController extends Controller
{
    /** Log-in */
    public function login(Request $request)
    {
        try {
            $request->validate([
                'email' => 'required|email',
                'password' => 'required',
                'recaptcha_token' => 'required',
            ]);

            $throttleKey = Str::transliterate(Str::lower($request->email).'|login');

            if (RateLimiter::tooManyAttempts($throttleKey, 5)) {
                $seconds = RateLimiter::availableIn($throttleKey);

                return response()->json([
                    'message' => "Too many login attempts. Please try again in {$seconds} seconds.",
                ], 429);
            }

            $recaptcha = Http::asForm()->post('https://www.google.com/recaptcha/api/siteverify', [
                'secret' => config('services.recaptcha.secret'),
                'response' => $request->recaptcha_token,
                'remoteip' => $request->ip(),
            ]);

            if (! $recaptcha->json('success')) {
                RateLimiter::hit($throttleKey);

                return response()->json(['message' => 'ReCAPTCHA verification failed. Please try again.'], 403);
            }

            $user = User::where('email', $request->email)->first();

            if (! $user || ! Hash::check($request->password, $user->password)) {
                RateLimiter::hit($throttleKey);

                return response()->json(['message' => 'Invalid credentials. Please try again.'], 401);
            }

            if (! in_array($user->role, ['admin', 'head', 'staff'])) {
                RateLimiter::hit($throttleKey);

                return response()->json(['message' => 'Unauthorized access.'], 403);
            }

            if (! $user->hasVerifiedEmail()) {
                return response()->json(['message' => 'Email is not verified.', 'needs_verification' => true], 403);
            }

            if (strtolower((string) $user->status) !== 'active') {
                return response()->json([
                    'message' => 'Your account is currently inactive. Please contact the administrator.',
                ], 403);
            }

            if (CheckMaintenanceMode::isEnabled() && $user->role !== 'admin') {
                return response()->json([
                    'message' => 'System is currently under maintenance. Only administrators can log in at this time.',
                    'maintenance' => true,
                ], 503);
            }

            RateLimiter::clear($throttleKey);

            if (Hash::needsRehash($user->password)) {
                $user->password = Hash::make($request->password);
            }

            $token = $user->createToken('auth_token')->plainTextToken;

            $user->login_at = now();
            $user->save();

            ActivityLog::create([
                'user_id' => $user->id,
                'action' => 'login',
                'description' => "User {$user->full_name} ({$user->role}) logged in.",
                'ip_address' => $request->ip(),
            ]);

            return response()->json([
                'message' => 'Login successful!',
                'user' => $user,
                'role' => $user->role,
                'access_token' => $token,
                'token_type' => 'Bearer',
            ]);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('AuthController login Error: '.$e->getMessage().' on line '.$e->getLine().' in '.$e->getFile());

            return response()->json(['message' => 'Unable to process your login due to a server error. Please check your connection and try again.'], 500);
        }
    }

    /** Log-out */
    public function logout(Request $request)
    {
        try {
            $user = $request->user();
            if ($user) {
                ActivityLog::create([
                    'user_id' => $user->id,
                    'action' => 'logout',
                    'description' => "User {$user->full_name} logged out.",
                    'ip_address' => $request->ip(),
                ]);
                $user->currentAccessToken()->delete();
            }

            return response()->json(['message' => 'Logged out successfully']);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('AuthController logout Error: '.$e->getMessage().' on line '.$e->getLine().' in '.$e->getFile());

            return response()->json(['message' => 'Unable to complete logout due to a server problem. Please try again.'], 500);
        }
    }

    /** Authenticated User Profile */
    public function me(Request $request)
    {
        return response()->json($request->user(), 200);
    }

    /** Forgot Password */
    public function sendResetLinkEmail(Request $request)
    {
        try {
            $request->validate([
                'email' => 'required|email',
                'recaptcha_token' => 'required',
            ]);

            $throttleKey = Str::transliterate(Str::lower($request->email).'|forgot-password');

            if (RateLimiter::tooManyAttempts($throttleKey, 3)) {
                $seconds = RateLimiter::availableIn($throttleKey);

                return response()->json([
                    'message' => "Too many requests. Please try again in {$seconds} seconds.",
                ], 429);
            }

            $recaptcha = Http::asForm()->post('https://www.google.com/recaptcha/api/siteverify', [
                'secret' => config('services.recaptcha.secret'),
                'response' => $request->recaptcha_token,
                'remoteip' => $request->ip(),
            ]);

            if (! $recaptcha->json('success')) {
                RateLimiter::hit($throttleKey);

                return response()->json(['message' => 'ReCAPTCHA verification failed.'], 403);
            }

            $status = PasswordBroker::sendResetLink($request->only('email'));

            if ($status === PasswordBroker::RESET_LINK_SENT) {
                RateLimiter::hit($throttleKey);

                $user = User::where('email', $request->email)->first();
                if ($user) {
                    ActivityLog::create([
                        'user_id' => $user->id,
                        'action' => 'forgot_password',
                        'description' => "User {$user->full_name} requested a password reset link.",
                        'ip_address' => $request->ip(),
                    ]);
                }

                return response()->json(['message' => 'Password reset link sent!']);
            }

            RateLimiter::hit($throttleKey);

            return response()->json(['message' => 'Unable to send reset link.'], 400);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('AuthController sendResetLinkEmail Error: '.$e->getMessage().' on line '.$e->getLine().' in '.$e->getFile());

            return response()->json(['message' => 'Unable to send the password reset link due to a server error. Please try again later.'], 500);
        }
    }

    /** Reset Password */
    public function resetPassword(Request $request)
    {
        try {
            $request->validate([
                'token' => 'required',
                'email' => 'required|email',
                'password' => [
                    'required',
                    'confirmed',
                    Password::min(8)
                        ->mixedCase()
                        ->numbers()
                        ->symbols(),
                ],
            ]);

            $status = PasswordBroker::reset(
                $request->only('email', 'password', 'password_confirmation', 'token'),
                function ($user, $password) {
                    $user->forceFill([
                        'password' => Hash::make($password),
                    ])->setRememberToken(Str::random(60));
                    $user->save();
                }
            );

            if ($status === PasswordBroker::PASSWORD_RESET) {
                $user = User::where('email', $request->email)->first();

                $user->tokens()->delete();

                $isVerified = $user->hasVerifiedEmail();
                $isActive = strtolower((string) $user->status) === 'active';
                $token = null;
                $canAutoLogin = ! CheckMaintenanceMode::isEnabled() || $user->role === 'admin';

                if ($isVerified && $isActive && $canAutoLogin && in_array($user->role, ['admin', 'head', 'staff'])) {
                    $token = $user->createToken('auth_token')->plainTextToken;
                    $user->login_at = now();
                    $user->save();
                }

                ActivityLog::create([
                    'user_id' => $user->id,
                    'action' => 'reset_password',
                    'description' => "User {$user->full_name} successfully reset their password.",
                    'ip_address' => $request->ip(),
                ]);

                return response()->json([
                    'message' => 'Password reset success',
                    'role' => $user->role,
                    'verified' => $isVerified,
                    'is_active' => $isActive,
                    'maintenance' => ! $canAutoLogin,
                    'status' => $user->status,
                    'token' => $token,
                    'user' => $user,
                ]);
            }

            return response()->json(['message' => 'Invalid token or email.'], 400);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('AuthController resetPassword Error: '.$e->getMessage().' on line '.$e->getLine().' in '.$e->getFile());

            return response()->json(['message' => 'Unable to update your password due to a server problem. Please try again.'], 500);
        }
    }

    /** Verification */
    public function resendVerification(Request $request)
    {
        try {
            $request->validate(['email' => 'required|email']);

            $throttleKey = Str::transliterate(Str::lower($request->email).'|resend-verification');

            if (RateLimiter::tooManyAttempts($throttleKey, 3)) {
                $seconds = RateLimiter::availableIn($throttleKey);

                return response()->json([
                    'message' => "Too many requests. Please try again in {$seconds} seconds.",
                ], 429);
            }

            $user = User::where('email', $request->email)->first();

            if (! $user) {
                RateLimiter::hit($throttleKey);

                return response()->json(['message' => 'Verification link sent.']);
            }

            if ($user->hasVerifiedEmail()) {
                return response()->json(['message' => 'Email is already verified.']);
            }

            $user->sendEmailVerificationNotification();
            RateLimiter::hit($throttleKey);

            ActivityLog::create([
                'user_id' => $user->id,
                'action' => 'resend_verification',
                'description' => "User {$user->full_name} requested a new email verification link.",
                'ip_address' => $request->ip(),
            ]);

            return response()->json(['message' => 'Verification link sent to your email!']);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('AuthController resendVerification Error: '.$e->getMessage().' on line '.$e->getLine().' in '.$e->getFile());

            return response()->json(['message' => 'Unable to resend the verification link due to a server error. Please try again later.'], 500);
        }
    }
}
