import { router } from '@inertiajs/react';
import { cn } from '@/lib/utils';

/** Pill-style filter tabs that set one query value. */
export function FilterTabs({
    value,
    options,
    onChange,
}: {
    value: string;
    options: [string, string][];
    onChange: (v: string) => void;
}) {
    return (
        <div className="flex gap-1 overflow-x-auto rounded-xl bg-white p-1 shadow-card">
            {options.map(([k, l]) => (
                <button
                    key={k}
                    type="button"
                    onClick={() => onChange(k)}
                    className={cn(
                        'h-9 shrink-0 rounded-lg px-3 text-sm font-semibold',
                        value === k
                            ? 'bg-forest-900 text-white'
                            : 'text-muted hover:bg-paper',
                    )}
                >
                    {l}
                </button>
            ))}
        </div>
    );
}

export function Table({
    head,
    children,
}: {
    head: React.ReactNode[];
    children: React.ReactNode;
}) {
    return (
        <div className="overflow-x-auto rounded-card border border-line bg-white shadow-card">
            <table className="w-full min-w-[44rem] text-sm">
                <thead className="bg-paper text-left text-xs text-muted">
                    <tr>
                        {head.map((h, i) => (
                            <th key={i} className="px-3 py-2.5 font-semibold">
                                {h}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y divide-line">{children}</tbody>
            </table>
        </div>
    );
}

export function act(url: string, data: Record<string, unknown>, ask?: string) {
    if (ask && !confirm(ask)) return;
    router.post(url, data as never, { preserveScroll: true });
}

export function SmallBtn({ className, ...p }: React.ComponentProps<'button'>) {
    return (
        <button
            type="button"
            className={cn(
                'rounded-lg border border-line px-2 py-1 text-xs font-semibold hover:bg-paper disabled:opacity-40',
                className,
            )}
            {...p}
        />
    );
}
