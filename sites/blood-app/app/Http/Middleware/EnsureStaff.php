<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Admin area: moderators and admins; "admin" argument for admin-only pages. */
class EnsureStaff
{
    public function handle(Request $request, Closure $next, ?string $role = null): Response
    {
        $user = $request->user();
        if (! $user || ! $user->isStaff() || ($role === 'admin' && ! $user->isAdmin())) {
            abort(403);
        }

        return $next($request);
    }
}
