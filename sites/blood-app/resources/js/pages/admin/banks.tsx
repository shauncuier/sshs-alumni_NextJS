import { Head, router, useForm } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { SmallBtn, Table } from '@/components/admin';
import { DistrictSelect } from '@/components/blood';
import {
    Button,
    Card,
    Field,
    Input,
    PageHeader,
    Pill,
    Select,
} from '@/components/ui';
import type { DivisionOption } from '@/types';

type Bank = {
    id: number;
    name: string;
    name_bn: string | null;
    type: string;
    district: string;
    district_name: string;
    address: string | null;
    phones: string;
    hours: string | null;
    is_24h: boolean;
    map_url: string | null;
    verified: boolean;
    active: boolean;
};
const blank = {
    name: '',
    name_bn: '',
    type: 'hospital',
    district: 'chattogram',
    address: '',
    phones: '',
    hours: '',
    is_24h: false,
    map_url: '',
    verified: true,
    active: true,
};

export default function AdminBanks({
    banks,
    districts,
}: {
    banks: Bank[];
    districts: DivisionOption[];
}) {
    const [editing, setEditing] = useState<Bank | 'new' | null>(null);
    return (
        <>
            <Head title="ব্লাড ব্যাংক · অ্যাডমিন" />
            <PageHeader
                plain
                title="ব্লাড ব্যাংক ও হাসপাতাল"
                en={`Banks · ${banks.length}`}
            >
                <Button onClick={() => setEditing('new')}>+ নতুন</Button>
            </PageHeader>
            {editing && (
                <BankForm
                    key={editing === 'new' ? 'new' : editing.id}
                    bank={editing === 'new' ? null : editing}
                    districts={districts}
                    onDone={() => setEditing(null)}
                />
            )}
            <Table head={['নাম', 'জেলা', 'ফোন', 'সময়', 'অবস্থা', '']}>
                {banks.map((b) => (
                    <tr key={b.id}>
                        <td className="px-3 py-2.5">
                            <div className="font-semibold">
                                {b.name_bn || b.name}
                            </div>
                            <div className="text-xs text-muted">
                                {b.name_bn ? b.name : ''} · {b.type}
                            </div>
                        </td>
                        <td className="px-3 py-2.5 text-xs">
                            {b.district_name}
                            {b.address && (
                                <div className="text-muted">{b.address}</div>
                            )}
                        </td>
                        <td className="px-3 py-2.5 text-xs tabular-nums">
                            {b.phones}
                        </td>
                        <td className="px-3 py-2.5 text-xs">
                            {b.is_24h ? '24h' : b.hours}
                        </td>
                        <td className="px-3 py-2.5">
                            {b.verified && (
                                <Pill className="bg-forest-50 text-forest-700">
                                    যাচাই
                                </Pill>
                            )}
                            {!b.active && (
                                <Pill className="bg-paper text-muted">
                                    লুকানো
                                </Pill>
                            )}
                        </td>
                        <td className="px-3 py-2.5">
                            <div className="flex gap-1">
                                <SmallBtn onClick={() => setEditing(b)}>
                                    এডিট
                                </SmallBtn>
                                <SmallBtn
                                    className="text-blood-600"
                                    onClick={() =>
                                        confirm('মুছবেন?') &&
                                        router.delete(`/admin/banks/${b.id}`, {
                                            preserveScroll: true,
                                        })
                                    }
                                >
                                    মুছুন
                                </SmallBtn>
                            </div>
                        </td>
                    </tr>
                ))}
            </Table>
        </>
    );
}

function BankForm({
    bank,
    districts,
    onDone,
}: {
    bank: Bank | null;
    districts: DivisionOption[];
    onDone: () => void;
}) {
    const form = useForm(
        bank
            ? {
                  name: bank.name,
                  name_bn: bank.name_bn ?? '',
                  type: bank.type,
                  district: bank.district,
                  address: bank.address ?? '',
                  phones: bank.phones,
                  hours: bank.hours ?? '',
                  is_24h: bank.is_24h,
                  map_url: bank.map_url ?? '',
                  verified: bank.verified,
                  active: bank.active,
              }
            : blank,
    );
    const e = form.errors;
    // The list is long, so the form can open far above the row that was clicked: bring it into view.
    const box = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const reduce = window.matchMedia(
            '(prefers-reduced-motion: reduce)',
        ).matches;
        box.current?.scrollIntoView({
            behavior: reduce ? 'auto' : 'smooth',
            block: 'start',
        });
        box.current?.querySelector('input')?.focus({ preventScroll: true });
    }, []);
    const submit = (ev: React.FormEvent) => {
        ev.preventDefault();
        const opts = { preserveScroll: true, onSuccess: onDone };
        if (bank) form.put(`/admin/banks/${bank.id}`, opts);
        else form.post('/admin/banks', opts);
    };
    return (
        <div ref={box} className="scroll-mt-24">
            <Card className="mb-5 p-5">
                <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
                    <Field label="নাম (English)" htmlFor="b-name" error={e.name}>
                        <Input
                            id="b-name"
                            value={form.data.name}
                            onChange={(x) =>
                                form.setData('name', x.target.value)
                            }
                            required
                        />
                    </Field>
                    <Field
                        label="নাম (বাংলা)"
                        htmlFor="b-name-bn"
                        error={e.name_bn}
                    >
                        <Input
                            id="b-name-bn"
                            value={form.data.name_bn}
                            onChange={(x) =>
                                form.setData('name_bn', x.target.value)
                            }
                        />
                    </Field>
                    <Field label="ধরন" htmlFor="b-type" error={e.type}>
                        <Select
                            id="b-type"
                            value={form.data.type}
                            onChange={(x) =>
                                form.setData('type', x.target.value)
                            }
                        >
                            <option value="hospital">হাসপাতাল</option>
                            <option value="blood_bank">ব্লাড ব্যাংক</option>
                            <option value="organization">সংগঠন</option>
                        </Select>
                    </Field>
                    <Field label="জেলা" htmlFor="b-district" error={e.district}>
                        <DistrictSelect
                            id="b-district"
                            districts={districts}
                            value={form.data.district}
                            onChange={(d) => form.setData('district', d)}
                        />
                    </Field>
                    <Field label="ঠিকানা" htmlFor="b-address" error={e.address}>
                        <Input
                            id="b-address"
                            value={form.data.address}
                            onChange={(x) =>
                                form.setData('address', x.target.value)
                            }
                        />
                    </Field>
                    <Field
                        label="ফোন (কমা দিয়ে)"
                        htmlFor="b-phones"
                        error={e.phones}
                    >
                        <Input
                            id="b-phones"
                            value={form.data.phones}
                            onChange={(x) =>
                                form.setData('phones', x.target.value)
                            }
                        />
                    </Field>
                    <Field label="সময়" htmlFor="b-hours" error={e.hours}>
                        <Input
                            id="b-hours"
                            value={form.data.hours}
                            onChange={(x) =>
                                form.setData('hours', x.target.value)
                            }
                            placeholder="9 AM – 5 PM"
                        />
                    </Field>
                    <Field label="ম্যাপ লিংক" htmlFor="b-map" error={e.map_url}>
                        <Input
                            id="b-map"
                            type="url"
                            value={form.data.map_url}
                            onChange={(x) =>
                                form.setData('map_url', x.target.value)
                            }
                            placeholder="https://maps.google.com/..."
                        />
                    </Field>
                    <div className="flex flex-wrap gap-4 text-sm md:col-span-2">
                        {(
                            [
                                ['is_24h', '২৪ ঘণ্টা খোলা'],
                                ['verified', 'যাচাই করা'],
                                ['active', 'সাইটে দেখান'],
                            ] as const
                        ).map(([k, l]) => (
                            <label key={k} className="flex items-center gap-2">
                                <input
                                    type="checkbox"
                                    className="size-4 accent-forest-700"
                                    checked={form.data[k]}
                                    onChange={(x) =>
                                        form.setData(k, x.target.checked)
                                    }
                                />{' '}
                                {l}
                            </label>
                        ))}
                    </div>
                    <div className="flex gap-2 md:col-span-2">
                        <Button type="submit" disabled={form.processing}>
                            সংরক্ষণ
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={onDone}
                        >
                            বাতিল
                        </Button>
                    </div>
                </form>
            </Card>
        </div>
    );
}
