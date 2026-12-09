import { Head, Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { SmallBtn, Table, act } from '@/components/admin';
import { DistrictSelect } from '@/components/blood';
import { DownloadIcon } from '@/components/icons';
import {
    Button,
    Card,
    Field,
    Input,
    PageHeader,
    Pill,
    Textarea,
    buttonClass,
} from '@/components/ui';
import { groupLabel } from '@/lib/blood';
import { cn } from '@/lib/utils';
import type { DivisionOption } from '@/types';

type Camp = {
    id: number;
    title: string;
    title_bn: string | null;
    description: string | null;
    venue: string;
    district: string;
    capacity: number | null;
    organizer: string | null;
    contact_phone: string | null;
    published: boolean;
    starts_at: string;
    ends_at: string | null;
    label: string;
    registered: number;
    attended: number;
    upcoming: boolean;
};
type Reg = {
    user_id: number;
    name: string;
    phone: string;
    batch: number | null;
    group: string | null;
    status: string;
};
type Props = {
    camps: Camp[];
    selected: number | null;
    registrations: Reg[];
    districts: DivisionOption[];
};

export default function AdminCamps({
    camps,
    selected,
    registrations,
    districts,
}: Props) {
    const [editing, setEditing] = useState<Camp | 'new' | null>(null);
    const camp = camps.find((c) => c.id === selected);

    return (
        <>
            <Head title="ক্যাম্প · অ্যাডমিন" />
            <PageHeader title="রক্তদান ক্যাম্প" en="Camps">
                <Button onClick={() => setEditing('new')}>+ নতুন ক্যাম্প</Button>
            </PageHeader>
            {editing && (
                <CampForm
                    key={editing === 'new' ? 'new' : editing.id}
                    camp={editing === 'new' ? null : editing}
                    districts={districts}
                    onDone={() => setEditing(null)}
                />
            )}
            <div className="grid gap-5 lg:grid-cols-[20rem_1fr]">
                <ul className="flex flex-col gap-2">
                    {camps.map((c) => (
                        <li key={c.id}>
                            <Link
                                href={`/admin/camps?camp=${c.id}`}
                                preserveScroll
                                className={cn(
                                    'block rounded-xl border bg-white p-3 shadow-card',
                                    c.id === selected
                                        ? 'border-forest-600'
                                        : 'border-line',
                                )}
                            >
                                <div className="font-semibold">
                                    {c.title_bn || c.title}
                                </div>
                                <div className="text-xs text-muted">
                                    {c.label}
                                </div>
                                <div className="mt-1 flex gap-1">
                                    <Pill
                                        className={
                                            c.upcoming
                                                ? 'bg-forest-50 text-forest-700'
                                                : 'bg-paper text-muted'
                                        }
                                    >
                                        {c.upcoming ? 'আসছে' : 'শেষ'}
                                    </Pill>
                                    <Pill className="bg-paper">
                                        {c.registered} নিবন্ধিত · {c.attended}{' '}
                                        এসেছেন
                                    </Pill>
                                    {!c.published && (
                                        <Pill className="bg-amber-soft">
                                            লুকানো
                                        </Pill>
                                    )}
                                </div>
                            </Link>
                        </li>
                    ))}
                </ul>
                <div>
                    {camp ? (
                        <>
                            <div className="mb-3 flex flex-wrap items-center gap-2">
                                <h2 className="flex-1 text-lg font-bold text-forest-900">
                                    {camp.title_bn || camp.title}
                                </h2>
                                <SmallBtn onClick={() => setEditing(camp)}>
                                    এডিট
                                </SmallBtn>
                                <a
                                    href={`/admin/camps/${camp.id}/export`}
                                    className={buttonClass('outline', 'sm')}
                                >
                                    <DownloadIcon className="size-4" /> CSV
                                </a>
                                <SmallBtn
                                    className="text-blood-600"
                                    onClick={() =>
                                        confirm('ক্যাম্প মুছবেন?') &&
                                        router.delete(`/admin/camps/${camp.id}`)
                                    }
                                >
                                    মুছুন
                                </SmallBtn>
                            </div>
                            <Table head={['নাম', 'ফোন', 'গ্রুপ', 'অবস্থা', '']}>
                                {registrations.map((r) => (
                                    <tr key={r.user_id}>
                                        <td className="px-3 py-2.5 font-semibold">
                                            {r.name}
                                            {r.batch && (
                                                <span className="ml-1 text-xs font-normal text-muted">
                                                    SSC {r.batch}
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-3 py-2.5 text-xs tabular-nums">
                                            {r.phone}
                                        </td>
                                        <td className="px-3 py-2.5 font-bold text-blood-600">
                                            {r.group && groupLabel(r.group)}
                                        </td>
                                        <td className="px-3 py-2.5 text-xs">
                                            {r.status}
                                        </td>
                                        <td className="px-3 py-2.5">
                                            {r.status === 'attended' ? (
                                                <SmallBtn
                                                    onClick={() =>
                                                        act(
                                                            `/admin/camps/${camp.id}/attendance`,
                                                            {
                                                                user_id:
                                                                    r.user_id,
                                                                status: 'registered',
                                                            },
                                                        )
                                                    }
                                                >
                                                    পূর্বাবস্থা
                                                </SmallBtn>
                                            ) : (
                                                <SmallBtn
                                                    className="border-forest-600 text-forest-700"
                                                    onClick={() =>
                                                        act(
                                                            `/admin/camps/${camp.id}/attendance`,
                                                            {
                                                                user_id:
                                                                    r.user_id,
                                                                status: 'attended',
                                                            },
                                                        )
                                                    }
                                                >
                                                    ✓ রক্ত দিয়েছেন
                                                </SmallBtn>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </Table>
                            {registrations.length === 0 && (
                                <p className="mt-3 text-sm text-muted">
                                    এখনো কেউ নিবন্ধন করেননি।
                                </p>
                            )}
                        </>
                    ) : (
                        <Card className="p-6 text-center text-sm text-muted">
                            একটি ক্যাম্প বেছে নিন · Pick a camp
                        </Card>
                    )}
                </div>
            </div>
        </>
    );
}

function CampForm({
    camp,
    districts,
    onDone,
}: {
    camp: Camp | null;
    districts: DivisionOption[];
    onDone: () => void;
}) {
    const form = useForm({
        title: camp?.title ?? '',
        title_bn: camp?.title_bn ?? '',
        description: camp?.description ?? '',
        venue: camp?.venue ?? '',
        district: camp?.district ?? 'chattogram',
        starts_at: camp?.starts_at ?? '',
        ends_at: camp?.ends_at ?? '',
        capacity: camp?.capacity ?? ('' as number | ''),
        organizer: camp?.organizer ?? 'প্রাক্তন সবুজিয়ান পরিষদ',
        contact_phone: camp?.contact_phone ?? '',
        published: camp?.published ?? true,
    });
    const e = form.errors;
    const submit = (ev: React.FormEvent) => {
        ev.preventDefault();
        const opts = { preserveScroll: true, onSuccess: onDone };
        if (camp) form.put(`/admin/camps/${camp.id}`, opts);
        else form.post('/admin/camps', opts);
    };
    return (
        <Card className="mb-5 p-5">
            <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
                <Field
                    label="শিরোনাম (English)"
                    htmlFor="c-title"
                    error={e.title}
                >
                    <Input
                        id="c-title"
                        value={form.data.title}
                        onChange={(x) => form.setData('title', x.target.value)}
                        required
                    />
                </Field>
                <Field
                    label="শিরোনাম (বাংলা)"
                    htmlFor="c-title-bn"
                    error={e.title_bn}
                >
                    <Input
                        id="c-title-bn"
                        value={form.data.title_bn}
                        onChange={(x) =>
                            form.setData('title_bn', x.target.value)
                        }
                    />
                </Field>
                <Field label="স্থান" htmlFor="c-venue" error={e.venue}>
                    <Input
                        id="c-venue"
                        value={form.data.venue}
                        onChange={(x) => form.setData('venue', x.target.value)}
                        required
                    />
                </Field>
                <Field label="জেলা" htmlFor="c-district" error={e.district}>
                    <DistrictSelect
                        id="c-district"
                        districts={districts}
                        value={form.data.district}
                        onChange={(d) => form.setData('district', d)}
                    />
                </Field>
                <Field label="শুরু" htmlFor="c-start" error={e.starts_at}>
                    <Input
                        id="c-start"
                        type="datetime-local"
                        value={form.data.starts_at}
                        onChange={(x) =>
                            form.setData('starts_at', x.target.value)
                        }
                        required
                    />
                </Field>
                <Field label="শেষ" htmlFor="c-end" error={e.ends_at}>
                    <Input
                        id="c-end"
                        type="datetime-local"
                        value={form.data.ends_at}
                        onChange={(x) =>
                            form.setData('ends_at', x.target.value)
                        }
                    />
                </Field>
                <Field label="সিট" htmlFor="c-cap" error={e.capacity}>
                    <Input
                        id="c-cap"
                        inputMode="numeric"
                        value={form.data.capacity}
                        onChange={(x) =>
                            form.setData(
                                'capacity',
                                x.target.value === ''
                                    ? ''
                                    : Number(x.target.value.replace(/\D/g, '')),
                            )
                        }
                    />
                </Field>
                <Field
                    label="যোগাযোগ ফোন"
                    htmlFor="c-phone"
                    error={e.contact_phone}
                >
                    <Input
                        id="c-phone"
                        type="tel"
                        value={form.data.contact_phone}
                        onChange={(x) =>
                            form.setData('contact_phone', x.target.value)
                        }
                    />
                </Field>
                <Field
                    label="আয়োজক"
                    htmlFor="c-org"
                    error={e.organizer}
                    className="md:col-span-2"
                >
                    <Input
                        id="c-org"
                        value={form.data.organizer}
                        onChange={(x) =>
                            form.setData('organizer', x.target.value)
                        }
                    />
                </Field>
                <Field
                    label="বিবরণ"
                    htmlFor="c-desc"
                    error={e.description}
                    className="md:col-span-2"
                >
                    <Textarea
                        id="c-desc"
                        value={form.data.description}
                        onChange={(x) =>
                            form.setData('description', x.target.value)
                        }
                    />
                </Field>
                <label className="flex items-center gap-2 text-sm md:col-span-2">
                    <input
                        type="checkbox"
                        className="size-4 accent-forest-700"
                        checked={form.data.published}
                        onChange={(x) =>
                            form.setData('published', x.target.checked)
                        }
                    />{' '}
                    সাইটে দেখান
                </label>
                <div className="flex gap-2 md:col-span-2">
                    <Button type="submit" disabled={form.processing}>
                        সংরক্ষণ
                    </Button>
                    <Button type="button" variant="outline" onClick={onDone}>
                        বাতিল
                    </Button>
                </div>
            </form>
        </Card>
    );
}
