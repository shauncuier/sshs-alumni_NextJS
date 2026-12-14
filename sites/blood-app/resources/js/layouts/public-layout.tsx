import { Link, usePage } from '@inertiajs/react';
import { BrandLockup, OrgLogo } from '@/components/brand';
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
            <header className="sticky top-0 z-40 border-b border-line/70 bg-white/80 backdrop-blur-xl backdrop-saturate-150">
                <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
                    <BrandLockup className="mr-auto lg:mr-0" />
                    <nav
                        aria-label="Main"
                        className="mx-auto hidden items-center gap-1 rounded-full bg-paper p-1 lg:flex"
                    >
                        {nav.map((n) => (
                            <Link
                                key={n.href}
                                href={n.href}
                                prefetch
                                aria-current={
                                    isActive(url, n.href) ? 'page' : undefined
                                }
                                className="rounded-full px-4 py-1.5 text-sm font-medium whitespace-nowrap text-muted transition-[background-color,color,box-shadow] hover:text-forest-900 aria-[current=page]:bg-white aria-[current=page]:font-semibold aria-[current=page]:text-forest-900 aria-[current=page]:shadow-card"
                            >
                                {n.bn}
                            </Link>
                        ))}
                    </nav>
                    <div className="ml-auto flex shrink-0 items-center gap-2 lg:ml-0">
                        <Link
                            href="/requests/new"
                            className={buttonClass(
                                'primary',
                                'sm',
                                'hidden lg:inline-flex',
                            )}
                        >
                            <DropPlusIcon className="size-4" /> রক্ত চাই
                        </Link>
                        {user && user.role !== 'user' && (
                            <Link
                                href="/admin"
                                aria-label="Admin"
                                className="flex h-10 items-center gap-1.5 rounded-full bg-amber-soft px-3 text-sm font-semibold text-amber-ink transition-colors hover:bg-amber-brand/30"
                            >
                                <ShieldIcon className="size-4" />
                                <span className="hidden sm:inline">অ্যাডমিন</span>
                            </Link>
                        )}
                        {user ? (
                            <>
                                <Link
                                    href="/me"
                                    className="flex h-10 items-center gap-2 rounded-full bg-paper py-1 pr-1 pl-1 text-sm font-medium text-forest-900 transition-colors hover:bg-forest-50 sm:pr-3.5"
                                >
                                    <span className="flex size-8 items-center justify-center rounded-full bg-linear-to-br from-forest-600 to-forest-900 text-xs font-bold text-white">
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
                                    className="flex size-10 items-center justify-center rounded-full text-muted transition-colors hover:bg-blood-50 hover:text-blood-600"
                                >
                                    <LogOutIcon className="size-4.5" />
                                </Link>
                            </>
                        ) : (
                            <Link
                                href="/login"
                                className={buttonClass('secondary', 'sm')}
                            >
                                সাইন ইন
                            </Link>
                        )}
                    </div>
                </div>
            </header>

            <main
                id="main"
                tabIndex={-1}
                className="flex-1 overflow-x-clip outline-none"
            >
                {children}
            </main>

            <footer className="no-print pb-tabbar mt-16 rounded-t-[2rem] bg-forest-900 text-forest-100">
                <div className="mx-auto flex max-w-6xl flex-wrap items-start justify-between gap-6 px-4 py-8 text-sm">
                    <div className="flex max-w-sm gap-4">
                        <a
                            href="/"
                            aria-label="ExSabujian Blood, হোম / Home"
                            className="shrink-0 self-start rounded-2xl bg-white p-1.5"
                        >
                            <OrgLogo size={64} />
                        </a>
                        <div>
                            <div className="font-display text-lg font-semibold text-white">
                                প্রাক্তন সবুজিয়ান পরিষদ
                            </div>
                            <p className="mt-1 text-forest-100">
                                ExSabujian Blood: প্রাক্তন সবুজিয়ান পরিষদের (প্রতিষ্ঠা
                                ২০১৫) বিনামূল্যের স্বেচ্ছা রক্তদাতা সেবা।
                            </p>
                            <small
                                lang="en"
                                className="mt-1 block !text-forest-200"
                            >
                                The free voluntary blood donor service of
                                Praktan Sabujian Parishad.
                            </small>
                            <a
                                href="https://www.exsabujian.org"
                                className="mt-2 inline-block text-amber-brand hover:underline"
                            >
                                www.exsabujian.org
                            </a>
                        </div>
                    </div>
                    <nav
                        className="flex flex-wrap gap-x-5 gap-y-2 [&_a:hover]:text-white"
                        aria-label="Footer"
                    >
                        <Link href="/eligibility">কে রক্ত দিতে পারেন</Link>
                        <Link href="/join">রক্তদাতা হোন</Link>
                        <Link href="/track">অনুরোধ খুঁজুন</Link>
                        <Link href="/camps">রক্তদান ক্যাম্প</Link>
                        <Link href="/leaderboard">শীর্ষ রক্তদাতা</Link>
                        <Link href="/about">আমাদের কথা</Link>
                        <Link href="/contact">যোগাযোগ</Link>
                        <Link href="/terms">শর্তাবলি ও গোপনীয়তা</Link>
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
            className="no-print fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 rounded-full bg-white/90 shadow-lift ring-1 ring-black/5 backdrop-blur-md lg:hidden"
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
                                        ? 'font-semibold text-blood-600'
                                        : 'text-muted',
                                )}
                            >
                                {t.primary ? (
                                    <span className="-mt-7 flex size-14 items-center justify-center rounded-full bg-linear-to-br from-blood-500 to-blood-700 text-white shadow-glow ring-4 ring-paper">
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
