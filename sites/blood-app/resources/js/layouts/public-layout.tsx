import { Link, usePage } from '@inertiajs/react';
import { Flash } from '@/components/flash';
import {
    DropIcon,
    DropPlusIcon,
    ListIcon,
    LogOutIcon,
    SearchIcon,
    ShieldIcon,
    UserIcon,
} from '@/components/icons';
import { buttonClass } from '@/components/ui';
import { cn } from '@/lib/utils';

const nav = [
    { href: '/donors', bn: 'রক্তদাতা খুঁজুন', en: 'Find donors' },
    { href: '/requests', bn: 'অনুরোধ', en: 'Requests' },
    { href: '/banks', bn: 'ব্লাড ব্যাংক', en: 'Blood banks' },
    { href: '/camps', bn: 'ক্যাম্প', en: 'Camps' },
];

function isActive(url: string, href: string) {
    const path = url.split('?')[0];
    return href === '/'
        ? path === '/'
        : path === href || path.startsWith(href + '/');
}

export function Logo({ className }: { className?: string }) {
    return (
        <Link
            href="/"
            className={cn('flex items-center gap-2.5', className)}
            aria-label="রক্তদান হোম / Home"
        >
            <span className="flex h-10 w-9 items-center justify-center rounded-tag border-t-[5px] border-blood-500 bg-white text-blood-600">
                <DropIcon
                    className="size-5"
                    fill="currentColor"
                    stroke="none"
                />
            </span>
            <span className="flex flex-col leading-none">
                <span className="font-display text-xl font-bold text-white">
                    রক্তদান
                </span>
                <small lang="en" className="mt-0.5 text-xs !text-forest-200">
                    ExSabujian Blood
                </small>
            </span>
        </Link>
    );
}

export default function PublicLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const { url, props } = usePage();
    const user = props.auth.user;

    return (
        <div className="flex min-h-dvh flex-col">
            <a
                href="#main"
                className="sr-only z-50 rounded-control bg-amber-brand px-4 py-2 font-semibold text-forest-900 focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
            >
                মূল অংশে যান · Skip to content
            </a>
            <Flash />
            {props.banner && (
                <div className="bg-amber-brand px-4 py-2 text-center text-sm font-medium text-forest-900">
                    {props.banner}
                </div>
            )}
            <header className="sticky top-0 z-40 border-b border-white/10 bg-forest-900">
                <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
                    <Logo />
                    <nav
                        aria-label="Main"
                        className="ml-6 hidden flex-1 items-stretch gap-1 self-stretch md:flex"
                    >
                        {nav.map((n) => (
                            <Link
                                key={n.href}
                                href={n.href}
                                prefetch
                                aria-current={
                                    isActive(url, n.href) ? 'page' : undefined
                                }
                                className="relative px-3 py-5 text-sm font-medium text-forest-100 transition-colors after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] after:rounded-t after:bg-amber-brand after:opacity-0 hover:text-white aria-[current=page]:text-white aria-[current=page]:after:opacity-100"
                            >
                                {n.bn}
                            </Link>
                        ))}
                    </nav>
                    <div className="ml-auto flex items-center gap-2">
                        <Link
                            href="/requests/new"
                            className={buttonClass(
                                'primary',
                                'sm',
                                'hidden md:inline-flex',
                            )}
                        >
                            <DropPlusIcon className="size-4" /> রক্ত চাই
                        </Link>
                        {user && user.role !== 'user' && (
                            <Link
                                href="/admin"
                                aria-label="Admin"
                                className="flex h-10 items-center gap-1.5 rounded-control px-2.5 text-sm font-semibold text-amber-brand ring-1 ring-amber-brand/50 hover:bg-amber-brand/15"
                            >
                                <ShieldIcon className="size-4" />
                                <span className="hidden sm:inline">অ্যাডমিন</span>
                            </Link>
                        )}
                        {user ? (
                            <>
                                <Link
                                    href="/me"
                                    className="flex items-center gap-2 rounded-full bg-white/10 py-1 pr-3 pl-1 text-sm font-medium text-white hover:bg-white/15"
                                >
                                    <span className="flex size-7 items-center justify-center rounded-full bg-amber-brand text-xs font-bold text-forest-900">
                                        {(user.name_bn || user.name).slice(
                                            0,
                                            1,
                                        )}
                                    </span>
                                    <span className="hidden max-w-32 truncate sm:inline">
                                        {user.name_bn || user.name}
                                    </span>
                                </Link>
                                <Link
                                    href="/logout"
                                    method="post"
                                    as="button"
                                    aria-label="Sign out"
                                    title="সাইন আউট · Sign out"
                                    className="flex size-10 items-center justify-center rounded-control text-forest-100 hover:bg-white/10 hover:text-white"
                                >
                                    <LogOutIcon className="size-4.5" />
                                </Link>
                            </>
                        ) : (
                            <Link
                                href="/login"
                                className="flex h-10 items-center rounded-control px-3 text-sm font-medium text-white ring-1 ring-white/25 hover:bg-white/10"
                            >
                                সাইন ইন{' '}
                                <small lang="en" className="!text-forest-200">
                                    Sign in
                                </small>
                            </Link>
                        )}
                    </div>
                </div>
            </header>

            <main id="main" tabIndex={-1} className="flex-1 outline-none">
                {children}
            </main>

            <footer className="no-print pb-tabbar mt-16 bg-forest-900 text-forest-100">
                <div className="mx-auto flex max-w-6xl flex-wrap items-start justify-between gap-6 px-4 py-8 text-sm">
                    <div>
                        <div className="font-display text-lg font-semibold text-white">
                            প্রাক্তন সবুজিয়ান পরিষদ
                        </div>
                        <small lang="en" className="block !text-forest-200">
                            Praktan Sabujian Parishad
                        </small>
                        <a
                            href="https://www.exsabujian.org"
                            className="mt-2 inline-block text-amber-brand hover:underline"
                        >
                            www.exsabujian.org
                        </a>
                    </div>
                    <nav
                        className="flex flex-wrap gap-x-5 gap-y-2 [&_a:hover]:text-white"
                        aria-label="Footer"
                    >
                        <Link href="/eligibility">কে রক্ত দিতে পারেন</Link>
                        <Link href="/join">রক্তদাতা হোন</Link>
                        <Link href="/camps">রক্তদান ক্যাম্প</Link>
                        <Link href="/leaderboard">শীর্ষ রক্তদাতা</Link>
                    </nav>
                    <div className="w-full border-t border-white/10 pt-4 text-xs text-forest-200">
                        Designed &amp; developed by 3s-Soft
                    </div>
                </div>
            </footer>

            <TabBar url={url} signedIn={!!user} />
        </div>
    );
}

function TabBar({ url, signedIn }: { url: string; signedIn: boolean }) {
    const tabs = [
        { href: '/donors', bn: 'খুঁজুন', icon: SearchIcon },
        { href: '/requests', bn: 'অনুরোধ', icon: ListIcon },
        {
            href: '/requests/new',
            bn: 'রক্ত চাই',
            icon: DropPlusIcon,
            primary: true,
        },
        { href: '/banks', bn: 'ব্যাংক', icon: DropIcon },
        {
            href: signedIn ? '/me' : '/login',
            bn: signedIn ? 'আমি' : 'সাইন ইন',
            icon: UserIcon,
        },
    ];
    return (
        <nav
            aria-label="Main (phone)"
            className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
        >
            <ul className="grid grid-cols-5">
                {tabs.map((t) => {
                    const active =
                        t.href === '/requests'
                            ? isActive(url, t.href) &&
                              !url.startsWith('/requests/new')
                            : isActive(url, t.href);
                    const Icon = t.icon;
                    return (
                        <li key={t.href}>
                            <Link
                                href={t.href}
                                aria-current={active ? 'page' : undefined}
                                className={cn(
                                    'relative flex h-16 flex-col items-center justify-center gap-0.5 text-xs font-medium',
                                    active
                                        ? 'text-forest-900 before:absolute before:inset-x-5 before:top-0 before:h-[3px] before:rounded-b before:bg-blood-600'
                                        : 'text-muted',
                                )}
                            >
                                {t.primary ? (
                                    <span className="-mt-6 flex size-13 items-center justify-center rounded-full bg-blood-600 text-white shadow-lift ring-4 ring-white">
                                        <Icon className="size-6" />
                                    </span>
                                ) : (
                                    <Icon className="size-6" />
                                )}
                                <span
                                    className={
                                        t.primary
                                            ? 'font-semibold text-blood-600'
                                            : undefined
                                    }
                                >
                                    {t.bn}
                                </span>
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}
