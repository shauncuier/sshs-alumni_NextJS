import { Head, Link, router, useForm } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { Bi } from '@/components/bi';
import { DistrictSelect, GroupBadge, GroupChips } from '@/components/blood';
import { CheckIcon, ShieldIcon, XIcon } from '@/components/icons';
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
import { COMPONENTS, URGENCIES, bnDigits, groupLabel } from '@/lib/blood';
import { cn } from '@/lib/utils';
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
    /** The typed form, kept while the SMS code step is open. */
    draft: Partial<FormData> | null;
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

type FormData = {
    patient_group: string;
    patient_name: string;
    component: string;
    urgency: string;
    units: number;
    hospital: string;
    bank_id: string | number;
    district: string;
    needed_by: string;
    contact_name: string;
    contact_phone: string;
    relationship: string;
    alt_phone: string;
    note: string;
    target_user_id: string | number;
    website: string;
};

const STEPS: [string, string][] = [
    ['রোগী', 'Patient'],
    ['হাসপাতাল', 'Hospital'],
    ['যোগাযোগ', 'Contact'],
    ['দেখে নিন', 'Review'],
];

/** Which step holds each field, so a server error opens the right step. */
const STEP_OF: Record<string, number> = {
    patient_group: 0,
    target_user_id: 0,
    patient_name: 0,
    component: 0,
    urgency: 0,
    units: 0,
    district: 1,
    hospital: 1,
    bank_id: 1,
    needed_by: 1,
    contact_name: 2,
    contact_phone: 2,
    relationship: 2,
    alt_phone: 2,
    note: 2,
};

const RELATIONS = [
    'নিজে',
    'বাবা',
    'মা',
    'স্বামী',
    'স্ত্রী',
    'ছেলে',
    'মেয়ে',
    'ভাই',
    'বোন',
    'আত্মীয়',
    'বন্ধু',
    'প্রতিবেশী',
];

function RequestForm({
    prefill,
    target,
    verifiedPhone,
    banks,
    districts,
    draft,
}: Props) {
    const form = useForm<FormData>({
        patient_group: prefill.patient_group,
        patient_name: '',
        component: 'whole',
        urgency: 'urgent',
        units: 1,
        hospital: '',
        bank_id: '',
        district: prefill.district,
        needed_by: today(),
        contact_name: prefill.contact_name,
        contact_phone: prefill.contact_phone,
        relationship: '',
        alt_phone: '',
        note: '',
        target_user_id: target?.id ?? '',
        website: '',
        ...draft,
    });
    // Back from the SMS step with a draft: start at the review.
    const [step, setStep] = useState(draft ? 3 : 0);
    const heading = useRef<HTMLHeadingElement>(null);
    const first = useRef(true);
    useEffect(() => {
        if (first.current) {
            first.current = false;
            return;
        }
        window.scrollTo({ top: 0 });
        heading.current?.focus();
    }, [step]);

    const d = form.data;
    const e = form.errors;
    const needsCode =
        !verifiedPhone || localPhone(d.contact_phone) !== verifiedPhone;
    const bankList = banks.filter((b) => b.district === d.district);
    const districtName =
        districts.flatMap((g) => g.districts).find((x) => x.slug === d.district)
            ?.bn ?? d.district;

    function next(ev: React.FormEvent) {
        ev.preventDefault();
        if (step < 3) {
            setStep(step + 1);
            return;
        }
        form.post('/requests', {
            preserveScroll: true,
            onError: (errs) => {
                const steps = Object.keys(errs).map((k) => STEP_OF[k] ?? 3);
                setStep(Math.min(...steps, 3));
            },
        });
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

            <ol className="mb-5 grid grid-cols-4 gap-1.5" aria-label="Steps">
                {STEPS.map(([bn, en], i) => {
                    const done = i < step;
                    return (
                        <li key={en}>
                            <button
                                type="button"
                                disabled={!done}
                                onClick={() => setStep(i)}
                                aria-current={i === step ? 'step' : undefined}
                                className={cn(
                                    'flex w-full flex-col items-center gap-1 rounded-control px-1 py-2 text-xs font-semibold transition-colors',
                                    i === step && 'bg-forest-800 text-white',
                                    done &&
                                        'bg-forest-50 text-forest-800 hover:bg-forest-100',
                                    i > step && 'bg-white text-muted',
                                )}
                            >
                                <span
                                    className={cn(
                                        'flex size-6 items-center justify-center rounded-full text-xs',
                                        i === step
                                            ? 'bg-amber-brand text-forest-900'
                                            : done
                                              ? 'bg-forest-700 text-white'
                                              : 'bg-paper',
                                    )}
                                >
                                    {done ? (
                                        <CheckIcon className="size-3.5" />
                                    ) : (
                                        bnDigits(i + 1)
                                    )}
                                </span>
                                {bn}
                                <span className="sr-only"> · {en}</span>
                            </button>
                        </li>
                    );
                })}
            </ol>

            <form onSubmit={next} className="flex flex-col gap-6">
                <h2
                    ref={heading}
                    tabIndex={-1}
                    className="-mb-2 font-display text-lg font-bold text-forest-900 outline-none"
                >
                    ধাপ {bnDigits(step + 1)}/৪: {STEPS[step][0]}{' '}
                    <small lang="en" className="text-sm font-normal">
                        Step {step + 1} of 4: {STEPS[step][1]}
                    </small>
                </h2>

                {step === 0 && (
                    <Card className="flex flex-col gap-5 p-5">
                        <GroupChips
                            name="patient_group"
                            legend="রোগীর রক্তের গ্রুপ"
                            en="Patient's blood group"
                            value={d.patient_group}
                            onChange={(g) => form.setData('patient_group', g)}
                            error={e.patient_group || e.target_user_id}
                        />
                        <ChoiceRow
                            legend="কী দরকার"
                            en="What is needed"
                            name="component"
                            value={d.component}
                            onChange={(v) => form.setData('component', v)}
                            options={COMPONENTS}
                            error={e.component}
                            cols="grid-cols-2 sm:grid-cols-4"
                        />
                        <ChoiceRow
                            legend="কতটা জরুরি"
                            en="How urgent"
                            name="urgency"
                            value={d.urgency}
                            onChange={(v) => form.setData('urgency', v)}
                            options={URGENCIES}
                            error={e.urgency}
                            cols="grid-cols-3"
                        />
                        <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
                            <Field
                                label="ব্যাগ"
                                en="Bags"
                                htmlFor="units"
                                error={e.units}
                            >
                                <Select
                                    id="units"
                                    value={d.units}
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
                            <Field
                                label="রোগীর নাম"
                                en="Patient name, optional"
                                htmlFor="patient_name"
                                error={e.patient_name}
                                hint="গোপন থাকবে: শুধু আপনি আর অ্যাডমিন দেখবেন, দাতারা নয়"
                            >
                                <Input
                                    id="patient_name"
                                    value={d.patient_name}
                                    onChange={(ev) =>
                                        form.setData(
                                            'patient_name',
                                            ev.target.value,
                                        )
                                    }
                                    maxLength={100}
                                />
                            </Field>
                        </div>
                    </Card>
                )}

                {step === 1 && (
                    <Card className="flex flex-col gap-5 p-5">
                        <Field
                            label="জেলা"
                            en="District"
                            htmlFor="district"
                            error={e.district}
                        >
                            <DistrictSelect
                                id="district"
                                districts={districts}
                                value={d.district}
                                onChange={(v) =>
                                    form.setData((x) => ({
                                        ...x,
                                        district: v,
                                        bank_id: '',
                                    }))
                                }
                                required
                            />
                        </Field>
                        <Field
                            label="হাসপাতাল"
                            en="Hospital"
                            htmlFor="hospital"
                            error={e.hospital}
                            hint="তালিকা থেকে বাছুন বা নিজে লিখুন; ওয়ার্ড বা বেড নম্বর থাকলে দিন"
                        >
                            <Input
                                id="hospital"
                                list="banks"
                                value={d.hospital}
                                onChange={(ev) => {
                                    const match = bankList.find(
                                        (b) =>
                                            b.name === ev.target.value ||
                                            b.name_bn === ev.target.value,
                                    );
                                    form.setData((x) => ({
                                        ...x,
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
                                        aria-pressed={d.needed_by === v}
                                        onClick={() =>
                                            form.setData('needed_by', v)
                                        }
                                        className={
                                            d.needed_by === v
                                                ? 'h-12 rounded-control border-2 border-forest-800 bg-forest-800 px-4 font-semibold text-white'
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
                                    value={d.needed_by}
                                    onChange={(ev) =>
                                        form.setData(
                                            'needed_by',
                                            ev.target.value,
                                        )
                                    }
                                    className="col-span-2 sm:col-span-1"
                                    required
                                />
                            </div>
                        </Field>
                    </Card>
                )}

                {step === 2 && (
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
                                    value={d.contact_name}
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
                                label="রোগীর সাথে সম্পর্ক"
                                en="Relationship, optional"
                                htmlFor="relationship"
                                error={e.relationship}
                            >
                                <Input
                                    id="relationship"
                                    list="relations"
                                    value={d.relationship}
                                    onChange={(ev) =>
                                        form.setData(
                                            'relationship',
                                            ev.target.value,
                                        )
                                    }
                                    placeholder="যেমন: ভাই"
                                    maxLength={30}
                                />
                                <datalist id="relations">
                                    {RELATIONS.map((x) => (
                                        <option key={x} value={x} />
                                    ))}
                                </datalist>
                            </Field>
                            <Field
                                label="মোবাইল"
                                en="Mobile"
                                htmlFor="contact_phone"
                                error={e.contact_phone}
                                hint={
                                    needsCode
                                        ? 'যাচাই করতে এতে একটি কোড যাবে · We text a code'
                                        : 'যাচাই করা নম্বর · Verified number'
                                }
                            >
                                <Input
                                    id="contact_phone"
                                    type="tel"
                                    inputMode="tel"
                                    autoComplete="tel"
                                    placeholder="01XXXXXXXXX"
                                    value={d.contact_phone}
                                    onChange={(ev) =>
                                        form.setData(
                                            'contact_phone',
                                            ev.target.value,
                                        )
                                    }
                                    required
                                />
                            </Field>
                            <Field
                                label="বিকল্প নম্বর"
                                en="Second number, optional"
                                htmlFor="alt_phone"
                                error={e.alt_phone}
                                hint="প্রথম নম্বরে না পেলে দাতা এতে ফোন করবেন"
                            >
                                <Input
                                    id="alt_phone"
                                    type="tel"
                                    inputMode="tel"
                                    placeholder="01XXXXXXXXX"
                                    value={d.alt_phone}
                                    onChange={(ev) =>
                                        form.setData(
                                            'alt_phone',
                                            ev.target.value,
                                        )
                                    }
                                />
                            </Field>
                        </div>
                        <Field
                            label="নোট"
                            en="Note for donors, optional"
                            htmlFor="note"
                            error={e.note}
                            hint="যেমন: অপারেশন, ওয়ার্ড নম্বর, থ্যালাসেমিয়া রোগী। রাজি হওয়া দাতারা দেখবেন।"
                        >
                            <Textarea
                                id="note"
                                value={d.note}
                                onChange={(ev) =>
                                    form.setData('note', ev.target.value)
                                }
                                maxLength={500}
                            />
                        </Field>
                        <input
                            type="text"
                            name="website"
                            tabIndex={-1}
                            autoComplete="off"
                            className="hidden"
                            value={d.website}
                            onChange={(ev) =>
                                form.setData('website', ev.target.value)
                            }
                        />
                    </Card>
                )}

                {step === 3 && (
                    <>
                        <Card className="divide-y divide-line">
                            <Review
                                title="রোগী"
                                onEdit={() => setStep(0)}
                                rows={[
                                    [
                                        'গ্রুপ',
                                        d.patient_group
                                            ? groupLabel(d.patient_group)
                                            : '—',
                                    ],
                                    [
                                        'কী দরকার',
                                        `${COMPONENTS[d.component][0]}, ${bnDigits(d.units)} ব্যাগ`,
                                    ],
                                    ['কতটা জরুরি', URGENCIES[d.urgency][0]],
                                    [
                                        'রোগীর নাম',
                                        d.patient_name
                                            ? `${d.patient_name} (গোপন)`
                                            : '—',
                                    ],
                                ]}
                            />
                            <Review
                                title="হাসপাতাল"
                                onEdit={() => setStep(1)}
                                rows={[
                                    ['হাসপাতাল', d.hospital || '—'],
                                    ['জেলা', districtName],
                                    ['কবের মধ্যে', d.needed_by],
                                ]}
                            />
                            <Review
                                title="যোগাযোগ"
                                onEdit={() => setStep(2)}
                                rows={[
                                    [
                                        'নাম',
                                        `${d.contact_name}${d.relationship ? ` (${d.relationship})` : ''}`,
                                    ],
                                    [
                                        'মোবাইল',
                                        `${d.contact_phone}${d.alt_phone ? `, ${d.alt_phone}` : ''}`,
                                    ],
                                    ...(d.note
                                        ? [['নোট', d.note] as [string, string]]
                                        : []),
                                ]}
                            />
                        </Card>
                        <Alert tone="info" className="flex gap-2">
                            <ShieldIcon className="size-5 shrink-0" />
                            <span>
                                দাতাদের নম্বর দেখানো হয় না। কেউ "হ্যাঁ" বললে তার নাম ও
                                নম্বর আপনাকে এসএমএসে পাঠানো হবে। রক্ত সবসময় বিনামূল্যে।
                                <small lang="en" className="block">
                                    Donors' numbers stay private. When one says
                                    yes, we text you their name and number.
                                    Blood is always free.
                                </small>
                            </span>
                        </Alert>
                    </>
                )}

                <div className="flex gap-2">
                    {step > 0 && (
                        <Button
                            type="button"
                            variant="secondary"
                            size="lg"
                            onClick={() => setStep(step - 1)}
                        >
                            পেছনে
                        </Button>
                    )}
                    <Button
                        type="submit"
                        size="lg"
                        className="flex-1"
                        disabled={form.processing || !d.patient_group}
                    >
                        {step < 3 ? (
                            <Bi
                                bn="পরের ধাপ"
                                en="Next"
                                enClassName="text-white/80"
                            />
                        ) : (
                            <Bi
                                bn="অনুরোধ পাঠান"
                                en={
                                    needsCode
                                        ? 'Next: verify number'
                                        : 'Send request'
                                }
                                enClassName="text-white/80"
                            />
                        )}
                    </Button>
                </div>
            </form>
        </div>
    );
}

function ChoiceRow({
    legend,
    en,
    name,
    value,
    onChange,
    options,
    error,
    cols,
}: {
    legend: string;
    en: string;
    name: string;
    value: string;
    onChange: (v: string) => void;
    options: Record<string, [string, string, string]>;
    error?: string;
    cols: string;
}) {
    return (
        <fieldset>
            <legend className="mb-2 text-sm font-semibold text-ink">
                {legend}
                <small lang="en" className="ml-1.5 text-xs font-normal">
                    {en}
                </small>
            </legend>
            <div className={cn('grid gap-2', cols)}>
                {Object.entries(options).map(([key, [bn, enLabel, hint]]) => (
                    <label key={key} className="relative">
                        <input
                            type="radio"
                            name={name}
                            value={key}
                            checked={value === key}
                            onChange={() => onChange(key)}
                            className="peer sr-only"
                        />
                        <span className="flex h-full cursor-pointer flex-col rounded-control border border-line bg-white px-3 py-2.5 transition-colors peer-checked:border-forest-800 peer-checked:bg-forest-50 peer-checked:ring-1 peer-checked:ring-forest-800 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-amber-brand hover:border-forest-600">
                            <span className="text-sm font-semibold text-forest-900">
                                {bn}
                            </span>
                            <span lang="en" className="text-xs text-muted">
                                {enLabel}
                            </span>
                            <span className="mt-0.5 text-xs text-muted">
                                {hint}
                            </span>
                        </span>
                    </label>
                ))}
            </div>
            {error && (
                <p
                    role="alert"
                    className="mt-1.5 text-sm font-medium text-blood-600"
                >
                    {error}
                </p>
            )}
        </fieldset>
    );
}

function Review({
    title,
    rows,
    onEdit,
}: {
    title: string;
    rows: [string, string][];
    onEdit: () => void;
}) {
    return (
        <section className="p-5">
            <div className="mb-2 flex items-center justify-between">
                <h3 className="font-semibold text-forest-900">{title}</h3>
                <button
                    type="button"
                    onClick={onEdit}
                    className="text-sm font-semibold text-forest-700 underline"
                >
                    বদলান <span className="sr-only">{title}</span>
                </button>
            </div>
            <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-1.5 text-sm">
                {rows.map(([k, v]) => (
                    <div key={k} className="contents">
                        <dt className="text-muted">{k}</dt>
                        <dd className="min-w-0 break-words">{v}</dd>
                    </div>
                ))}
            </dl>
        </section>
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
