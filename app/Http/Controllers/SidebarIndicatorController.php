<?php

namespace App\Http\Controllers;

use App\Services\Sidebar\SidebarIndicatorService;
use Exception;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class SidebarIndicatorController extends Controller
{
    public function __construct(
        private readonly SidebarIndicatorService $indicatorService,
    ) {}

    /** Security */
    private function checkAccess($authUser): void
    {
        if (! $authUser || ! in_array(strtolower((string) $authUser->role), ['admin', 'head', 'staff'], true)) {
            abort(403, 'Unauthorized Access. You do not have permission to view sidebar indicators.');
        }
    }

    /** Get Role-Scoped Sidebar Indicators */
    public function index()
    {
        try {
            $authUser = Auth::user();
            $this->checkAccess($authUser);

            return response()->json([
                'indicators' => $this->indicatorService->forRole($authUser->role),
            ], 200);
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (Exception $e) {
            Log::error('SidebarIndicatorController index Error: '.$e->getMessage().' on line '.$e->getLine());

            return response()->json(['message' => 'Failed to load sidebar indicators.'], 500);
        }
    }
}
