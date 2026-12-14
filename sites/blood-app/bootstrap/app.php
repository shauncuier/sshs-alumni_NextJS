<?php

use App\Http\Middleware\EnsureStaff;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\LogActivity;
use App\Http\Middleware\SecurityHeaders;
use App\Http\Middleware\ServeMarkdown;
use App\Support\AuthLog;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Request;
use Illuminate\Routing\Exceptions\InvalidSignatureException;
use Illuminate\Session\TokenMismatchException;
use Illuminate\Support\Facades\Route;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
        then: fn () => Route::group([], base_path('routes/agents.php')),
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->trustProxies(at: '*');
        $middleware->alias(['staff' => EnsureStaff::class]);
        $middleware->redirectGuestsTo(fn () => route('login'));
        $middleware->web(append: [
            ServeMarkdown::class,
            SecurityHeaders::class,
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
            LogActivity::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // Broken or expired signed links and stale forms: written to the auth log, so they can be traced.
        $exceptions->render(function (InvalidSignatureException $e, Request $request) {
            AuthLog::event('http.invalid_signature', ['query_keys' => implode(',', array_keys($request->query()))]);

            return null;
        });
        $exceptions->render(function (TokenMismatchException $e, Request $request) {
            AuthLog::event('http.419_session_expired', ['method' => $request->method(), 'has_session_cookie' => $request->hasCookie(config('session.cookie'))]);

            return null;
        });
        $exceptions->render(function (HttpExceptionInterface $e, Request $request) {
            if ($e->getStatusCode() === 403) {
                AuthLog::event('http.403', ['message' => mb_substr($e->getMessage(), 0, 120)]);
            }

            return null;
        });
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
    })->create();
