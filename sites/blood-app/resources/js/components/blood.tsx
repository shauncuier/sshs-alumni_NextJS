import { GROUPS, groupLabel } from '@/lib/blood';
import { cn } from '@/lib/utils';
import type { BloodGroup, DivisionOption } from '@/types';
import { Select } from './ui';

/** Blood group in a drop-shaped badge. */
export function GroupBadge({
    group,
    size = 'md',
    muted = false,
}: {
    group: string;
    size?: 'sm' | 'md' | 'lg';
    muted?: boolean;
}) {
    const sizes = {
        sm: 'size-9 text-xs',
        md: 'size-12 text-sm',
        lg: 'size-16 text-lg',
    };
    return (
        <span
            className={cn(
                'inline-flex shrink-0 items-center justify-center rounded-full rounded-tl-none font-bold tracking-tight tabular-nums',
                muted
                    ? 'bg-forest-50 text-forest-700'
                    : 'bg-blood-600 text-white',
                sizes[size],
            )}
            aria-label={`Blood group ${group}`}
        >
            {groupLabel(group)}
        </span>
    );
}

/** Eight tap targets instead of a dropdown. */
export function GroupChips({
    name,
    value,
    onChange,
    error,
    legend,
    en,
}: {
    name: string;
    value: string;
    onChange: (g: BloodGroup) => void;
    error?: string;
    legend: React.ReactNode;
    en?: React.ReactNode;
}) {
    return (
        <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-semibold text-ink">
                {legend}
                {en && (
                    <small lang="en" className="ml-1.5 text-xs font-normal">
                        {en}
                    </small>
                )}
            </legend>
            <div className="grid grid-cols-4 gap-2">
                {GROUPS.map((g) => (
                    <label key={g} className="relative">
                        <input
                            type="radio"
                            name={name}
                            value={g}
                            checked={value === g}
                            onChange={() => onChange(g)}
                            className="peer sr-only"
                            required
                        />
                        <span
                            className={cn(
                                'flex h-12 cursor-pointer items-center justify-center rounded-xl border-2 border-line bg-white text-lg font-bold text-forest-900 tabular-nums transition',
                                'peer-checked:border-blood-600 peer-checked:bg-blood-600 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-amber-brand hover:border-blood-100',
                            )}
                        >
                            {groupLabel(g)}
                        </span>
                    </label>
                ))}
            </div>
            {error && (
                <p role="alert" className="text-sm font-medium text-blood-600">
                    {error}
                </p>
            )}
        </fieldset>
    );
}

export function DistrictSelect({
    districts,
    value,
    onChange,
    id,
    allLabel,
    ...props
}: Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'onChange'> & {
    districts: DivisionOption[];
    value: string;
    onChange: (slug: string) => void;
    allLabel?: string;
}) {
    return (
        <Select
            id={id}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            {...props}
        >
            {allLabel !== undefined && <option value="">{allLabel}</option>}
            {districts.map((d) => (
                <optgroup key={d.division} label={d.division}>
                    {d.districts.map((x) => (
                        <option key={x.slug} value={x.slug}>
                            {x.bn} / {x.en}
                        </option>
                    ))}
                </optgroup>
            ))}
        </Select>
    );
}
