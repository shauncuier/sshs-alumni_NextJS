import { usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { CheckIcon, InfoIcon, XIcon } from './icons';

/** Success / error message from the last action, shown as a toast for a few seconds. */
export function Flash() {
    const { flash } = usePage().props;
    const [shown, setShown] = useState<{
        tone: 'success' | 'error';
        text: string;
    } | null>(null);

    useEffect(() => {
        const next = flash.error
            ? { tone: 'error' as const, text: flash.error }
            : flash.success
              ? { tone: 'success' as const, text: flash.success }
              : null;
        setShown(next);
        if (!next) return;
        const t = setTimeout(() => setShown(null), 6000);
        return () => clearTimeout(t);
    }, [flash]);

    if (!shown) return null;
    return (
        <div className="pointer-events-none fixed inset-x-0 top-3 z-50 flex justify-center px-4">
            <div
                role={shown.tone === 'error' ? 'alert' : 'status'}
                className={cn(
                    'fade-in pointer-events-auto flex max-w-lg items-start gap-3 rounded-2xl px-4 py-3 text-sm font-medium shadow-lg',
                    shown.tone === 'error'
                        ? 'bg-blood-600 text-white'
                        : 'bg-forest-900 text-white',
                )}
            >
                {shown.tone === 'error' ? (
                    <InfoIcon className="mt-0.5 size-5 shrink-0" />
                ) : (
                    <CheckIcon className="mt-0.5 size-5 shrink-0 text-amber-brand" />
                )}
                <span className="flex-1">{shown.text}</span>
                <button
                    type="button"
                    aria-label="Close"
                    onClick={() => setShown(null)}
                    className="opacity-70 hover:opacity-100"
                >
                    <XIcon className="size-4" />
                </button>
            </div>
        </div>
    );
}
