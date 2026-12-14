import { Link } from '@inertiajs/react';
import { cn } from '@/lib/utils';

/**
 * The official crest of প্রাক্তন সবুজিয়ান পরিষদ, used as is: never recoloured, cropped
 * or stretched (object-contain on a square). Sources in public/assets: the original
 * 800 px file plus 96/160/320 px copies resized with a white background.
 */
export function OrgLogo({
    size = 40,
    className,
}: {
    /** Shown size in CSS pixels. */
    size?: number;
    className?: string;
}) {
    return (
        <img
            src="/assets/exsabujian-logo-96.webp"
            srcSet="/assets/exsabujian-logo-96.webp 96w, /assets/exsabujian-logo-160.webp 160w, /assets/exsabujian-logo-320.webp 320w"
            sizes={`${size}px`}
            width={size}
            height={size}
            alt="প্রাক্তন সবুজিয়ান পরিষদের লোগো"
            decoding="async"
            className={cn('shrink-0 object-contain', className)}
        />
    );
}

/**
 * Logo + "ExSabujian Blood" + the association's name, linking home. `dark` for green
 * surfaces: the crest sits on a white tile so its own white background reads as clear space.
 */
export function BrandLockup({
    dark = false,
    compact = false,
    className,
}: {
    dark?: boolean;
    /** Smaller logo, no second line (admin bar on phones). */
    compact?: boolean;
    className?: string;
}) {
    const size = compact ? 32 : 44;
    return (
        <Link
            href="/"
            className={cn('flex min-w-0 items-center gap-2.5', className)}
            aria-label="ExSabujian Blood, হোম / Home"
        >
            <span
                className={cn(
                    'shrink-0 rounded-xl bg-white',
                    dark ? 'p-1' : 'p-0.5 ring-1 ring-line',
                )}
            >
                <OrgLogo size={size} />
            </span>
            <span className="flex min-w-0 flex-col leading-tight">
                <span
                    lang="en"
                    className={cn(
                        'truncate font-display font-bold tracking-tight',
                        compact ? 'text-base' : 'text-lg md:text-xl',
                        dark ? 'text-white' : 'text-forest-800',
                    )}
                >
                    ExSabujian{' '}
                    <span
                        className={dark ? 'text-blood-300' : 'text-blood-600'}
                    >
                        Blood
                    </span>
                </span>
                {!compact && (
                    <span
                        className={cn(
                            'truncate text-xs',
                            dark ? 'text-gold-soft' : 'text-muted',
                        )}
                    >
                        প্রাক্তন সবুজিয়ান পরিষদ
                    </span>
                )}
            </span>
        </Link>
    );
}
