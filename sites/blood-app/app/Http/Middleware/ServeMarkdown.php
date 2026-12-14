<?php

namespace App\Http\Middleware;

use App\Support\AgentMarkdown;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * An AI agent that asks for "text/markdown" gets the page as Markdown instead of the
 * HTML app shell, which costs it far fewer tokens. Browsers never send that type.
 */
class ServeMarkdown
{
    public function handle(Request $request, Closure $next): Response
    {
        $wantsMarkdown = $request->isMethod('GET')
            && ! $request->header('X-Inertia')
            && str_contains(strtolower((string) $request->header('Accept')), 'text/markdown');

        if ($wantsMarkdown && ($body = AgentMarkdown::forRoute($request->route()?->getName())) !== null) {
            return response($body, 200, [
                'Content-Type' => 'text/markdown; charset=utf-8',
                'Cache-Control' => 'public, max-age=300',
                'Vary' => 'Accept',
                'X-Robots-Tag' => 'noindex',
            ]);
        }

        $response = $next($request);
        if (AgentMarkdown::hasMarkdown($request->route()?->getName())) {
            $response->headers->set('Vary', trim($response->headers->get('Vary').', Accept', ', '));
        }

        return $response;
    }
}
