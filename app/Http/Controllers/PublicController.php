<?php

namespace App\Http\Controllers;

use App\Mail\StudentApplication;
use App\Mail\StudentRequest;
use App\Models\EnrollmentSetting;
use App\Models\Request as DocumentRequest;
use App\Models\Strand;
use App\Models\Student;
use App\Models\StudentRequirement;
use App\Services\Sidebar\SidebarIndicatorService;
use Carbon\Carbon;
use Exception;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class PublicController extends Controller
{
    private const REQUEST_VERIFY_CACHE_PREFIX = 'public_request_verify:';

    private const REQUEST_VERIFY_TTL_MINUTES = 15;

    /** Get Enrollment Settings (Cached for 5 minutes; auto-invalidated on model changes) */
    public function getSettings()
    {
        try {
            $settings = Cache::remember(
                'public_enrollment_settings',
                now()->addMinutes(5),
                static fn () => EnrollmentSetting::latest()->first()
            );

            return response()->json($settings);
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('PublicController getSettings Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Failed to load settings.'], 500);
        }
    }

    /** Get Strands (Cached for 10 minutes; auto-invalidated on model changes) */
    public function getStrands()
    {
        try {
            $strands = Cache::remember(
                'public_strands',
                now()->addMinutes(10),
                static fn () => Strand::select('id', 'code', 'description')->get()
            );

            return response()->json($strands);
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('PublicController getStrands Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Failed to load strands.'], 500);
        }
    }

    /** Check LRN */
    public function checkLrn(Request $request)
    {
        try {
            $request->validate([
                'lrn' => 'required|digits:12',
            ], [
                'lrn.required' => 'LRN is required.',
                'lrn.digits' => 'LRN must be exactly 12 digits.',
            ]);

            $student = Student::where('lrn', $request->lrn)->first();

            // Freshmen
            if (! $student) {
                return response()->json([
                    'message' => 'Ready for enrollment.',
                    'is_freshman' => true,
                ], 200);
            }

            // Old Students
            return response()->json([
                'message' => 'Record found. Old students must proceed to the Registrar\'s Office for enrollment.',
                'status' => $student->status,
                'is_freshman' => false,
            ], 403);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('PublicController checkLrn Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'An error occurred while verifying LRN. Please try again later.'], 500);
        }
    }

    /** Check Enrollment Status (Requires LRN + Date of Birth to protect student PII) */
    public function checkStatus(Request $request)
    {
        try {
            $request->validate([
                'lrn' => 'required|digits:12',
                'date_of_birth' => 'required|date',
            ], [
                'lrn.required' => 'LRN is required.',
                'lrn.digits' => 'LRN must be exactly 12 digits.',
                'date_of_birth.required' => 'Date of Birth is required.',
                'date_of_birth.date' => 'Please provide a valid Date of Birth.',
            ]);

            $student = Student::with(['strand', 'section', 'academic', 'requirement'])
                ->where('lrn', $request->lrn)
                ->whereHas('profile', function ($query) use ($request) {
                    $query->whereDate('date_of_birth', $request->date_of_birth);
                })
                ->first();

            if (! $student) {
                return response()->json([
                    'message' => 'Record not found. Please check your LRN and Date of Birth.',
                ], 404);
            }

            return response()->json([
                'student_number' => $student->student_number,
                'lrn' => $student->lrn,
                'first_name' => $student->first_name,
                'middle_name' => $student->middle_name,
                'last_name' => $student->last_name,
                'suffix' => $student->suffix,
                'status' => $student->status,
                'grade_level' => $student->academic->grade_level ?? 'N/A',
                'term' => $student->academic->term ?? 'N/A',
                'strand' => [
                    'code' => $student->strand->code ?? 'N/A',
                ],
                'section' => [
                    'name' => $student->section->name ?? 'TBA',
                ],
                'photo_url' => $student->requirement?->signedFileUrl('photo_2x2', 5),
            ], 200);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('PublicController checkStatus Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Failed to check status. Please try again later.'], 500);
        }
    }

    /** Enrollment Form for Freshmen */
    public function enrollNew(Request $request)
    {
        try {
            $settings = EnrollmentSetting::latest()->first();

            if (! $this->isEnrollmentOpen($settings)) {
                return response()->json(['message' => 'Enrollment is currently closed or in maintenance.'], 403);
            }

            $validated = $request->validate([
                'lrn' => 'required|digits:12|unique:students,lrn',
                'email' => 'required|email|unique:students,email',
                'last_name' => 'required|string|max:255',
                'first_name' => 'required|string|max:255',
                'middle_name' => 'nullable|string|max:255',
                'suffix' => 'nullable|string|max:50',
                'contact_number' => 'required|digits:11',

                'date_of_birth' => 'required|date',
                'gender' => 'required|in:Male,Female',
                'civil_status' => 'required|string',
                'citizenship' => 'required|string',
                'religion' => 'required|string',
                'place_of_birth' => 'required|string',
                'home_address' => 'required|string',
                'provincial_address' => 'nullable|string',

                'guardian_name' => 'required|string',
                'guardian_occupation' => 'required|string',
                'guardian_contact' => 'required|digits:11',
                'father_name' => 'nullable|string|max:255',
                'father_occupation' => 'nullable|string|max:255',
                'father_contact' => 'nullable|digits:11',
                'mother_name' => 'nullable|string|max:255',
                'mother_occupation' => 'nullable|string|max:255',
                'mother_contact' => 'nullable|digits:11',
                'employer_name' => 'nullable|string|max:255',
                'employer_contact' => 'nullable|digits:11',

                'strand_id' => 'required|exists:strands,id',
                'current_school_attended' => 'required|string|max:255',
                'learning_modality' => 'required|in:Face-to-Face,Modular',
                'general_average' => 'nullable|numeric|min:75|max:100',

                'file_psa' => 'nullable|file|mimes:pdf,jpg,jpeg,png|max:2048',
                'file_form137' => 'nullable|file|mimes:pdf,jpg,jpeg,png|max:2048',
                'file_good_moral' => 'nullable|file|mimes:pdf,jpg,jpeg,png|max:2048',
                'file_diploma' => 'nullable|file|mimes:pdf,jpg,jpeg,png|max:2048',
                'file_card' => 'nullable|file|mimes:pdf,jpg,jpeg,png|max:2048',
                'file_picture' => 'nullable|file|mimes:jpg,jpeg,png|max:2048',
                'recaptcha_token' => 'required|string',
            ], [
                'lrn.unique' => 'This LRN is already registered in our system.',
                'email.unique' => 'This email address is already in use.',
                'recaptcha_token.required' => 'Please complete the CAPTCHA verification.',
            ]);

            if (! $this->verifyRecaptcha($request)) {
                return response()->json([
                    'message' => 'CAPTCHA verification failed. Please try again.',
                ], 422);
            }

            $folderName = trim((string) $request->lrn);
            $disk = Storage::disk(StudentRequirement::STORAGE_DISK);
            $disk->makeDirectory("students/{$folderName}");

            $filePaths = [];
            $uploadedFiles = [];
            $fileMap = [
                'file_psa' => 'psa',
                'file_form137' => 'form_137',
                'file_good_moral' => 'good_moral',
                'file_diploma' => 'diploma',
                'file_card' => 'form_138',
                'file_picture' => 'photo_2x2',
            ];

            try {
                foreach ($fileMap as $requestKey => $dbKey) {
                    if ($request->hasFile($requestKey)) {
                        $file = $request->file($requestKey);
                        $filename = time().'_'.Str::random(6).'_'.preg_replace('/[^A-Za-z0-9\-\.]/', '_', $file->getClientOriginalName());
                        $path = $file->storeAs("students/{$folderName}", $filename, StudentRequirement::STORAGE_DISK);
                        $filePaths[$dbKey] = $path;
                        $uploadedFiles[] = $path;
                    }
                }

                $student = DB::transaction(function () use ($request, $settings, $filePaths) {
                    $student = Student::create([
                        'lrn' => $request->lrn,
                        'first_name' => $request->first_name,
                        'last_name' => $request->last_name,
                        'middle_name' => $request->middle_name,
                        'suffix' => $request->suffix,
                        'email' => $request->email,
                        'contact_number' => $request->contact_number,
                        'status' => 'pending',
                    ]);

                    $student->profile()->create($request->only([
                        'date_of_birth', 'gender', 'place_of_birth', 'citizenship',
                        'civil_status', 'religion', 'home_address', 'provincial_address',
                    ]));

                    $student->academic()->create([
                        'current_school_attended' => $request->current_school_attended,
                        'strand_id' => $request->strand_id,
                        'learning_modality' => $request->learning_modality,
                        'general_average' => $request->general_average,
                        'grade_level' => '11',
                        'term' => '1st',
                        'school_year' => $settings->school_year,
                        'section_id' => null,
                    ]);

                    $student->family()->create($request->only([
                        'employer_name', 'employer_contact', 'father_name', 'father_occupation',
                        'father_contact', 'mother_name', 'mother_occupation', 'mother_contact',
                        'guardian_name', 'guardian_occupation', 'guardian_contact',
                    ]));

                    $student->requirement()->create(array_merge(['hard_copies' => []], $filePaths));

                    return $student;
                });
            } catch (\Throwable $txError) {
                // Clean up only the files uploaded during this failed request
                foreach ($uploadedFiles as $path) {
                    if ($disk->exists($path)) {
                        $disk->delete($path);
                    }
                }

                throw $txError;
            }

            try {
                Mail::to($student->email)->queue(new StudentApplication($student));
            } catch (\Throwable $mailError) {
                Log::warning('Public Enrollment Email Failed: '.$mailError->getMessage());
            }

            app(SidebarIndicatorService::class)->broadcastRegistrar();

            return response()->json([
                'message' => 'Application submitted successfully!',
                'student_id' => $student->id,
            ], 201);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('Public Enrollment Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'An unexpected server error occurred during enrollment. Please try again later.'], 500);
        }
    }

    /** Check Enrollment if Open */
    private function isEnrollmentOpen($settings)
    {
        if (! $settings) {
            return false;
        }

        $now = Carbon::now()->format('Y-m-d');

        return $now >= $settings->start_date->format('Y-m-d') && $now <= $settings->end_date->format('Y-m-d');
    }

    /** Verify Google reCAPTCHA v2 Token */
    private function verifyRecaptcha(Request $request): bool
    {
        $secret = config('services.recaptcha.secret');

        if (empty($secret)) {
            Log::error('PublicController reCAPTCHA Error: Missing reCAPTCHA secret key in config/services.php.');

            return false;
        }

        try {
            $response = Http::asForm()
                ->timeout(10)
                ->post('https://www.google.com/recaptcha/api/siteverify', [
                    'secret' => $secret,
                    'response' => $request->input('recaptcha_token'),
                    'remoteip' => $request->ip(),
                ]);

            return $response->successful() && (bool) $response->json('success', false);
        } catch (Exception $e) {
            Log::error('PublicController reCAPTCHA Verification Error: '.$e->getMessage());

            return false;
        }
    }

    /** Verify LRN + Date of Birth for Request and issue one-time verification token */
    public function verifyForRequest(Request $request)
    {
        try {
            $request->validate([
                'lrn' => 'required|digits:12',
                'date_of_birth' => 'required|date',
            ]);

            $student = Student::where('lrn', $request->lrn)
                ->whereHas('profile', function ($query) use ($request) {
                    $query->whereDate('date_of_birth', $request->date_of_birth);
                })
                ->with(['strand'])
                ->first();

            if (! $student) {
                return response()->json([
                    'message' => 'Verification failed. Incorrect LRN or Date of Birth. If you are not in the system, please proceed to the Registrar\'s Office to manually request documents.',
                ], 404);
            }

            $verificationToken = Str::random(40);
            Cache::put(
                self::REQUEST_VERIFY_CACHE_PREFIX.$verificationToken,
                [
                    'student_id' => $student->id,
                    'lrn' => $student->lrn,
                ],
                now()->addMinutes(self::REQUEST_VERIFY_TTL_MINUTES)
            );

            $fullName = collect([
                $student->first_name,
                $student->middle_name,
                $student->last_name,
                $student->suffix,
            ])
                ->map(fn ($part) => trim((string) $part))
                ->filter()
                ->implode(' ');

            return response()->json([
                'first_name' => $student->first_name,
                'middle_name' => $student->middle_name,
                'last_name' => $student->last_name,
                'suffix' => $student->suffix,
                'full_name' => $fullName,
                'student_number' => $student->student_number ?? 'N/A',
                'strand_code' => $student->strand->code ?? 'N/A',
                'verification_token' => $verificationToken,
            ], 200);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('PublicController verifyForRequest Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'An error occurred during verification. Please try again later.'], 500);
        }
    }

    /** Request Form (Requires valid one-time verification_token from verifyForRequest + reCAPTCHA) */
    public function submitRequest(Request $request)
    {
        try {
            $request->validate([
                'lrn' => 'required|digits:12',
                'verification_token' => 'required|string',
                'type' => 'required|string|max:1000',
                'purpose' => 'nullable|string|max:1000',
                'recaptcha_token' => 'required|string',
            ], [
                'verification_token.required' => 'Verification session is required. Please verify your LRN and Date of Birth first.',
                'recaptcha_token.required' => 'Please complete the CAPTCHA verification.',
            ]);

            if (! $this->verifyRecaptcha($request)) {
                return response()->json([
                    'message' => 'CAPTCHA verification failed. Please try again.',
                ], 422);
            }

            $cacheKey = self::REQUEST_VERIFY_CACHE_PREFIX.$request->input('verification_token');
            $verifiedContext = Cache::get($cacheKey);

            if (
                ! is_array($verifiedContext)
                || empty($verifiedContext['lrn'])
                || empty($verifiedContext['student_id'])
                || ! hash_equals((string) $verifiedContext['lrn'], (string) $request->lrn)
            ) {
                return response()->json([
                    'message' => 'Verification session expired or invalid. Please verify your LRN and Date of Birth again.',
                ], 403);
            }

            $student = Student::where('id', $verifiedContext['student_id'])
                ->where('lrn', $request->lrn)
                ->first();

            if (! $student) {
                Cache::forget($cacheKey);

                return response()->json([
                    'message' => 'LRN not found. Please visit the Registrar\'s Office.',
                ], 404);
            }

            $docRequest = DocumentRequest::create([
                'student_id' => $student->id,
                'type' => $request->type,
                'purpose' => $request->purpose,
                'status' => 'pending',
            ]);

            // Consume token so it cannot be replayed
            Cache::forget($cacheKey);

            try {
                if (! empty($student->email)) {
                    Mail::to($student->email)->queue(new StudentRequest($student, $docRequest));
                }
            } catch (\Throwable $mailError) {
                Log::warning('Public Document Request Email Failed: '.$mailError->getMessage());
            }

            app(SidebarIndicatorService::class)->broadcastRegistrar();

            return response()->json([
                'message' => 'Request submitted successfully! We will process it shortly.',
            ], 201);

        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('Public Request Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'An unexpected server error occurred while processing your request. Please try again later.'], 500);
        }
    }
}
