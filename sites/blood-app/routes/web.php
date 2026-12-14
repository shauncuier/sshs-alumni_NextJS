<?php

use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\CampController;
use App\Http\Controllers\DirectoryController;
use App\Http\Controllers\DonorController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\InfoController;
use App\Http\Controllers\JoinController;
use App\Http\Controllers\MeController;
use App\Http\Controllers\RequestController;
use App\Http\Controllers\SitemapController;
use Illuminate\Support\Facades\Route;

Route::get('/', HomeController::class)->name('home');
Route::get('/sitemap.xml', SitemapController::class)->name('sitemap');
Route::get('/donors', [DonorController::class, 'index'])->name('donors');
Route::get('/banks', [DirectoryController::class, 'banks'])->name('banks');
Route::get('/leaderboard', [DirectoryController::class, 'leaderboard'])->name('leaderboard');
Route::inertia('/eligibility', 'eligibility')->name('eligibility');
Route::get('/about', [InfoController::class, 'about'])->name('about');
Route::get('/contact', [InfoController::class, 'contact'])->name('contact');
Route::get('/terms', [InfoController::class, 'terms'])->name('terms');
Route::redirect('/privacy', '/terms');

Route::get('/camps', [CampController::class, 'index'])->name('camps');
Route::get('/camps/{camp}', [CampController::class, 'show'])->name('camps.show');

// Requests
Route::get('/requests', [RequestController::class, 'index'])->name('requests');
Route::get('/requests/new', [RequestController::class, 'create'])->name('requests.create');
Route::post('/requests', [RequestController::class, 'store'])->middleware('throttle:20,1')->name('requests.store');
Route::post('/requests/confirm', [RequestController::class, 'confirm'])->middleware('throttle:10,1')->name('requests.confirm');
Route::post('/requests/cancel-pending', [RequestController::class, 'cancelPending'])->name('requests.cancel-pending');
Route::get('/track', [RequestController::class, 'track'])->name('requests.track');
Route::post('/track', [RequestController::class, 'trackSend'])->middleware('throttle:10,1')->name('requests.track.send');
Route::post('/track/verify', [RequestController::class, 'trackVerify'])->middleware('throttle:15,1')->name('requests.track.verify');
Route::post('/track/cancel', [RequestController::class, 'trackCancel'])->name('requests.track.cancel');
Route::get('/r/{bloodRequest}/{token?}', [RequestController::class, 'show'])->name('requests.show');
Route::post('/r/{bloodRequest}/report', [RequestController::class, 'report'])->middleware('throttle:5,1')->name('requests.report');
Route::post('/r/{bloodRequest}/respond', [RequestController::class, 'respond'])->middleware('throttle:30,1')->name('requests.respond');

// Sign in: SMS code or email link. Old app's manage links still work.
Route::middleware('guest')->group(function () {
    Route::get('/login', [LoginController::class, 'show'])->name('login');
});
Route::post('/login/code', [LoginController::class, 'sendCode'])->middleware('throttle:10,1')->name('login.code');
Route::post('/login/verify', [LoginController::class, 'verifyCode'])->middleware('throttle:15,1')->name('login.verify');
Route::post('/login/email', [LoginController::class, 'sendLink'])->middleware('throttle:10,1')->name('login.email');
Route::get('/login/link/{token}', [LoginController::class, 'consumeLink'])->name('login.link');
Route::get('/manage.php', [LoginController::class, 'legacy'])->name('legacy.manage');
Route::post('/logout', [LoginController::class, 'logout'])->name('logout');

Route::get('/join', [JoinController::class, 'show'])->name('join');
Route::post('/join', [JoinController::class, 'store'])->name('join.store');
Route::get('/join/email/{token}', [JoinController::class, 'fromEmail'])->name('join.email');
Route::get('/join/email', [JoinController::class, 'oldEmailLink']);

Route::middleware('auth')->group(function () {
    Route::get('/me', [MeController::class, 'show'])->name('me');
    Route::post('/me/status', [MeController::class, 'updateStatus'])->name('me.status');
    Route::put('/me/profile', [MeController::class, 'updateProfile'])->name('me.profile');
    Route::post('/me/donations', [MeController::class, 'addDonation'])->name('me.donations.store');
    Route::delete('/me/donations/{donation}', [MeController::class, 'deleteDonation'])->name('me.donations.destroy');
    Route::get('/me/donations/{donation}/certificate', [MeController::class, 'certificate'])->name('me.certificate');

    Route::post('/r/{bloodRequest}/received', [RequestController::class, 'received'])->name('requests.received');
    Route::post('/r/{bloodRequest}/close', [RequestController::class, 'close'])->name('requests.close');
    Route::post('/r/{bloodRequest}/donors/{user}/donated', [RequestController::class, 'confirmDonor'])->name('requests.confirm-donor');

    Route::post('/camps/{camp}/register', [CampController::class, 'register'])->name('camps.register');
    Route::post('/camps/{camp}/cancel', [CampController::class, 'cancel'])->name('camps.cancel');
});

// Old app paths.
Route::redirect('/index.php', '/');
Route::redirect('/donate.php', '/join');
Route::redirect('/link.php', '/login?mode=email');
Route::get('/request.php', fn () => redirect()->route('requests.create', request()->only('group', 'district')));
Route::get('/donors.php', fn () => redirect()->route('donors', request()->only('group', 'district', 'q')));

require __DIR__.'/admin.php';
