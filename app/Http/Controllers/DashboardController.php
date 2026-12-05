<?php

namespace App\Http\Controllers;

use App\Models\Strand;
use App\Services\Dashboard\DashboardService;
use Carbon\Carbon;
use Exception;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class DashboardController extends Controller
{
    public function __construct(
        private DashboardService $dashboardService
    ) {}

    /** Security */
    private function checkAccess($authUser): void
    {
        if (! $authUser || ! in_array(strtolower((string) $authUser->role), ['admin', 'head', 'staff'], true)) {
            abort(403, 'Unauthorized Access. You do not have permission to view the dashboard.');
        }
    }

    /** Meta */
    public function meta()
    {
        try {
            $authUser = Auth::user();
            $this->checkAccess($authUser);

            return response()->json($this->dashboardService->getMeta($authUser), 200);
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('DashboardController meta Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Failed to load dashboard metadata.'], 500);
        }
    }

    /** Overview */
    public function overview(Request $request)
    {
        try {
            $authUser = Auth::user();
            $this->checkAccess($authUser);

            $validated = $request->validate([
                'school_year' => ['nullable', 'string', 'regex:/^\d{4}-\d{4}$/'],
                'term' => 'nullable|in:all,1st,2nd,3rd',
                'grade_level' => 'nullable|in:all,11,12',
                'strand_id' => ['nullable', 'string', function ($attribute, $value, $fail) {
                    if ($value !== 'all' && $value !== '' && ! Strand::where('id', $value)->exists()) {
                        $fail('The selected strand is invalid.');
                    }
                }],
                'start_date' => 'nullable|date',
                'end_date' => 'nullable|date|after_or_equal:start_date',
                'force_refresh' => 'nullable|boolean',
            ]);

            if (! empty($validated['start_date']) && ! empty($validated['end_date'])) {
                $spanDays = Carbon::parse($validated['start_date'])->diffInDays(Carbon::parse($validated['end_date']));
                if ($spanDays > 366) {
                    throw ValidationException::withMessages([
                        'end_date' => ['Date range cannot exceed 366 days.'],
                    ]);
                }
            }

            $forceRefresh = filter_var($request->input('force_refresh', false), FILTER_VALIDATE_BOOLEAN);

            $payload = $this->dashboardService->getOverview($authUser, $validated, $forceRefresh);

            return response()->json($payload, 200);
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (ValidationException $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('DashboardController overview Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Failed to load dashboard analytics.'], 500);
        }
    }
}
