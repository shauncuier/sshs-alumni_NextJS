<?php

use App\Http\Controllers\Admin\BankAdminController;
use App\Http\Controllers\Admin\CampAdminController;
use App\Http\Controllers\Admin\DashboardController;
use App\Http\Controllers\Admin\DonorAdminController;
use App\Http\Controllers\Admin\RequestAdminController;
use App\Http\Controllers\Admin\SystemController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'staff'])->prefix('admin')->name('admin.')->group(function () {
    Route::get('/', DashboardController::class)->name('dashboard');
    Route::get('/requests', [RequestAdminController::class, 'index'])->name('requests');
    Route::post('/requests/{bloodRequest}', [RequestAdminController::class, 'update'])->name('requests.update');
    Route::get('/donors', [DonorAdminController::class, 'index'])->name('donors');
    Route::post('/donors/{user}', [DonorAdminController::class, 'update'])->name('donors.update');

    Route::get('/banks', [BankAdminController::class, 'index'])->name('banks');
    Route::post('/banks', [BankAdminController::class, 'store'])->name('banks.store');
    Route::put('/banks/{bank}', [BankAdminController::class, 'update'])->name('banks.update');
    Route::delete('/banks/{bank}', [BankAdminController::class, 'destroy'])->name('banks.destroy');

    Route::get('/camps', [CampAdminController::class, 'index'])->name('camps');
    Route::post('/camps', [CampAdminController::class, 'store'])->name('camps.store');
    Route::put('/camps/{camp}', [CampAdminController::class, 'update'])->name('camps.update');
    Route::delete('/camps/{camp}', [CampAdminController::class, 'destroy'])->name('camps.destroy');
    Route::post('/camps/{camp}/attendance', [CampAdminController::class, 'attendance'])->name('camps.attendance');
    Route::get('/camps/{camp}/export', [CampAdminController::class, 'export'])->name('camps.export');

    Route::middleware('staff:admin')->group(function () {
        Route::get('/broadcast', [SystemController::class, 'broadcast'])->name('broadcast');
        Route::post('/broadcast', [SystemController::class, 'sendBroadcast'])->middleware('throttle:20,1')->name('broadcast.send');
        Route::get('/audit', [SystemController::class, 'audit'])->name('audit');
        Route::get('/settings', [SystemController::class, 'settings'])->name('settings');
        Route::put('/settings', [SystemController::class, 'saveSettings'])->name('settings.save');
    });
});
