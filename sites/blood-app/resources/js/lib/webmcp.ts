import { router } from '@inertiajs/react';

/**
 * WebMCP (https://webmachinelearning.github.io/webmcp/): tools an AI agent in the
 * visitor's browser can call. The lookups are the same read-only tools as the site's MCP
 * server (/mcp), so both always agree; two more open pages in this tab. Browsers without
 * navigator.modelContext skip all of it, and no request is made.
 */

type ToolResult = { content: { type: 'text'; text: string }[] };
type Tool = {
    name: string;
    title?: string;
    description: string;
    inputSchema: Record<string, unknown>;
    annotations?: Record<string, boolean>;
    execute: (input: Record<string, unknown>) => Promise<ToolResult>;
};
type ModelContext = { registerTool: (tool: Tool) => unknown };
type ServerTool = Omit<Tool, 'execute'>;

const text = (t: string): ToolResult => ({
    content: [{ type: 'text', text: t }],
});

async function rpc(method: string, params: Record<string, unknown>) {
    const res = await fetch('/mcp', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json, text/event-stream',
        },
        body: JSON.stringify({
            jsonrpc: '2.0',
            id: Date.now(),
            method,
            params,
        }),
    });
    const data = (await res.json()) as {
        result?: unknown;
        error?: { message: string };
    };
    if (data.error) throw new Error(data.error.message);
    return data.result;
}

const PAGES = [
    '/',
    '/requests/new',
    '/donors',
    '/requests',
    '/banks',
    '/join',
    '/eligibility',
    '/camps',
    '/about',
    '/contact',
    '/terms',
];

const GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];

export async function registerWebMcpTools() {
    const mc = (navigator as Navigator & { modelContext?: ModelContext })
        .modelContext;
    if (!mc?.registerTool) return;

    let serverTools: ServerTool[] = [];
    try {
        serverTools = ((await rpc('tools/list', {})) as { tools: ServerTool[] })
            .tools;
    } catch {
        // The lookups need the server; the page tools below still work.
    }

    const tools: Tool[] = [
        ...serverTools.map((t) => ({
            ...t,
            execute: async (input: Record<string, unknown>) => {
                try {
                    const r = (await rpc('tools/call', {
                        name: t.name,
                        arguments: input,
                    })) as ToolResult;
                    return text(r.content.map((c) => c.text).join('\n'));
                } catch (e) {
                    return text(`Could not run ${t.name}: ${String(e)}`);
                }
            },
        })),
        {
            name: 'start_blood_request',
            title: 'Open the blood request form',
            description:
                'Open the form to request blood in this tab, with the blood group and district filled in. The person still checks the details and confirms with an SMS code; nothing is sent by this tool.',
            inputSchema: {
                type: 'object',
                properties: {
                    group: { type: 'string', enum: GROUPS },
                    district: {
                        type: 'string',
                        description:
                            'District slug, e.g. "chattogram", "dhaka".',
                    },
                },
            },
            execute: async (input) => {
                const q = new URLSearchParams();
                if (typeof input.group === 'string')
                    q.set('group', input.group);
                if (typeof input.district === 'string')
                    q.set('district', input.district.toLowerCase());
                const qs = q.toString();
                const url = `/requests/new${qs ? `?${qs}` : ''}`;
                router.visit(url);
                return text(`Opened ${location.origin}${url}`);
            },
        },
        {
            name: 'open_page',
            title: 'Open a page',
            description:
                "Open one of the site's public pages in this tab: home, request blood, find donors, open requests, blood banks, become a donor, eligibility, camps, about, contact, terms.",
            inputSchema: {
                type: 'object',
                properties: { path: { type: 'string', enum: PAGES } },
                required: ['path'],
            },
            execute: async (input) => {
                const path = typeof input.path === 'string' ? input.path : '';
                if (!PAGES.includes(path)) return text(`Unknown page: ${path}`);
                router.visit(path);
                return text(`Opened ${location.origin}${path}`);
            },
        },
    ];

    for (const tool of tools) {
        try {
            mc.registerTool(tool);
        } catch {
            // Already registered, or the browser rejected it.
        }
    }
}
