<?php

use App\Http\Controllers\AgentController;
use App\Http\Controllers\McpController;
use Illuminate\Support\Facades\Route;

/*
 * For AI agents. Loaded without the web middleware: no session, cookies or CSRF, since
 * nothing here is private and no one signs in.
 */
Route::middleware('throttle:60,1')->group(function () {
    Route::get('/llms.txt', [AgentController::class, 'llms'])->name('llms');
    Route::get('/.well-known/mcp/server-card.json', [AgentController::class, 'serverCard'])->name('mcp.card');
    Route::get('/.well-known/mcp.json', [AgentController::class, 'mcpJson'])->name('mcp.json');

    Route::post('/mcp', [McpController::class, 'handle'])->name('mcp');
    Route::get('/mcp', [McpController::class, 'get']);
    Route::options('/mcp', [McpController::class, 'options']);
});
