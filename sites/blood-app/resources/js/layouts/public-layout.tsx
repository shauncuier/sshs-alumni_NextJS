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
            <span className="flex size-9 items-center justify-center rounded-xl bg-blood-600 text-white shadow-sm">
                <DropIcon
                    className="size-5"
                    fill="currentColor"
                    stroke="none"
                />
            </span>
            <span className="flex flex-col leading-none">
                <span className="text-[1.05rem] font-bold text-white">
                    রক্তদান
                </span>
                <small
                    lang="en"
                    className="mt-0.5 text-[0.68rem] tracking-wide !text-forest-200"
                >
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
            <Flash />
            {props.banner && (
                <div className="bg-amber-brand px-4 py-2 text-center text-sm font-medium text-forest-900">
                    {props.banner}
                </div>
            )}
            <header className="sticky top-0 z-40 bg-forest-900/95 backdrop-blur supports-[backdrop-filter]:bg-forest-900/85">
                <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
                    <Logo />
                    <nav
                        aria-label="Main"
                        className="ml-4 hidden flex-1 items-center gap-1 md:flex"
                    >
                        {nav.map((n) => (
                            <Link
                                key={n.href}
                                href={n.href}
                                prefetch
                                aria-current={
                                    isActive(url, n.href) ? 'page' : undefined
                                }
                                className="rounded-lg px-3 py-2 text-sm font-medium text-forest-100 transition hover:bg-white/10 hover:text-white aria-[current=page]:bg-white/10 aria-[current=page]:text-white"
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
                                className="flex items-center gap-1.5 rounded-lg bg-amber-brand/15 px-2.5 py-2 text-sm font-semibold text-amber-brand ring-1 ring-amber-brand/40 hover:bg-amber-brand/25"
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
                                    className="flex size-9 items-center justify-center rounded-lg text-forest-100 hover:bg-white/10 hover:text-white"
                                >
                                    <LogOutIcon className="size-4.5" />
                                </Link>
                            </>
                        ) : (
                            <Link
                                href="/login"
                                className="rounded-lg px-3 py-2 text-sm font-medium text-white hover:bg-white/10"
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

            <main className="pb-tabbar flex-1">{children}</main>

            <footer className="no-print hidden border-t border-line bg-white md:block">
                <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-sm text-muted">
                    <div>
                        <div className="font-semibold text-forest-900">
                            প্রাক্তন সবুজিয়ান পরিষদ
                        </div>
                        <small lang="en">Praktan Sabujian Parishad · </small>
                        <a
                            href="https://www.exsabujian.org"
                            className="hover:text-forest-700"
                        >
                            www.exsabujian.org
                        </a>
                    </div>
                    <nav className="flex flex-wrap gap-4" aria-label="Footer">
                        <Link
                            href="/eligibility"
                            className="hover:text-forest-700"
                        >
                            কে রক্ত দিতে পারেন
                        </Link>
                        <Link
                            href="/leaderboard"
                            className="hover:text-forest-700"
                        >
                            শীর্ষ রক্তদাতা
                        </Link>
                        <Link href="/join" className="hover:text-forest-700">
                            রক্তদাতা হোন
                        </Link>
                    </nav>
                    <div className="w-full text-xs">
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
            className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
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
                                    'flex h-16 flex-col items-center justify-center gap-0.5 text-[0.7rem] font-medium',
                                    active ? 'text-blood-600' : 'text-muted',
                                )}
                            >
                                {t.primary ? (
                                    <span className="-mt-5 flex size-12 items-center justify-center rounded-full bg-blood-600 text-white shadow-lg ring-4 ring-white">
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
