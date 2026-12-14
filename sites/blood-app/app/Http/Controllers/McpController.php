<?php

namespace App\Http\Controllers;

use App\Services\AgentTools;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/**
 * A small, read-only MCP server (streamable HTTP, stateless, JSON responses) so AI agents
 * can look up donor counts, open requests, blood banks and the donation rules. No sign-in
 * and nothing private: see AgentTools.
 */
class McpController extends Controller
{
    public const VERSION = '1.0.0';

    public const PROTOCOLS = ['2025-11-25', '2025-06-18', '2025-03-26'];

    public const INSTRUCTIONS = 'Read-only tools of ExSabujian Blood, a free blood donor service in Bangladesh. Use find_donors to see how many available donors of a blood group a district has, list_open_requests for patients who need blood now, list_blood_banks for blood banks with phone numbers, and donor_eligibility for who can give. Donor names and numbers are never returned; to reach donors, give the person the request link from find_donors.';

    public function handle(Request $request): JsonResponse|Response
    {
        $msg = json_decode($request->getContent(), true);
        if (! is_array($msg)) {
            return $this->error(null, -32700, 'Parse error');
        }
        if (array_is_list($msg)) {
            return $this->error(null, -32600, 'Batches are not supported');
        }
        $id = $msg['id'] ?? null;
        $method = $msg['method'] ?? null;
        if (($msg['jsonrpc'] ?? null) !== '2.0' || ! is_string($method)) {
            return $this->error($id, -32600, 'Invalid request');
        }
        // Notifications (no id) and client responses need no answer.
        if (! array_key_exists('id', $msg)) {
            return $this->cors(response('', 202));
        }
        $params = is_array($msg['params'] ?? null) ? $msg['params'] : [];

        return match ($method) {
            'initialize' => $this->result($id, [
                'protocolVersion' => in_array($params['protocolVersion'] ?? null, self::PROTOCOLS, true) ? $params['protocolVersion'] : self::PROTOCOLS[1],
                'capabilities' => ['tools' => ['listChanged' => false]],
                'serverInfo' => ['name' => 'exsabujian-blood', 'title' => 'ExSabujian Blood', 'version' => self::VERSION, 'websiteUrl' => url('/')],
                'instructions' => self::INSTRUCTIONS,
            ]),
            'ping' => $this->result($id, new \stdClass),
            'tools/list' => $this->result($id, ['tools' => AgentTools::definitions()]),
            'tools/call' => $this->call($id, $params),
            default => $this->error($id, -32601, 'Method not found'),
        };
    }

    /** GET opens no event stream here (stateless server). */
    public function get(): Response
    {
        return $this->cors(response('', 405, ['Allow' => 'POST, OPTIONS']));
    }

    public function options(): Response
    {
        return $this->cors(response('', 204));
    }

    private function call(mixed $id, array $params): JsonResponse
    {
        $name = $params['name'] ?? null;
        $args = is_array($params['arguments'] ?? null) ? $params['arguments'] : [];
        $text = is_string($name) ? AgentTools::call($name, $args) : null;
        if ($text === null) {
            return $this->error($id, -32602, 'Unknown tool: '.(is_string($name) ? $name : ''));
        }

        return $this->result($id, ['content' => [['type' => 'text', 'text' => $text]], 'isError' => false]);
    }

    private function result(mixed $id, mixed $result): JsonResponse
    {
        return $this->cors(response()->json(['jsonrpc' => '2.0', 'id' => $id, 'result' => $result], 200, [], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    }

    private function error(mixed $id, int $code, string $message): JsonResponse
    {
        return $this->cors(response()->json(['jsonrpc' => '2.0', 'id' => $id, 'error' => ['code' => $code, 'message' => $message]], $code === -32700 || $code === -32600 ? 400 : 200));
    }

    /** Public, read-only data: any web page's agent may call it. */
    private function cors(JsonResponse|Response $r): JsonResponse|Response
    {
        $r->headers->set('Access-Control-Allow-Origin', '*');
        $r->headers->set('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
        $r->headers->set('Access-Control-Allow-Headers', 'Content-Type, Accept, Mcp-Protocol-Version, Mcp-Session-Id');
        $r->headers->set('Cache-Control', 'no-store');
        $r->headers->set('X-Content-Type-Options', 'nosniff');

        return $r;
    }
}
