import type { Auth } from '@/types/auth';

declare module '@inertiajs/core' {
    export interface InertiaConfig {
        sharedPageProps: {
            name: string;
            auth: Auth;
            flash: {
                success: string | null;
                error: string | null;
                preview?: {
                    count: number;
                    parts: number;
                    text: string;
                    cost: number;
                    remaining: number;
                } | null;
            };
            banner: string | null;
            [key: string]: unknown;
        };
    }
}
