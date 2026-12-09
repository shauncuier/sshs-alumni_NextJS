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
        <div className="flex gap-1 overflow-x-auto rounded-control border border-line bg-white p-1">
            {options.map(([k, l]) => (
                <button
                    key={k}
                    type="button"
                    onClick={() => onChange(k)}
                    aria-pressed={value === k}
                    className={cn(
                        'h-9 shrink-0 rounded-[0.4rem] px-3 text-sm font-semibold transition-colors',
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
        <div className="overflow-x-auto rounded-card border border-line bg-white">
            <table className="w-full min-w-[44rem] text-sm">
                <thead className="border-b border-line bg-paper text-left text-xs text-muted">
                    <tr>
                        {head.map((h, i) => (
                            <th key={i} className="px-3 py-2.5 font-semibold">
                                {h}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y divide-line [&>tr:hover]:bg-forest-50/50">
                    {children}
                </tbody>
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
                'h-8 rounded-[0.4rem] border border-line bg-white px-2.5 text-xs font-semibold transition-colors hover:border-forest-600 disabled:opacity-40',
                className,
            )}
            {...p}
        />
    );
}
