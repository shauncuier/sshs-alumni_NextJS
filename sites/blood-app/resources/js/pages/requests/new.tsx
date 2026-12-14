import { Head, Link, router, useForm } from '@inertiajs/react';
import { Bi } from '@/components/bi';
import { DistrictSelect, GroupBadge, GroupChips } from '@/components/blood';
import { ShieldIcon, XIcon } from '@/components/icons';
import {
    Alert,
    Button,
    Card,
    Field,
    Input,
    PageHeader,
    Select,
    Textarea,
} from '@/components/ui';
import { bnDigits, groupLabel } from '@/lib/blood';
import type { DivisionOption, DonorCard } from '@/types';

type Bank = {
    id: number;
    name: string;
    name_bn: string | null;
    district: string;
};
type Props = {
    prefill: {
        patient_group: string;
        district: string;
        contact_name: string;
        contact_phone: string;
    };
    target: DonorCard | null;
    /** The signed-in person's verified number; any other number needs an SMS code. */
    verifiedPhone: string | null;
    pending: {
        contact_phone: string;
        patient_group: string;
        hospital: string;
    } | null;
    banks: Bank[];
    districts: DivisionOption[];
};

function today(offset = 0) {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return d.toISOString().slice(0, 10);
}

export default function NewRequest(props: Props) {
    if (props.pending) return <ConfirmStep pending={props.pending} />;
    return <RequestForm {...props} />;
}

/** 01XXXXXXXXX from +8801…, 8801… or spaced input, as the server stores it. */
function localPhone(v: string) {
    const d = v.replace(/\D/g, '');
    return d.startsWith('880') ? d.slice(2) : d;
}

function RequestForm({
    prefill,
    target,
    verifiedPhone,
    banks,
    districts,
}: Props) {
    const form = useForm({
        patient_group: prefill.patient_group,
        units: 1,
        hospital: '',
        bank_id: '' as string | number,
        district: prefill.district,
        needed_by: today(),
        contact_name: prefill.contact_name,
        contact_phone: prefill.contact_phone,
        note: '',
        target_user_id: target?.id ?? '',
        website: '',
    });
    const needsCode =
        !verifiedPhone || localPhone(form.data.contact_phone) !== verifiedPhone;
    const e = form.errors;
    const bankList = banks.filter((b) => b.district === form.data.district);

    function submit(ev: React.FormEvent) {
        ev.preventDefault();
        form.post('/requests', { preserveScroll: true });
    }

    return (
        <div className="mx-auto max-w-2xl px-4 py-6 md:py-10">
            <Head title="রক্তের অনুরোধ" />
            <PageHeader
                width="max-w-2xl"
                title={target ? 'একজনকে অনুরোধ' : 'রক্তের অনুরোধ'}
                en={
                    target
                        ? 'Ask one donor'
                        : 'Request blood — matching available donors get an SMS'
                }
            />

            {target && (
                <Card className="mb-5 flex items-center gap-3 p-4">
                    <GroupBadge group={target.group} />
                    <div className="flex-1">
                        <div className="font-semibold text-forest-900">
                            {target.name_bn || target.name}
                        </div>
                        <div className="text-xs text-muted">
                            {target.batch && (
                                <>এসএসসি {bnDigits(target.batch)} · </>
                            )}
                            {target.place}
                        </div>
                        <div className="mt-1 text-xs text-forest-700">
                            শুধু এই দাতা এসএমএস পাবেন · Only this donor is told
                        </div>
                    </div>
                    <Link
                        href="/requests/new"
                        aria-label="Send to everyone instead"
                        className="rounded-control p-2 text-muted hover:bg-paper"
                    >
                        <XIcon className="size-5" />
                    </Link>
                </Card>
            )}

            <form onSubmit={submit} className="flex flex-col gap-6">
                <Card className="flex flex-col gap-5 p-5">
                    <GroupChips
                        name="patient_group"
                        legend="রোগীর রক্তের গ্রুপ"
                        en="Patient's blood group"
                        value={form.data.patient_group}
                        onChange={(g) => form.setData('patient_group', g)}
                        error={e.patient_group || e.target_user_id}
                    />
                    <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
                        <Field
                            label="জেলা"
                            en="District"
                            htmlFor="district"
                            error={e.district}
                        >
                            <DistrictSelect
                                id="district"
                                districts={districts}
                                value={form.data.district}
                                onChange={(d) => form.setData('district', d)}
                                required
                            />
                        </Field>
                        <Field
                            label="ব্যাগ"
                            en="Bags"
                            htmlFor="units"
                            error={e.units}
                        >
                            <Select
                                id="units"
                                value={form.data.units}
                                onChange={(ev) =>
                                    form.setData(
                                        'units',
                                        Number(ev.target.value),
                                    )
                                }
                            >
                                {[1, 2, 3, 4, 5, 6].map((n) => (
                                    <option key={n} value={n}>
                                        {bnDigits(n)}
                                    </option>
                                ))}
                            </Select>
                        </Field>
                    </div>
                    <Field
                        label="হাসপাতাল"
                        en="Hospital"
                        htmlFor="hospital"
                        error={e.hospital}
                    >
                        <Input
                            id="hospital"
                            list="banks"
                            value={form.data.hospital}
                            onChange={(ev) => {
                                const match = bankList.find(
                                    (b) =>
                                        b.name === ev.target.value ||
                                        b.name_bn === ev.target.value,
                                );
                                form.setData((d) => ({
                                    ...d,
                                    hospital: ev.target.value,
                                    bank_id: match?.id ?? '',
                                }));
                            }}
                            placeholder="যেমন: চট্টগ্রাম মেডিকেল কলেজ হাসপাতাল"
                            maxLength={150}
                            required
                        />
                        <datalist id="banks">
                            {bankList.map((b) => (
                                <option
                                    key={b.id}
                                    value={b.name_bn || b.name}
                                />
                            ))}
                        </datalist>
                    </Field>
                    <Field
                        label="কবের মধ্যে"
                        en="Needed by"
                        htmlFor="needed_by"
                        error={e.needed_by}
                    >
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-[auto_auto_1fr]">
                            {[
                                [today(), 'আজ'],
                                [today(1), 'আগামীকাল'],
                            ].map(([v, l]) => (
                                <button
                                    key={v}
                                    type="button"
                                    onClick={() => form.setData('needed_by', v)}
                                    className={
                                        form.data.needed_by === v
                                            ? 'h-12 rounded-control border-2 border-forest-900 bg-forest-900 px-4 font-semibold text-white'
                                            : 'h-12 rounded-control border-2 border-line bg-white px-4 font-semibold'
                                    }
                                >
                                    {l}
                                </button>
                            ))}
                            <Input
                                id="needed_by"
                                type="date"
                                min={today()}
                                max={today(30)}
                                value={form.data.needed_by}
                                onChange={(ev) =>
                                    form.setData('needed_by', ev.target.value)
                                }
                                className="col-span-2 sm:col-span-1"
                                required
                            />
                        </div>
                    </Field>
                </Card>

                <Card className="flex flex-col gap-5 p-5">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field
                            label="যোগাযোগের নাম"
                            en="Contact name"
                            htmlFor="contact_name"
                            error={e.contact_name}
                        >
                            <Input
                                id="contact_name"
                                autoComplete="name"
                                value={form.data.contact_name}
                                onChange={(ev) =>
                                    form.setData(
                                        'contact_name',
                                        ev.target.value,
                                    )
                                }
                                maxLength={100}
                                required
                            />
                        </Field>
                        <Field
                            label="মোবাইল"
                            en="Mobile"
                            htmlFor="contact_phone"
                            error={e.contact_phone}
                            hint={
                                needsCode
                                    ? 'নম্বর যাচাই করতে এতে একটি কোড যাবে · We text a code to verify this number'
                                    : 'যাচাই করা নম্বর · Verified number'
                            }
                        >
                            <Input
                                id="contact_phone"
                                type="tel"
                                inputMode="tel"
                                autoComplete="tel"
                                placeholder="01XXXXXXXXX"
                                value={form.data.contact_phone}
                                onChange={(ev) =>
                                    form.setData(
                                        'contact_phone',
                                        ev.target.value,
                                    )
                                }
                                required
                            />
                        </Field>
                    </div>
                    <details
                        className="group rounded-control bg-paper px-4 py-3"
                        open={!!form.data.note}
                    >
                        <summary className="cursor-pointer text-sm font-semibold text-forest-700">
                            রোগীর তথ্য বা নোট (ঐচ্ছিক){' '}
                            <small lang="en">Note, optional</small>
                        </summary>
                        <Textarea
                            className="mt-3"
                            value={form.data.note}
                            onChange={(ev) =>
                                form.setData('note', ev.target.value)
                            }
                            maxLength={500}
                            placeholder="যেমন: অপারেশন, ওয়ার্ড নম্বর, থ্যালাসেমিয়া রোগী"
                            aria-label="Note"
                        />
                    </details>
                    <input
                        type="text"
                        name="website"
                        tabIndex={-1}
                        autoComplete="off"
                        className="hidden"
                        value={form.data.website}
                        onChange={(ev) =>
                            form.setData('website', ev.target.value)
                        }
                    />
                </Card>

                <Alert tone="info" className="flex gap-2">
                    <ShieldIcon className="size-5 shrink-0" />
                    <span>
                        দাতাদের নম্বর দেখানো হয় না। কেউ "হ্যাঁ" বললে তার নাম ও নম্বর আপনাকে
                        এসএমএসে পাঠানো হবে।
                        <small lang="en" className="block">
                            Donors' numbers stay private. When one says yes, we
                            text you their name and number.
                        </small>
                    </span>
                </Alert>

                <Button
                    type="submit"
                    size="lg"
                    disabled={form.processing || !form.data.patient_group}
                >
                    <Bi
                        bn={
                            target
                                ? 'অনুরোধ পাঠান'
                                : `${form.data.patient_group ? groupLabel(form.data.patient_group) + ' ' : ''}অনুরোধ পাঠান`
                        }
                        en={needsCode ? 'Next: verify number' : 'Send request'}
                        enClassName="text-white/80"
                    />
                </Button>
            </form>
        </div>
    );
}

function ConfirmStep({ pending }: { pending: NonNullable<Props['pending']> }) {
    const form = useForm({ code: '' });
    return (
        <div className="mx-auto max-w-md px-4 py-10">
            <Head title="নম্বর নিশ্চিত করুন" />
            <Card className="p-6">
                <div className="mb-4 flex items-center gap-3">
                    <GroupBadge group={pending.patient_group} />
                    <div>
                        <div className="font-semibold text-forest-900">
                            শেষ ধাপ: নম্বর নিশ্চিত করুন
                        </div>
                        <div className="text-xs text-muted">
                            Last step: confirm your number
                        </div>
                    </div>
                </div>
                <p className="mb-4 text-sm text-muted">
                    <b className="text-ink tabular-nums">
                        {pending.contact_phone}
                    </b>{' '}
                    নম্বরে ৪ সংখ্যার কোড পাঠানো হয়েছে। কোড দিলেই দাতাদের কাছে অনুরোধ যাবে।
                </p>
                <form
                    onSubmit={(ev) => {
                        ev.preventDefault();
                        form.post('/requests/confirm');
                    }}
                    className="flex flex-col gap-4"
                >
                    <Field
                        label="কোড"
                        en="Code"
                        htmlFor="code"
                        error={form.errors.code}
                    >
                        <Input
                            id="code"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            maxLength={4}
                            autoFocus
                            placeholder="••••"
                            className="text-center text-2xl font-bold tracking-[0.5em]"
                            value={form.data.code}
                            onChange={(ev) =>
                                form.setData(
                                    'code',
                                    ev.target.value.replace(/\s/g, ''),
                                )
                            }
                            required
                        />
                    </Field>
                    <Button
                        type="submit"
                        size="lg"
                        disabled={form.processing || form.data.code.length < 4}
                    >
                        <Bi
                            bn="নিশ্চিত করে পাঠান"
                            en="Confirm and send"
                            enClassName="text-white/80"
                        />
                    </Button>
                </form>
                <button
                    type="button"
                    onClick={() => router.post('/requests/cancel-pending')}
                    className="mt-4 w-full text-center text-sm font-medium text-forest-700 hover:underline"
                >
                    তথ্য বদলান <small lang="en">Edit details</small>
                </button>
            </Card>
        </div>
    );
}
