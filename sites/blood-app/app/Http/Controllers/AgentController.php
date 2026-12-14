<?php

namespace App\Http\Controllers;

use App\Services\AgentTools;
use App\Support\AgentMarkdown;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;

/** What AI agents discover first: /llms.txt and the MCP server card. */
class AgentController extends Controller
{
    public function llms(): Response
    {
        return response(AgentMarkdown::site(), 200, [
            'Content-Type' => 'text/markdown; charset=utf-8',
            'Cache-Control' => 'public, max-age=300',
        ]);
    }

    /** MCP Server Card (SEP-1649) at /.well-known/mcp/server-card.json. */
    public function serverCard(): JsonResponse
    {
        return $this->json([
            '$schema' => 'https://static.modelcontextprotocol.io/schemas/mcp-server-card/v1.json',
            'version' => '1.0',
            'protocolVersion' => McpController::PROTOCOLS[1],
            'serverInfo' => ['name' => 'exsabujian-blood', 'title' => 'ExSabujian Blood', 'version' => McpController::VERSION],
            'description' => 'Free blood donor service in Bangladesh, run by Praktan Sabujian Parishad. Read-only tools: available donor counts by blood group and district, open blood requests, blood banks and donation rules. No personal data.',
            'iconUrl' => url('/favicon.svg'),
            'documentationUrl' => url('/llms.txt'),
            'websiteUrl' => url('/'),
            'transport' => ['type' => 'streamable-http', 'endpoint' => '/mcp', 'url' => url('/mcp')],
            'capabilities' => ['tools' => ['listChanged' => false]],
            'authentication' => ['required' => false, 'schemes' => []],
            'instructions' => McpController::INSTRUCTIONS,
            'tools' => array_map(fn ($t) => ['name' => $t['name'], 'title' => $t['title'], 'description' => $t['description'], 'inputSchema' => $t['inputSchema']], AgentTools::definitions()),
        ]);
    }

    /** The shorter registry-style card some clients look for at /.well-known/mcp.json. */
    public function mcpJson(): JsonResponse
    {
        return $this->json([
            '$schema' => 'https://static.modelcontextprotocol.io/schemas/2025-10-17/server.schema.json',
            'name' => 'org.exsabujian.blood/blood',
            'title' => 'ExSabujian Blood',
            'description' => 'Read-only blood donor lookups for Bangladesh: donor counts, open requests, blood banks.',
            'version' => McpController::VERSION,
            'websiteUrl' => url('/'),
            'remotes' => [['type' => 'streamable-http', 'url' => url('/mcp')]],
        ]);
    }

    private function json(array $data): JsonResponse
    {
        return response()->json($data, 200, [
            'Cache-Control' => 'public, max-age=3600',
            'Access-Control-Allow-Origin' => '*',
            'X-Content-Type-Options' => 'nosniff',
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
    }
}
