import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { Bi } from '@/components/bi';
import { DistrictSelect, GroupBadge, GroupChips } from '@/components/blood';
import { RequestCard, rowList } from '@/components/cards';
import {
    AwardIcon,
    CalendarIcon,
    CheckIcon,
    DropIcon,
    PauseIcon,
    PrinterIcon,
    TentIcon,
} from '@/components/icons';
import {
    Alert,
    Button,
    ButtonLink,
    Card,
    Field,
    Input,
    Pill,
    buttonClass,
    HeroBand,
} from '@/components/ui';
import { bnDigits, groupLabel } from '@/lib/blood';
import { cn } from '@/lib/utils';
import type { DivisionOption, RequestCard as Req } from '@/types';

type Profile = {
    group: string;
    district: string;
    district_name: string;
    area: string | null;
    available: boolean;
    opted_out: boolean;
    show_on_board: boolean;
    verified: boolean;
    ready: boolean;
    last_donated: string | null;
    next_date: string | null;
    days_left: number;
    gap_days: number;
};
type Props = {
    profile: Profile | null;
    donations: {
        id: number;
        date: string;
        place: string | null;
        source: string;
        can_delete: boolean;
    }[];
    badges: { count: number; bn: string; en: string; earned: boolean }[];
    myRequests: Req[];
    myResponses: (Req & { my_status: string })[];
    myCamps: {
        id: number;
        title: string;
        starts_at: string;
        venue: string;
        status: string;
        upcoming: boolean;
    }[];
    nearby: Req[];
    districts: DivisionOption[];
    isMember: boolean;
    mainProfileUrl: string;
};

export default function Me(props: Props) {
    const user = usePage().props.auth.user!;
    const { profile: p } = props;

    return (
        <div className="mx-auto max-w-4xl px-4 py-6 md:py-10">
            <Head title="আমার পাতা" />
            <HeroBand className="flex items-center gap-4">
                {p && <GroupBadge group={p.group} size="lg" muted={!p.ready} />}
                <div className="min-w-0 flex-1">
                    <h1 className="truncate text-2xl font-bold text-white md:text-3xl">
                        {user.name_bn || user.name}
                    </h1>
                    <p className="mt-0.5 text-sm text-white/80">
                        {user.batch && <>এসএসসি {bnDigits(user.batch)} · </>}
                        {p
                            ? `${p.district_name}${p.area ? `, ${p.area}` : ''}`
                            : 'রক্তদাতা তালিকায় নেই'}
                        {props.isMember && (
                            <Pill className="ml-2 bg-white/15 text-white">
                                সদস্য
                            </Pill>
                        )}
                    </p>
                </div>
            </HeroBand>

            {!p ? (
                <Card className="p-6 text-center">
                    <DropIcon className="mx-auto mb-3 size-10 text-blood-600" />
                    <div className="font-semibold text-forest-900">
                        আপনি এখনো রক্তদাতা তালিকায় নেই
                    </div>
                    <ButtonLink href="/join" className="mt-4">
                        রক্তদাতা হোন
                    </ButtonLink>
                </Card>
            ) : (
                <div className="grid gap-5 md:grid-cols-[1.2fr_1fr]">
                    <div className="flex flex-col gap-5">
                        <StatusCard p={p} />
                        {props.nearby.length > 0 && (
                            <section>
                                <h2 className="mb-2 font-bold text-forest-900">
                                    আপনার কাছে রক্ত দরকার{' '}
                                    <small lang="en" className="font-normal">
                                        Near you
                                    </small>
                                </h2>
                                <div className={rowList}>
                                    {props.nearby.map((r) => (
                                        <RequestCard key={r.code} r={r} />
                                    ))}
                                </div>
                            </section>
                        )}
                        <Donations donations={props.donations} />
                    </div>
                    <div className="flex flex-col gap-5">
                        <Badges
                            badges={props.badges}
                            total={props.donations.length}
                        />
                        <Activity {...props} />
                        <ProfileForm {...props} p={p} />
                    </div>
                </div>
            )}
        </div>
    );
}

function StatusCard({ p }: { p: Profile }) {
    const set = (data: Record<string, boolean>) =>
        router.post('/me/status', data, { preserveScroll: true });
    const pct = p.ready
        ? 100
        : Math.round(((p.gap_days - p.days_left) / p.gap_days) * 100);

    if (p.opted_out) {
        return (
            <Card className="p-5">
                <div className="font-semibold">আপনি তালিকা থেকে বের হয়েছেন</div>
                <p className="mt-1 text-sm text-muted">
                    কেউ আপনাকে খুঁজে পাবে না বা অনুরোধ পাঠাবে না।
                </p>
                <Button
                    className="mt-4"
                    onClick={() => set({ opted_out: false })}
                >
                    আবার যোগ দিন
                </Button>
            </Card>
        );
    }

    return (
        <Card className="overflow-hidden">
            <div
                className={cn(
                    'p-5',
                    p.ready && p.available
                        ? 'bg-forest-900 text-white'
                        : 'bg-amber-soft',
                )}
            >
                {!p.available ? (
                    <Bi
                        bn="বিরতিতে আছেন"
                        en="Paused — no requests"
                        stack
                        className="text-lg font-bold"
                    />
                ) : p.ready ? (
                    <Bi
                        bn="আপনি রক্ত দিতে প্রস্তুত"
                        en="Ready to donate"
                        stack
                        className="text-lg font-bold"
                        enClassName="text-forest-200"
                    />
                ) : (
                    <>
                        <Bi
                            bn={`আর ${bnDigits(p.days_left)} দিন পর আবার দিতে পারবেন`}
                            en={`Ready again on ${p.next_date}`}
                            stack
                            className="text-lg font-bold"
                        />
                        <div className="mt-3 h-2 overflow-hidden rounded-full bg-white">
                            <div
                                className="h-full rounded-full bg-forest-600"
                                style={{ width: `${pct}%` }}
                            />
                        </div>
                    </>
                )}
                {p.last_donated && (
                    <p className="mt-2 text-sm opacity-80">
                        শেষ রক্তদান: {p.last_donated}
                    </p>
                )}
                {!p.verified && (
                    <p className="mt-2 text-sm opacity-80">
                        অ্যাডমিন যাচাইয়ের অপেক্ষায় · Awaiting check
                    </p>
                )}
            </div>
            <div className="flex flex-col divide-y divide-line">
                <Toggle
                    label="অনুরোধ নিচ্ছি"
                    en="Taking requests"
                    checked={p.available}
                    onChange={(v) => set({ available: v })}
                    icon={<PauseIcon className="size-5" />}
                />
                <Toggle
                    label="শীর্ষ দাতা তালিকায় নাম"
                    en="Show on leaderboard"
                    checked={p.show_on_board}
                    onChange={(v) => set({ show_on_board: v })}
                    icon={<AwardIcon className="size-5" />}
                />
            </div>
        </Card>
    );
}

function Toggle({
    label,
    en,
    checked,
    onChange,
    icon,
}: {
    label: string;
    en: string;
    checked: boolean;
    onChange: (v: boolean) => void;
    icon: React.ReactNode;
}) {
    return (
        <label className="flex cursor-pointer items-center gap-3 px-5 py-3.5">
            <span className="text-forest-600">{icon}</span>
            <Bi
                bn={label}
                en={en}
                stack
                className="flex-1 text-sm font-medium"
            />
            <input
                type="checkbox"
                role="switch"
                checked={checked}
                onChange={(e) => onChange(e.target.checked)}
                className="peer sr-only"
            />
            <span className="relative h-7 w-12 rounded-full bg-line transition peer-checked:bg-forest-600 peer-focus-visible:ring-2 peer-focus-visible:ring-amber-brand after:absolute after:top-1 after:left-1 after:size-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5" />
        </label>
    );
}

function Donations({ donations }: { donations: Props['donations'] }) {
    const [open, setOpen] = useState(false);
    const form = useForm({
        donated_on: new Date().toISOString().slice(0, 10),
        place: '',
    });
    const label: Record<string, string> = {
        request: 'অনুরোধে',
        camp: 'ক্যাম্পে',
        reported: 'নিজে লেখা',
        legacy: 'পুরনো',
        admin: 'অ্যাডমিন',
    };

    return (
        <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
                <h2 className="font-bold text-forest-900">
                    রক্তদানের ইতিহাস{' '}
                    <small lang="en" className="font-normal">
                        History
                    </small>
                </h2>
                <Button
                    size="sm"
                    variant={open ? 'outline' : 'primary'}
                    onClick={() => setOpen(!open)}
                >
                    {open ? 'বন্ধ' : '+ রক্ত দিয়েছি'}
                </Button>
            </div>
            {open && (
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.post('/me/donations', {
                            preserveScroll: true,
                            onSuccess: () => setOpen(false),
                        });
                    }}
                    className="mb-4 grid gap-3 rounded-control bg-paper p-3 sm:grid-cols-[10rem_1fr_auto] sm:items-end"
                >
                    <Field
                        label="তারিখ"
                        htmlFor="donated_on"
                        error={form.errors.donated_on}
                    >
                        <Input
                            id="donated_on"
                            type="date"
                            max={new Date().toISOString().slice(0, 10)}
                            value={form.data.donated_on}
                            onChange={(e) =>
                                form.setData('donated_on', e.target.value)
                            }
                            required
                        />
                    </Field>
                    <Field
                        label="কোথায়"
                        htmlFor="place"
                        error={form.errors.place}
                    >
                        <Input
                            id="place"
                            value={form.data.place}
                            onChange={(e) =>
                                form.setData('place', e.target.value)
                            }
                            placeholder="হাসপাতাল (ঐচ্ছিক)"
                        />
                    </Field>
                    <Button type="submit" disabled={form.processing}>
                        সংরক্ষণ
                    </Button>
                </form>
            )}
            {donations.length === 0 ? (
                <p className="text-sm text-muted">এখনো কোনো রক্তদান লেখা নেই।</p>
            ) : (
                <ol className="relative flex flex-col gap-3 border-l-2 border-blood-100 pl-5">
                    {donations.map((d, i) => (
                        <li key={d.id} className="relative">
                            <span className="absolute top-1.5 -left-[1.6rem] size-3 rounded-full bg-blood-600 ring-4 ring-white" />
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                <span className="font-semibold tabular-nums">
                                    {d.date}
                                </span>
                                <Pill className="bg-paper text-muted">
                                    {label[d.source] ?? d.source}
                                </Pill>
                                <span className="text-xs text-muted">
                                    #{bnDigits(donations.length - i)}
                                </span>
                                <span className="ml-auto flex gap-1">
                                    <Link
                                        href={`/me/donations/${d.id}/certificate`}
                                        className="rounded-control p-1.5 text-forest-700 hover:bg-forest-50"
                                        aria-label="Certificate"
                                    >
                                        <PrinterIcon className="size-4" />
                                    </Link>
                                    {d.can_delete && (
                                        <button
                                            type="button"
                                            className="rounded-control px-2 text-xs text-muted hover:bg-blood-50 hover:text-blood-600"
                                            onClick={() =>
                                                confirm('মুছবেন?') &&
                                                router.delete(
                                                    `/me/donations/${d.id}`,
                                                    { preserveScroll: true },
                                                )
                                            }
                                        >
                                            মুছুন
                                        </button>
                                    )}
                                </span>
                            </div>
                            {d.place && (
                                <div className="text-sm text-muted">
                                    {d.place}
                                </div>
                            )}
                        </li>
                    ))}
                </ol>
            )}
        </Card>
    );
}

function Badges({ badges, total }: { badges: Props['badges']; total: number }) {
    const next = badges.find((b) => !b.earned);
    return (
        <Card className="p-5">
            <div className="flex items-baseline justify-between">
                <h2 className="font-bold text-forest-900">
                    ব্যাজ{' '}
                    <small lang="en" className="font-normal">
                        Badges
                    </small>
                </h2>
                <span className="text-sm text-muted">
                    {bnDigits(total)} বার রক্তদান
                </span>
            </div>
            <div className="mt-3 grid grid-cols-5 gap-2">
                {badges.map((b) => (
                    <div
                        key={b.count}
                        title={`${b.bn} · ${b.en}`}
                        className="flex flex-col items-center gap-1 text-center"
                    >
                        <span
                            className={cn(
                                'flex size-11 items-center justify-center rounded-full',
                                b.earned
                                    ? 'bg-amber-brand text-forest-900'
                                    : 'bg-paper text-line',
                            )}
                        >
                            <AwardIcon className="size-6" />
                        </span>
                        <span
                            className={cn(
                                'text-xs leading-tight',
                                b.earned
                                    ? 'font-semibold text-ink'
                                    : 'text-muted',
                            )}
                        >
                            {b.bn}
                        </span>
                    </div>
                ))}
            </div>
            {next && (
                <p className="mt-3 text-xs text-muted">
                    আর {bnDigits(next.count - total)} বার দিলে “{next.bn}” ব্যাজ।
                </p>
            )}
            <Link
                href="/leaderboard"
                className="mt-2 inline-block text-sm font-semibold text-forest-700 hover:underline"
            >
                শীর্ষ রক্তদাতা →
            </Link>
        </Card>
    );
}

function Activity({ myRequests, myResponses, myCamps }: Props) {
    if (!myRequests.length && !myResponses.length && !myCamps.length)
        return null;
    return (
        <Card className="flex flex-col gap-4 p-5">
            {myRequests.length > 0 && (
                <div>
                    <h3 className="mb-2 text-sm font-bold text-forest-900">
                        আমার অনুরোধ
                    </h3>
                    <ul className="flex flex-col gap-1.5">
                        {myRequests.map((r) => (
                            <MiniRow key={r.code} r={r} />
                        ))}
                    </ul>
                </div>
            )}
            {myResponses.length > 0 && (
                <div>
                    <h3 className="mb-2 text-sm font-bold text-forest-900">
                        যেখানে রাজি হয়েছি
                    </h3>
                    <ul className="flex flex-col gap-1.5">
                        {myResponses.map((r) => (
                            <MiniRow key={r.code} r={r} />
                        ))}
                    </ul>
                </div>
            )}
            {myCamps.length > 0 && (
                <div>
                    <h3 className="mb-2 text-sm font-bold text-forest-900">
                        আমার ক্যাম্প
                    </h3>
                    <ul className="flex flex-col gap-1.5">
                        {myCamps.map((c) => (
                            <li key={c.id}>
                                <Link
                                    href={`/camps/${c.id}`}
                                    className="flex items-center gap-2 rounded-control px-2 py-1.5 text-sm hover:bg-paper"
                                >
                                    <TentIcon className="size-4 text-forest-600" />
                                    <span className="flex-1 truncate">
                                        {c.title}
                                    </span>
                                    <span className="text-xs text-muted">
                                        {c.starts_at}
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </Card>
    );
}

function MiniRow({ r }: { r: Req }) {
    return (
        <li>
            <Link
                href={`/r/${r.code}`}
                className="flex items-center gap-2 rounded-control px-2 py-1.5 text-sm hover:bg-paper"
            >
                <span className="w-9 font-bold text-blood-600">
                    {groupLabel(r.group)}
                </span>
                <span className="flex-1 truncate">{r.hospital}</span>
                <span className="inline-flex items-center gap-1 text-xs text-muted">
                    {['open', 'matched'].includes(r.status) ? (
                        <CalendarIcon className="size-3.5" />
                    ) : (
                        <CheckIcon className="size-3.5" />
                    )}
                    {r.needed_by_label}
                </span>
            </Link>
        </li>
    );
}

function ProfileForm({
    p,
    districts,
    isMember,
    mainProfileUrl,
}: Props & { p: Profile }) {
    const user = usePage().props.auth.user!;
    const [open, setOpen] = useState(false);
    const form = useForm({
        ...(isMember
            ? {}
            : {
                  name: user.name,
                  name_bn: user.name_bn ?? '',
                  batch: user.batch ?? '',
                  blood_group: p.group,
                  district: p.district,
                  area: p.area ?? '',
              }),
        email: user.email ?? '',
    } as Record<string, string | number>);
    const e = form.errors as Record<string, string>;

    return (
        <Card className="p-5">
            <button
                type="button"
                onClick={() => setOpen(!open)}
                className="flex w-full items-center justify-between font-bold text-forest-900"
            >
                প্রোফাইল ও সেটিংস{' '}
                <span className="text-sm text-muted">{open ? '−' : '+'}</span>
            </button>
            {open && (
                <form
                    onSubmit={(ev) => {
                        ev.preventDefault();
                        form.put('/me/profile', { preserveScroll: true });
                    }}
                    className="mt-4 flex flex-col gap-4"
                >
                    {isMember ? (
                        <Alert>
                            নাম, গ্রুপ, ফোন ও এলাকা মূল সাইটের প্রোফাইল থেকে আসে।{' '}
                            <a
                                href={mainProfileUrl}
                                className="font-semibold underline"
                            >
                                সেখানে বদলান
                            </a>
                        </Alert>
                    ) : (
                        <>
                            <Field
                                label="নাম (ইংরেজি)"
                                htmlFor="name"
                                error={e.name}
                            >
                                <Input
                                    id="name"
                                    value={form.data.name}
                                    onChange={(ev) =>
                                        form.setData('name', ev.target.value)
                                    }
                                    required
                                />
                            </Field>
                            <Field
                                label="নাম (বাংলা)"
                                htmlFor="name_bn"
                                error={e.name_bn}
                            >
                                <Input
                                    id="name_bn"
                                    value={form.data.name_bn}
                                    onChange={(ev) =>
                                        form.setData('name_bn', ev.target.value)
                                    }
                                />
                            </Field>
                            <Field
                                label="এসএসসি ব্যাচ"
                                htmlFor="batch"
                                error={e.batch}
                            >
                                <Input
                                    id="batch"
                                    inputMode="numeric"
                                    value={form.data.batch}
                                    onChange={(ev) =>
                                        form.setData(
                                            'batch',
                                            ev.target.value
                                                .replace(/\D/g, '')
                                                .slice(0, 4),
                                        )
                                    }
                                />
                            </Field>
                            <GroupChips
                                name="blood_group"
                                legend="রক্তের গ্রুপ"
                                value={String(form.data.blood_group)}
                                onChange={(g) => form.setData('blood_group', g)}
                                error={e.blood_group}
                            />
                            <Field
                                label="জেলা"
                                htmlFor="pdistrict"
                                error={e.district}
                            >
                                <DistrictSelect
                                    id="pdistrict"
                                    districts={districts}
                                    value={String(form.data.district)}
                                    onChange={(d) =>
                                        form.setData('district', d)
                                    }
                                />
                            </Field>
                            <Field label="এলাকা" htmlFor="area" error={e.area}>
                                <Input
                                    id="area"
                                    value={form.data.area}
                                    onChange={(ev) =>
                                        form.setData('area', ev.target.value)
                                    }
                                />
                            </Field>
                        </>
                    )}
                    <Field
                        label="ইমেইল"
                        en="for free alerts and sign-in links"
                        htmlFor="pemail"
                        error={e.email}
                    >
                        <Input
                            id="pemail"
                            type="email"
                            value={form.data.email}
                            onChange={(ev) =>
                                form.setData('email', ev.target.value)
                            }
                        />
                    </Field>
                    <Button type="submit" disabled={form.processing}>
                        সংরক্ষণ
                    </Button>
                    <button
                        type="button"
                        className={buttonClass('danger-outline', 'sm')}
                        onClick={() =>
                            confirm(
                                'তালিকা থেকে বের হবেন? কেউ আর অনুরোধ পাঠাবে না।',
                            ) &&
                            router.post(
                                '/me/status',
                                { opted_out: true },
                                { preserveScroll: true },
                            )
                        }
                    >
                        তালিকা থেকে বের হন · Leave the list
                    </button>
                </form>
            )}
        </Card>
    );
}
