<?php

namespace App\Http\Controllers;

use App\Mail\UserCredentials;
use App\Mail\UserUpdated;
use App\Models\ActivityLog;
use App\Models\User;
use Exception;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password as PasswordBroker;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class UserController extends Controller
{
    private const MAX_IMPORT_ROWS = 100;

    /** Security Role */
    private function checkAccess($authUser)
    {
        if (! in_array($authUser->role, ['admin', 'head'])) {
            abort(403, 'Unauthorized Access. You do not have permission to manage Users.');
        }
    }

    /** Generate a secure password setup URL using Laravel's PasswordBroker */
    private function buildPasswordSetupUrl(User $user): string
    {
        $token = PasswordBroker::createToken($user);
        $frontendUrl = rtrim((string) config('app.frontend_url'), '/');

        return $frontendUrl.'/password-reset/'.$token.'?email='.urlencode($user->email);
    }

    /** DataTable */
    public function index(Request $request)
    {
        try {
            $authUser = Auth::user();
            $this->checkAccess($authUser);

            $query = User::query();

            if ($authUser->role === 'head') {
                $query->whereIn('role', ['head', 'staff']);
            }

            if ($request->filled('search')) {
                $searchTerm = trim($request->input('search'));

                if ($searchTerm !== '') {
                    $like = '%'.$searchTerm.'%';

                    $query->where(function ($q) use ($like) {
                        $q->where('first_name', 'LIKE', $like)
                            ->orWhere('middle_name', 'LIKE', $like)
                            ->orWhere('last_name', 'LIKE', $like)
                            ->orWhere('suffix', 'LIKE', $like)
                            ->orWhere('email', 'LIKE', $like)
                            ->orWhere('role', 'LIKE', $like)
                            ->orWhere('status', 'LIKE', $like)
                            ->orWhere('contact_number', 'LIKE', $like)
                            ->orWhere('birthday', 'LIKE', $like)
                            ->orWhere('gender', 'LIKE', $like)
                            ->orWhereRaw(
                                "CONCAT_WS(' ', first_name, NULLIF(middle_name, ''), last_name, NULLIF(suffix, '')) LIKE ?",
                                [$like]
                            )
                            ->orWhereRaw(
                                "CONCAT_WS(' ', first_name, CASE WHEN middle_name IS NOT NULL AND middle_name != '' THEN CONCAT(SUBSTR(middle_name, 1, 1), '.') ELSE NULL END, last_name, NULLIF(suffix, '')) LIKE ?",
                                [$like]
                            )
                            ->orWhereRaw(
                                "CONCAT(first_name, ' ', last_name) LIKE ?",
                                [$like]
                            );
                    });
                }
            }

            $perPage = min(max((int) $request->input('per_page', 10), 1), 100);
            $users = $query->latest()->paginate($perPage);

            return response()->json($users);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('UserController index Error: '.$e->getMessage().' on line '.$e->getLine().' in '.$e->getFile());

            return response()->json(['message' => 'Failed to load user records. Please check your connection and try again.'], 500);
        }
    }

    /** Create */
    public function store(Request $request)
    {
        try {
            $authUser = Auth::user();
            $this->checkAccess($authUser);

            if ($authUser->role === 'head' && $request->role !== 'staff') {
                return response()->json(['message' => 'Unauthorized Action: You only have permission to create staff accounts.'], 403);
            }

            $customMessages = [
                'email.unique' => 'This email address is already registered to another user.',
                'password.min' => 'The password is too short. It must be at least 8 characters long.',
                'role.in' => 'Please select a valid user role (Admin, Head, or Staff).',
                'gender.in' => 'Please select a valid gender option.',
                'contact_number.digits' => 'Contact number must be exactly 11 digits.',
            ];

            $validated = $request->validate([
                'first_name' => 'required|string',
                'last_name' => 'required|string',
                'middle_name' => 'nullable|string',
                'suffix' => 'nullable|string',
                'email' => 'required|email|unique:users,email',
                'password' => [
                    'required',
                    Password::min(8)->mixedCase()->numbers()->symbols(),
                ],
                'role' => 'required|in:admin,head,staff',
                'status' => 'required|in:active,inactive',
                'contact_number' => 'required|digits:11',
                'birthday' => 'required|date',
                'gender' => 'required|in:Male,Female',
            ], $customMessages);

            $userData = $validated;
            $userData['password'] = Hash::make($validated['password']);

            $user = User::create($userData);
            $fullName = trim("{$user->first_name} {$user->last_name}");

            ActivityLog::create([
                'user_id' => $authUser->id,
                'action' => 'create',
                'description' => "Created user account: {$fullName} ({$user->role})",
                'ip_address' => $request->ip(),
            ]);

            try {
                $verificationUrl = URL::temporarySignedRoute(
                    'verification.verify.api',
                    Carbon::now()->addHours(24),
                    ['id' => $user->id, 'hash' => sha1($user->email)]
                );
                $setupPasswordUrl = $this->buildPasswordSetupUrl($user);
                Mail::to($user->email)->queue(new UserCredentials($user, $verificationUrl, $setupPasswordUrl));
            } catch (\Throwable $mailError) {
                Log::warning('UserController store Mail Error: '.$mailError->getMessage());
            }

            return response()->json(['message' => 'User account successfully created!'], 201);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('UserController store Error: '.$e->getMessage().' on line '.$e->getLine().' in '.$e->getFile());

            return response()->json(['message' => 'Unable to create user account due to a server error. Please try again later.'], 500);
        }
    }

    /** Update */
    public function update(Request $request, $id)
    {
        try {
            $authUser = Auth::user();
            $this->checkAccess($authUser);

            $user = User::find($id);
            if (! $user) {
                return response()->json(['message' => 'Update Failed: User record no longer exists or was already deleted.'], 404);
            }

            if ($authUser->role === 'head') {
                if (in_array($user->role, ['admin', 'head'])) {
                    return response()->json(['message' => 'Permission Denied: You cannot modify Administrator or Head accounts.'], 403);
                }
                if ($request->role !== 'staff') {
                    return response()->json(['message' => 'Permission Denied: You can only assign the "Staff" role.'], 403);
                }
            }

            $customMessages = [
                'email.unique' => 'This email address is already in use by another user account.',
                'password.min' => 'The new password must be at least 8 characters long.',
                'contact_number.digits' => 'Contact number must be exactly 11 digits.',
            ];

            $validated = $request->validate([
                'first_name' => 'required|string',
                'last_name' => 'required|string',
                'middle_name' => 'nullable|string',
                'suffix' => 'nullable|string',
                'email' => 'required|email|unique:users,email,'.$id,
                'role' => 'required|in:admin,head,staff',
                'status' => 'required|in:active,inactive',
                'contact_number' => 'required|digits:11',
                'birthday' => 'required|date',
                'gender' => 'required|in:Male,Female',
            ], $customMessages);

            if ($authUser->id == $user->id) {
                if ($validated['role'] !== $user->role) {
                    return response()->json([
                        'message' => 'Action Blocked: You cannot change your own account role.',
                    ], 403);
                }

                if (strtolower((string) $validated['status']) !== 'active') {
                    return response()->json([
                        'message' => 'Action Blocked: You cannot deactivate your currently active account.',
                    ], 403);
                }
            }

            $plainPassword = null;
            if ($request->filled('password')) {
                $request->validate([
                    'password' => [Password::min(8)->mixedCase()->numbers()->symbols()],
                ]);
                $plainPassword = $request->password;
                $validated['password'] = Hash::make($plainPassword);
            }

            $incomingBirthday = Carbon::parse($validated['birthday'])->format('Y-m-d');
            $existingBirthday = $user->birthday ? Carbon::parse($user->birthday)->format('Y-m-d') : null;

            if ($existingBirthday === $incomingBirthday) {
                unset($validated['birthday']);
            } else {
                $validated['birthday'] = $incomingBirthday;
            }

            $emailChanged = strtolower((string) $user->email) !== strtolower((string) $validated['email']);
            $roleChanged = $user->role !== $validated['role'];

            $user->fill($validated);

            if ($emailChanged) {
                $user->email_verified_at = null;
            }

            $changes = $user->getDirty();
            unset($changes['updated_at'], $changes['email_verified_at']);

            if (array_key_exists('birthday', $changes)) {
                $changes['birthday'] = Carbon::parse($changes['birthday'])->format('Y-m-d');
            }

            if ($plainPassword && array_key_exists('password', $changes)) {
                $changes['password'] = 'Updated (hidden for security)';
            }

            $user->save();

            if (strtolower((string) $user->status) === 'inactive' || $plainPassword || $roleChanged || $emailChanged) {
                $user->tokens()->delete();
            }

            $fullName = trim("{$user->first_name} {$user->last_name}");

            ActivityLog::create([
                'user_id' => $authUser->id,
                'action' => 'update',
                'description' => "Updated user account: {$fullName}",
                'ip_address' => $request->ip(),
            ]);

            $emailStatusMessage = '';
            $mailFailed = false;

            if (! empty($changes)) {
                try {
                    Mail::to($user->email)->queue(new UserUpdated($user, $changes));
                } catch (\Throwable $mailError) {
                    $mailFailed = true;
                    Log::warning('UserController update Mail Error: '.$mailError->getMessage());
                }
            }

            if ($emailChanged) {
                try {
                    $user->sendEmailVerificationNotification();
                } catch (\Throwable $verifyError) {
                    $mailFailed = true;
                    Log::warning('UserController update Verification Mail Error: '.$verifyError->getMessage());
                }
            }

            if ($emailChanged) {
                $emailStatusMessage = $mailFailed
                    ? 'User successfully updated, but one or more notification emails failed to send.'
                    : 'User updated! Notification & new email verification link sent.';
            } elseif (! empty($changes)) {
                $emailStatusMessage = $mailFailed
                    ? 'User successfully updated, but the notification email failed to send.'
                    : 'User successfully updated & notification email sent!';
            } else {
                $emailStatusMessage = 'Saved successfully (No changes were made).';
            }

            return response()->json([
                'message' => $emailStatusMessage,
                'user' => $user,
            ]);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('UserController update Error: '.$e->getMessage().' on line '.$e->getLine().' in '.$e->getFile());

            return response()->json(['message' => 'Unable to update user account due to a server problem. Please try again.'], 500);
        }
    }

    /** Single Delete */
    public function destroy($id)
    {
        try {
            $authUser = Auth::user();
            $this->checkAccess($authUser);

            if ($authUser->id == $id) {
                return response()->json(['message' => 'Action Blocked: You cannot delete your currently active account.'], 403);
            }

            $user = User::find($id);

            if ($user) {
                if ($authUser->role === 'head' && in_array($user->role, ['admin', 'head'])) {
                    return response()->json(['message' => 'Permission Denied: You are not authorized to delete this account level.'], 403);
                }

                $fullName = trim("{$user->first_name} {$user->last_name}");
                $user->tokens()->delete();
                $user->delete();

                ActivityLog::create([
                    'user_id' => $authUser->id,
                    'action' => 'delete',
                    'description' => "Deleted user account: {$fullName}",
                    'ip_address' => request()->ip(),
                ]);

                return response()->json(['message' => 'User account has been successfully deleted.']);
            }

            return response()->json(['message' => 'Deletion Failed: User not found or was already removed.'], 404);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('UserController destroy Error: '.$e->getMessage().' on line '.$e->getLine().' in '.$e->getFile());

            return response()->json(['message' => 'An error occurred while deleting the user. Please check your network and try again.'], 500);
        }
    }

    /** Bulk Delete */
    public function bulkDelete(Request $request)
    {
        try {
            $authUser = Auth::user();
            $this->checkAccess($authUser);

            $request->validate([
                'ids' => 'required|array|max:50',
                'ids.*' => 'exists:users,id',
            ], [
                'ids.max' => 'You can only delete up to 50 users at a single time.',
            ]);

            $ids = $request->ids;
            $ids = array_diff($ids, [$authUser->id]);

            $users = User::whereIn('id', $ids)->get();
            $deletedCount = 0;

            foreach ($users as $user) {
                if ($authUser->role === 'head' && in_array($user->role, ['admin', 'head'])) {
                    continue;
                }

                $user->tokens()->delete();
                $user->delete();
                $deletedCount++;
            }

            if ($deletedCount === 0) {
                return response()->json(['message' => 'No accounts were deleted. You may lack permission for the selected users.'], 403);
            }

            ActivityLog::create([
                'user_id' => $authUser->id,
                'action' => 'bulk_delete',
                'description' => "Bulk deleted {$deletedCount} user account(s)",
                'ip_address' => $request->ip(),
            ]);

            return response()->json(['message' => "Successfully deleted {$deletedCount} selected user(s)."]);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('UserController bulkDelete Error: '.$e->getMessage().' on line '.$e->getLine().' in '.$e->getFile());

            return response()->json(['message' => 'Unable to process bulk deletion due to a server error. Please try again.'], 500);
        }
    }

    /** Import User Account */
    public function importUsers(Request $request)
    {
        try {
            $authUser = Auth::user();

            if ($authUser->role !== 'admin') {
                return response()->json(['message' => 'Permission Denied: Only Administrators are allowed to import users.'], 403);
            }

            $request->validate([
                'file' => 'required|file|mimes:csv|max:2048',
            ]);

            $file = $request->file('file');
            $csvData = file_get_contents($file);
            $lines = array_values(array_filter(
                preg_split('/\r\n|\r|\n/', trim($csvData)),
                fn ($line) => trim($line) !== ''
            ));
            $rows = array_map('str_getcsv', $lines);

            if (count($rows) < 2) {
                return response()->json(['message' => 'CSV is empty or missing headers.'], 422);
            }

            $header = array_map('trim', array_shift($rows));

            if (count($rows) > self::MAX_IMPORT_ROWS) {
                return response()->json([
                    'message' => 'Import limit exceeded. You can only import up to '.self::MAX_IMPORT_ROWS.' users per CSV file.',
                ], 422);
            }

            $requiredHeaders = ['first_name', 'last_name', 'middle_name', 'suffix', 'email', 'role', 'status', 'contact_number', 'birthday', 'gender'];

            $missingHeaders = array_diff($requiredHeaders, $header);
            if (! empty($missingHeaders)) {
                return response()->json([
                    'message' => 'CSV Format is incorrect. Missing required columns.',
                    'missing_columns' => array_values($missingHeaders),
                ], 422);
            }

            $importedCount = 0;
            $safeSymbols = '!@#$%^&*()_+';
            $pendingEmails = [];

            DB::transaction(function () use ($rows, $header, &$importedCount, $safeSymbols, &$pendingEmails) {
                $rowNumber = 2;
                $processedEmails = [];

                foreach ($rows as $row) {
                    if (count($header) !== count($row)) {
                        throw ValidationException::withMessages([
                            'file' => ["Row {$rowNumber}: Missing or extra columns in this row."],
                        ]);
                    }

                    $data = array_combine($header, array_map('trim', $row));

                    $data = array_map(function ($value) {
                        return $value === '' ? null : $value;
                    }, $data);

                    if (isset($data['status'])) {
                        $data['status'] = strtolower($data['status']);
                    }
                    if (isset($data['role'])) {
                        $data['role'] = strtolower($data['role']);
                    }

                    $currentEmail = $data['email'] ? strtolower($data['email']) : null;
                    if ($currentEmail && in_array($currentEmail, $processedEmails, true)) {
                        throw ValidationException::withMessages([
                            'file' => ["Row {$rowNumber}: Duplicate email ('{$data['email']}') found inside the CSV file."],
                        ]);
                    }
                    if ($currentEmail) {
                        $processedEmails[] = $currentEmail;
                    }

                    $validator = Validator::make($data, [
                        'first_name' => 'required|string',
                        'last_name' => 'required|string',
                        'email' => 'required|email|unique:users,email',
                        'role' => 'required|in:admin,head,staff',
                        'status' => 'required|in:active,inactive',
                        'contact_number' => 'required|digits:11',
                        'birthday' => 'required|date',
                        'gender' => 'required|in:Male,Female',
                    ]);

                    if ($validator->fails()) {
                        throw ValidationException::withMessages([
                            'file' => ["Row {$rowNumber}: ".implode(', ', $validator->errors()->all())],
                        ]);
                    }

                    $plainPassword = str_shuffle(
                        Str::random(8).
                        $safeSymbols[rand(0, strlen($safeSymbols) - 1)].
                        rand(0, 9).
                        strtoupper(Str::random(1)).
                        strtolower(Str::random(1))
                    );

                    $user = User::create([
                        'first_name' => $data['first_name'],
                        'last_name' => $data['last_name'],
                        'middle_name' => $data['middle_name'] ?? null,
                        'suffix' => $data['suffix'] ?? null,
                        'email' => $data['email'],
                        'password' => Hash::make($plainPassword),
                        'role' => $data['role'],
                        'status' => $data['status'],
                        'contact_number' => $data['contact_number'],
                        'birthday' => $data['birthday'],
                        'gender' => $data['gender'],
                    ]);

                    $verificationUrl = URL::temporarySignedRoute(
                        'verification.verify.api',
                        Carbon::now()->addHours(24),
                        ['id' => $user->id, 'hash' => sha1($user->email)]
                    );

                    $pendingEmails[] = [
                        'user' => $user,
                        'url' => $verificationUrl,
                    ];

                    $importedCount++;
                    $rowNumber++;
                }
            });

            foreach ($pendingEmails as $mailData) {
                try {
                    $setupPasswordUrl = $this->buildPasswordSetupUrl($mailData['user']);
                    Mail::to($mailData['user']->email)->queue(
                        new UserCredentials($mailData['user'], $mailData['url'], $setupPasswordUrl)
                    );
                } catch (\Throwable $mailError) {
                    Log::warning('UserController importUsers Mail Error for '.$mailData['user']->email.': '.$mailError->getMessage());
                }
            }

            if ($importedCount > 0) {
                ActivityLog::create([
                    'user_id' => $authUser->id,
                    'action' => 'import_csv',
                    'description' => "Imported {$importedCount} user account(s) via CSV",
                    'ip_address' => $request->ip(),
                ]);
            }

            return response()->json(['message' => "Successfully imported {$importedCount} valid user records."]);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (\Throwable $e) {
            Log::error('UserController import Error: '.$e->getMessage().' on line '.$e->getLine().' in '.$e->getFile());

            return response()->json(['message' => 'Unable to import users due to a server error. Please try again later.'], 500);
        }
    }
}
