import { cn } from '@/lib/utils';

/** Bangla first, English smaller after it (inline) or under it (stack). */
export function Bi({
    bn,
    en,
    stack = false,
    className,
    enClassName,
}: {
    bn: React.ReactNode;
    en: React.ReactNode;
    stack?: boolean;
    className?: string;
    enClassName?: string;
}) {
    return (
        <span className={cn(stack && 'flex flex-col', className)}>
            <span>{bn}</span>
            {stack ? (
                <small
                    lang="en"
                    className={cn('text-[0.78em] leading-snug', enClassName)}
                >
                    {en}
                </small>
            ) : (
                <>
                    {' '}
                    <small
                        lang="en"
                        className={cn('text-[0.8em]', enClassName)}
                    >
                        {en}
                    </small>
                </>
            )}
        </span>
    );
}
