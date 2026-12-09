<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\User;
use Exception;
use Illuminate\Auth\Events\Verified;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class VerificationController extends Controller
{
    /** Verify Account */
    public function verify(Request $request, $id, $hash)
    {
        $frontendUrl = rtrim(config('app.frontend_url'), '/');

        try {
            if (! $request->hasValidSignature()) {
                return redirect($frontendUrl.'/login?status=invalid');
            }

            $user = User::find($id);

            if (! $user) {
                return redirect($frontendUrl.'/login?status=invalid');
            }

            if (! hash_equals((string) $hash, sha1($user->getEmailForVerification()))) {
                return redirect($frontendUrl.'/login?status=invalid');
            }

            if ($user->hasVerifiedEmail()) {
                return redirect($frontendUrl.'/login?status=already_verified');
            }

            if ($user->markEmailAsVerified()) {
                event(new Verified($user));

                ActivityLog::create([
                    'user_id' => $user->id,
                    'action' => 'verify_email',
                    'description' => 'Verified account email address',
                    'ip_address' => $request->ip(),
                ]);
            }

            if (strtolower((string) $user->status) !== 'active') {
                return redirect($frontendUrl.'/login?status=verified_inactive');
            }

            return redirect($frontendUrl.'/login?status=verified');

        } catch (Exception $e) {
            Log::error('VerificationController verify Error: '.$e->getMessage().' on line '.$e->getLine().' in '.$e->getFile());

            return redirect($frontendUrl.'/login?status=error');
        }
    }
}
