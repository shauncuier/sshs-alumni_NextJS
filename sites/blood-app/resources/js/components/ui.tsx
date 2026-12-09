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
    primary: 'bg-blood-600 text-white hover:bg-blood-700',
    secondary: 'bg-forest-900 text-white hover:bg-forest-800',
    amber: 'bg-amber-brand text-forest-900 hover:brightness-95',
    outline:
        'border border-line bg-white text-forest-900 hover:border-forest-600',
    ghost: 'text-forest-700 hover:bg-forest-50',
    'danger-outline':
        'border border-blood-100 bg-white text-blood-600 hover:border-blood-600',
};
const sizes: Record<Size, string> = {
    sm: 'h-10 px-3.5 text-sm gap-1.5',
    md: 'h-11 px-4 text-[0.95rem] gap-2',
    lg: 'h-13 px-6 text-base gap-2',
};

export function buttonClass(
    variant: Variant = 'primary',
    size: Size = 'md',
    className?: string,
) {
    return cn(
        'inline-flex items-center justify-center rounded-control font-semibold whitespace-nowrap transition-[background-color,border-color,transform] duration-150 select-none active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50',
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
            className={cn(
                'rounded-card border border-line bg-white',
                className,
            )}
            {...props}
        />
    );
}

export function PageHeader({
    title,
    en,
    children,
    className,
}: {
    title: React.ReactNode;
    en?: React.ReactNode;
    children?: React.ReactNode;
    className?: string;
}) {
    return (
        <div
            className={cn(
                'mb-6 flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4',
                className,
            )}
        >
            <div>
                <h1 className="text-[1.75rem] leading-tight font-bold text-forest-900 md:text-4xl">
                    {title}
                </h1>
                {en && (
                    <p lang="en" className="mt-0.5 text-sm text-muted">
                        {en}
                    </p>
                )}
            </div>
            {children}
        </div>
    );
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
    'w-full rounded-control border border-line bg-white px-3.5 text-base text-ink placeholder:text-muted/70 transition-colors focus:border-forest-600 focus:ring-3 focus:ring-forest-100 focus:outline-none aria-invalid:border-blood-500';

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
        info: 'border-forest-600 bg-forest-50 text-forest-800',
        success: 'border-forest-600 bg-forest-50 text-forest-800',
        warning: 'border-amber-brand bg-amber-soft text-ink',
        error: 'border-blood-600 bg-blood-50 text-blood-700',
    };
    return (
        <div
            role={tone === 'error' ? 'alert' : 'status'}
            className={cn(
                'rounded-control border-l-4 px-4 py-3 text-sm',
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
        <div className="flex flex-col items-center gap-3 rounded-card border border-line bg-white px-6 py-12 text-center">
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
        <Card className="px-4 py-3.5">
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
