import { Link, usePage } from '@inertiajs/react';
import { Flash } from '@/components/flash';
import {
    BuildingIcon,
    ChartIcon,
    DropIcon,
    ListIcon,
    LogOutIcon,
    MessageIcon,
    SettingsIcon,
    ShieldIcon,
    TentIcon,
    UserIcon,
} from '@/components/icons';
import { cn } from '@/lib/utils';

const items = [
    {
        href: '/admin',
        bn: 'ড্যাশবোর্ড',
        en: 'Dashboard',
        icon: ChartIcon,
        exact: true,
    },
    { href: '/admin/requests', bn: 'অনুরোধ', en: 'Requests', icon: ListIcon },
    { href: '/admin/donors', bn: 'রক্তদাতা', en: 'Donors', icon: UserIcon },
    { href: '/admin/banks', bn: 'ব্লাড ব্যাংক', en: 'Banks', icon: BuildingIcon },
    { href: '/admin/camps', bn: 'ক্যাম্প', en: 'Camps', icon: TentIcon },
    {
        href: '/admin/broadcast',
        bn: 'এসএমএস',
        en: 'SMS',
        icon: MessageIcon,
        admin: true,
    },
    {
        href: '/admin/audit',
        bn: 'লগ',
        en: 'Audit log',
        icon: ShieldIcon,
        admin: true,
    },
    {
        href: '/admin/settings',
        bn: 'সেটিংস',
        en: 'Settings',
        icon: SettingsIcon,
        admin: true,
    },
];

export default function AdminLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const { url, props } = usePage();
    const user = props.auth.user;
    const path = url.split('?')[0];
    const visible = items.filter((i) => !i.admin || user?.role === 'admin');

    return (
        <div className="min-h-dvh bg-paper md:grid md:grid-cols-[15rem_1fr]">
            <Flash />
            <aside className="bg-forest-900 text-forest-100 md:sticky md:top-0 md:h-dvh">
                <div className="flex h-14 items-center gap-2 px-4 md:h-16">
                    <Link
                        href="/"
                        className="flex items-center gap-2 font-bold text-white"
                    >
                        <span className="flex size-8 items-center justify-center rounded-lg bg-blood-600">
                            <DropIcon
                                className="size-4"
                                fill="currentColor"
                                stroke="none"
                            />
                        </span>
                        রক্তদান{' '}
                        <small lang="en" className="!text-forest-200">
                            Admin
                        </small>
                    </Link>
                </div>
                <nav
                    aria-label="Admin"
                    className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col md:overflow-visible md:pb-0"
                >
                    {visible.map((i) => {
                        const active = i.exact
                            ? path === i.href
                            : path.startsWith(i.href);
                        const Icon = i.icon;
                        return (
                            <Link
                                key={i.href}
                                href={i.href}
                                aria-current={active ? 'page' : undefined}
                                className={cn(
                                    'flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition hover:bg-white/10 hover:text-white',
                                    active && 'bg-white/10 text-white',
                                )}
                            >
                                <Icon className="size-4.5" />
                                {i.bn}
                                <small
                                    lang="en"
                                    className="hidden !text-forest-200 lg:inline"
                                >
                                    {i.en}
                                </small>
                            </Link>
                        );
                    })}
                    <Link
                        href="/logout"
                        method="post"
                        as="button"
                        className="flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition hover:bg-white/10 hover:text-white md:mt-4"
                    >
                        <LogOutIcon className="size-4.5" />
                        সাইন আউট
                        <small
                            lang="en"
                            className="hidden !text-forest-200 lg:inline"
                        >
                            Sign out
                        </small>
                    </Link>
                </nav>
            </aside>
            <main className="min-w-0 px-4 py-6 md:px-8">{children}</main>
        </div>
    );
}
