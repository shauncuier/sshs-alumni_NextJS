import { createInertiaApp } from '@inertiajs/react';
import AdminLayout from '@/layouts/admin-layout';
import PublicLayout from '@/layouts/public-layout';
import { registerWebMcpTools } from '@/lib/webmcp';

const appName = import.meta.env.VITE_APP_NAME || 'ExSabujian Blood';
// The server's per-request CSP nonce, so Inertia's progress-bar <style> is allowed.
const nonce =
    document.querySelector<HTMLMetaElement>('meta[name="csp-nonce"]')
        ?.content ?? undefined;

void createInertiaApp({
    title: (title) => (title ? `${title} · ${appName}` : appName),
    layout: (name) => (name.startsWith('admin/') ? AdminLayout : PublicLayout),
    nonce,
    progress: {
        color: '#f5b301',
        showSpinner: false,
    },
});

void registerWebMcpTools();
