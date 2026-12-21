<?php

use App\Http\Controllers\Api\AdminController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CoachController;
use App\Http\Controllers\Api\MemberController;
use App\Http\Controllers\Api\ScannerController;
use Illuminate\Support\Facades\Route;

Route::get('/public/packages', [MemberController::class, 'packages']);
Route::middleware('throttle:10,1')->group(function () {
    Route::post('/auth/register', [AuthController::class, 'register']);
    Route::post('/auth/login', [AuthController::class, 'login']);
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::post('/auth/logout', [AuthController::class, 'logout']);

    Route::middleware('role:admin')->prefix('admin')->group(function () {
        Route::get('/dashboard', [AdminController::class, 'dashboard']);
        Route::get('/approvals', [AdminController::class, 'approvals']);
        Route::get('/approvals/{membershipRequest}/proof', [AdminController::class, 'paymentProof'])
            ->name('admin.approvals.proof');
        Route::post('/approvals/{membershipRequest}/approve', [AdminController::class, 'approve']);
        Route::post('/approvals/{membershipRequest}/reject', [AdminController::class, 'reject']);

        Route::get('/packages', [AdminController::class, 'packages']);
        Route::post('/packages', [AdminController::class, 'storePackage']);
        Route::patch('/packages/{membershipPackage}/archive', [AdminController::class, 'archivePackage']);
        Route::patch('/packages/{membershipPackage}/price', [AdminController::class, 'updatePilatesPrice']);

        Route::get('/coaches', [AdminController::class, 'coaches']);
        Route::post('/coaches', [AdminController::class, 'storeCoach']);
        Route::patch('/coaches/{coach}/active', [AdminController::class, 'setCoachActive']);

        Route::get('/members', [AdminController::class, 'members']);
        Route::post('/members', [AdminController::class, 'storeMember']);
        Route::patch('/members/{member}/active', [AdminController::class, 'setMemberActive']);
        Route::delete('/members/{member}', [AdminController::class, 'deleteMember']);

        Route::get('/finances', [AdminController::class, 'finances']);
        Route::get('/attendances', [AdminController::class, 'attendances']);
        Route::post('/scanner/check-in', [ScannerController::class, 'checkIn']);
        Route::post('/scanner/walk-ins', [ScannerController::class, 'walkIn']);
    });

    Route::middleware('role:coach')->prefix('coach')->group(function () {
        Route::get('/packages', [CoachController::class, 'packages']);
        Route::patch('/packages/{membershipPackage}/price', [CoachController::class, 'updatePilatesPrice']);
        Route::get('/dashboard', [CoachController::class, 'dashboard']);
        Route::get('/members', [CoachController::class, 'members']);
        Route::get('/schedules', [CoachController::class, 'scheduledSessions']);
        Route::post('/schedules', [CoachController::class, 'schedules']);
        Route::get('/reschedules', [CoachController::class, 'reschedules']);
        Route::post('/reschedules/{rescheduleRequest}/approve', [CoachController::class, 'approveReschedule']);
        Route::post('/reschedules/{rescheduleRequest}/reject', [CoachController::class, 'rejectReschedule']);
    });

    Route::middleware('role:member')->prefix('member')->group(function () {
        Route::get('/dashboard', [MemberController::class, 'dashboard']);
        Route::get('/packages', [MemberController::class, 'packages']);
        Route::get('/membership-requests', [MemberController::class, 'membershipRequests']);
        Route::post('/membership-requests', [MemberController::class, 'storeMembershipRequest']);
        Route::get('/schedules', [MemberController::class, 'schedules']);
        Route::post('/schedules/{schedule}/reschedules', [MemberController::class, 'requestReschedule']);
    });
});
