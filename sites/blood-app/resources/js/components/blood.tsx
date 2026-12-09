import { GROUPS, groupLabel } from '@/lib/blood';
import { cn } from '@/lib/utils';
import type { BloodGroup, DivisionOption } from '@/types';
import { Select } from './ui';

/** Blood group as a blood-bag label tag. */
export function GroupBadge({
    group,
    size = 'md',
    muted = false,
}: {
    group: string;
    size?: 'sm' | 'md' | 'lg';
    muted?: boolean;
}) {
    // Drawn like the group label printed on a blood bag: thick band on top, big letters.
    const sizes = {
        sm: 'h-10 w-9 border-t-4 text-sm',
        md: 'h-13 w-12 border-t-[6px] text-xl',
        lg: 'h-18 w-16 border-t-8 text-3xl',
    };
    return (
        <span
            className={cn(
                'inline-flex shrink-0 items-center justify-center rounded-tag border-2 bg-white font-display leading-none font-bold tracking-tight tabular-nums',
                muted
                    ? 'border-line text-muted'
                    : 'border-blood-600 text-blood-700',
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
                                'flex h-13 cursor-pointer items-center justify-center rounded-tag border-2 border-t-[6px] border-line bg-white font-display text-xl font-bold text-forest-900 tabular-nums transition-colors',
                                'peer-checked:border-blood-600 peer-checked:bg-blood-600 peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-amber-brand hover:border-blood-500',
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
