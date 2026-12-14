import { Link } from '@inertiajs/react';
import { cn } from '@/lib/utils';

type Variant =
    | 'primary'
    | 'secondary'
    | 'outline'
    | 'ghost'
    | 'amber'
    | 'danger-outline';
type Size = 'sm' | 'md' | 'lg';

const variants: Record<Variant, string> = {
    primary:
        'bg-linear-to-br from-blood-500 to-blood-700 text-white shadow-glow hover:-translate-y-0.5 hover:brightness-110',
    secondary:
        'bg-linear-to-br from-forest-600 to-forest-900 text-white shadow-[0_10px_24px_-10px_rgb(6_40_30/0.6)] hover:-translate-y-0.5 hover:brightness-125',
    amber: 'bg-linear-to-br from-[#e6c55a] to-amber-brand text-forest-900 shadow-[0_10px_24px_-10px_rgb(214_173_54/0.8)] hover:-translate-y-0.5 hover:brightness-105',
    outline:
        'border border-line bg-white text-forest-900 shadow-card hover:-translate-y-0.5 hover:border-forest-200 hover:shadow-lift',
    ghost: 'text-forest-700 hover:bg-forest-100/60',
    'danger-outline':
        'border border-blood-100 bg-white text-blood-600 hover:bg-blood-50',
};
const sizes: Record<Size, string> = {
    sm: 'h-10 px-4 text-sm gap-1.5',
    md: 'h-11 px-5 text-[0.95rem] gap-2',
    lg: 'h-14 px-7 text-base gap-2',
};

export function buttonClass(
    variant: Variant = 'primary',
    size: Size = 'md',
    className?: string,
) {
    return cn(
        'inline-flex items-center justify-center rounded-full font-semibold tracking-[0.01em] whitespace-nowrap transition-[background-color,border-color,box-shadow,translate,scale,filter] duration-200 ease-out select-none active:translate-y-0 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0',
        variants[variant],
        sizes[size],
        className,
    );
}

export function Button({
    variant,
    size,
    className,
    ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: Variant;
    size?: Size;
}) {
    return (
        <button className={buttonClass(variant, size, className)} {...props} />
    );
}

export function ButtonLink({
    variant,
    size,
    className,
    ...props
}: Omit<React.ComponentProps<typeof Link>, 'size'> & {
    variant?: Variant;
    size?: Size;
}) {
    return (
        <Link className={buttonClass(variant, size, className)} {...props} />
    );
}

export function Card({
    className,
    ...props
}: React.HTMLAttributes<HTMLDivElement>) {
    return (
        <div
            className={cn('rounded-card bg-white shadow-card', className)}
            {...props}
        />
    );
}

/**
 * Full-width red band under the site header, same look as the home hero.
 * Breaks out of the page container; `width` must match that container.
 */
export function HeroBand({
    width = 'max-w-4xl',
    className,
    children,
}: {
    width?: string;
    className?: string;
    children: React.ReactNode;
}) {
    return (
        <div className="mx-[calc(50%-50vw)] -mt-6 mb-6 rounded-b-[2rem] bg-linear-to-br from-blood-600 via-blood-700 to-[#5a0c16] text-white md:-mt-10 md:mb-8 md:rounded-b-[3rem]">
            <div
                className={cn(
                    'mx-auto px-4 pt-6 pb-8 md:pt-10 md:pb-12',
                    width,
                    className,
                )}
            >
                {children}
            </div>
        </div>
    );
}

export function PageHeader({
    title,
    en,
    children,
    className,
    width,
    plain = false,
}: {
    title: React.ReactNode;
    en?: React.ReactNode;
    children?: React.ReactNode;
    className?: string;
    /** Max width of the page container, so the band's text lines up with the page. */
    width?: string;
    /** Admin pages: no band, just the title. */
    plain?: boolean;
}) {
    const inner = (
        <div
            className={cn(
                'flex flex-wrap items-end justify-between gap-3',
                plain && 'mb-6',
                className,
            )}
        >
            <div>
                <h1
                    className={cn(
                        'text-[1.875rem] leading-tight font-bold md:text-[2.5rem]',
                        plain ? 'text-forest-900' : 'text-white',
                    )}
                >
                    {title}
                </h1>
                {en && (
                    <p
                        lang="en"
                        className={cn(
                            'mt-1 text-sm',
                            plain ? 'text-muted' : 'text-white/75 md:text-base',
                        )}
                    >
                        {en}
                    </p>
                )}
            </div>
            {children}
        </div>
    );
    return plain ? inner : <HeroBand width={width}>{inner}</HeroBand>;
}

export function Field({
    label,
    en,
    error,
    hint,
    htmlFor,
    children,
    className,
}: {
    label: React.ReactNode;
    en?: React.ReactNode;
    error?: string;
    hint?: React.ReactNode;
    htmlFor?: string;
    children: React.ReactNode;
    className?: string;
}) {
    return (
        <div className={cn('flex flex-col gap-1.5', className)}>
            <label htmlFor={htmlFor} className="text-sm font-semibold text-ink">
                {label}
                {en && (
                    <small lang="en" className="ml-1.5 text-xs font-normal">
                        {en}
                    </small>
                )}
            </label>
            {children}
            {hint && !error && <p className="text-xs text-muted">{hint}</p>}
            {error && (
                <p role="alert" className="text-sm font-medium text-blood-600">
                    {error}
                </p>
            )}
        </div>
    );
}

const control =
    'w-full rounded-control border border-line bg-white px-4 text-base text-ink placeholder:text-muted/70 transition-[border-color,box-shadow] focus:border-forest-600 focus:ring-4 focus:ring-forest-100 focus:outline-none aria-invalid:border-blood-500';

export function Input({ className, ...props }: React.ComponentProps<'input'>) {
    return <input className={cn(control, 'h-12', className)} {...props} />;
}

export function Select({
    className,
    ...props
}: React.ComponentProps<'select'>) {
    return (
        <select className={cn(control, 'h-12 pr-8', className)} {...props} />
    );
}

export function Textarea({
    className,
    ...props
}: React.ComponentProps<'textarea'>) {
    return (
        <textarea
            className={cn(control, 'min-h-24 py-3', className)}
            {...props}
        />
    );
}

export function Alert({
    tone = 'info',
    children,
    className,
}: {
    tone?: 'info' | 'success' | 'warning' | 'error';
    children: React.ReactNode;
    className?: string;
}) {
    const tones = {
        info: 'bg-forest-50 text-forest-800',
        success: 'bg-forest-50 text-forest-800',
        warning: 'bg-amber-soft text-ink',
        error: 'bg-blood-50 text-blood-700',
    };
    return (
        <div
            role={tone === 'error' ? 'alert' : 'status'}
            className={cn(
                'rounded-control px-4 py-3 text-sm',
                tones[tone],
                className,
            )}
        >
            {children}
        </div>
    );
}

export function EmptyState({
    icon,
    title,
    children,
}: {
    icon?: React.ReactNode;
    title: React.ReactNode;
    children?: React.ReactNode;
}) {
    return (
        <div className="flex flex-col items-center gap-3 rounded-card bg-white px-6 py-12 text-center shadow-card">
            {icon && (
                <div className="flex size-14 items-center justify-center rounded-full bg-forest-50 text-forest-600 [&_svg]:size-7">
                    {icon}
                </div>
            )}
            <div className="font-display text-lg font-semibold text-forest-900">
                {title}
            </div>
            {children && (
                <div className="max-w-md text-sm text-muted">{children}</div>
            )}
        </div>
    );
}

export function StatTile({
    label,
    en,
    value,
    tone = 'forest',
}: {
    label: React.ReactNode;
    en?: React.ReactNode;
    value: React.ReactNode;
    tone?: 'forest' | 'blood' | 'amber';
}) {
    const tones = {
        forest: 'text-forest-900',
        blood: 'text-blood-600',
        amber: 'text-amber-ink',
    };
    return (
        <Card className="px-5 py-4">
            <div
                className={cn(
                    'num text-3xl leading-none font-bold md:text-4xl',
                    tones[tone],
                )}
            >
                {value}
            </div>
            <div className="mt-2 text-sm font-medium text-ink">{label}</div>
            {en && (
                <small lang="en" className="text-xs">
                    {en}
                </small>
            )}
        </Card>
    );
}

export function Pill({
    className,
    ...props
}: React.HTMLAttributes<HTMLSpanElement>) {
    return (
        <span
            className={cn(
                'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold',
                className,
            )}
            {...props}
        />
    );
}
