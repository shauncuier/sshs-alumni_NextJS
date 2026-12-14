import { Head, Link, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { Bi } from '@/components/bi';
import { DistrictSelect, GroupChips } from '@/components/blood';
import { EmailLink } from '@/components/email-link';
import { CheckIcon, ShieldIcon } from '@/components/icons';
import { PhoneVerify } from '@/components/phone-verify';
import { Alert, Button, Card, Field, Input, PageHeader } from '@/components/ui';
import { bnDigits } from '@/lib/blood';
import type { DivisionOption } from '@/types';

type Props = {
    verifiedPhone: string | null;
    verifiedEmail: string | null;
    codeSentTo: string | null;
    member: { name: string; batch: number | null } | null;
    districts: DivisionOption[];
    defaultDistrict: string;
};

export default function Join(props: Props) {
    const verified = props.verifiedPhone ?? props.verifiedEmail;
    return (
        <div className="mx-auto max-w-xl px-4 py-6 md:py-10">
            <Head title="রক্তদাতা হোন" />
            <PageHeader
                width="max-w-xl"
                title="রক্তদাতা হোন"
                en="Become a donor — takes a minute"
            />
            <ol className="mb-5 flex gap-2 text-sm">
                {['যাচাই', 'আপনার তথ্য'].map((s, i) => {
                    const done = i === 0 && !!verified;
                    const current =
                        (i === 0 && !verified) || (i === 1 && !!verified);
                    return (
                        <li
                            key={s}
                            className={
                                current
                                    ? 'flex flex-1 items-center gap-2 rounded-control bg-forest-900 px-3 py-2 font-semibold text-white'
                                    : 'flex flex-1 items-center gap-2 rounded-control bg-white px-3 py-2 text-muted'
                            }
                        >
                            <span className="flex size-6 items-center justify-center rounded-full bg-amber-brand text-xs font-bold text-forest-900">
                                {done ? (
                                    <CheckIcon className="size-4" />
                                ) : (
                                    bnDigits(i + 1)
                                )}
                            </span>
                            {s}
                        </li>
                    );
                })}
            </ol>
            {verified ? (
                <DonorForm {...props} verified={verified} />
            ) : (
                <Verify {...props} />
            )}
        </div>
    );
}

/** Email link first (free); an SMS code only if they ask for it. */
function Verify({ codeSentTo }: Props) {
    const [byPhone, setByPhone] = useState(!!codeSentTo);
    return (
        <Card className="p-5 md:p-6">
            {byPhone ? (
                <>
                    <p className="mb-4 text-sm text-muted">
                        আপনার মোবাইলে একটি কোড পাঠানো হবে। এই নম্বরেই রক্তের অনুরোধ যাবে
                        — কখনো প্রকাশ করা হয় না।
                    </p>
                    <PhoneVerify codeSentTo={codeSentTo} />
                    <button
                        type="button"
                        onClick={() => setByPhone(false)}
                        className="mt-4 text-sm text-muted underline"
                    >
                        ইমেইল দিয়ে যাচাই করুন
                    </button>
                </>
            ) : (
                <>
                    <p className="mb-4 text-sm text-muted">
                        আপনার ইমেইলে একটি লিংক যাবে, সেটি খুললেই ফরম আসবে।
                    </p>
                    <EmailLink />
                    <button
                        type="button"
                        onClick={() => setByPhone(true)}
                        className="mt-4 text-sm text-muted underline"
                    >
                        ইমেইল নেই? ফোনে কোড নিন
                    </button>
                </>
            )}
            <p className="mt-5 border-t border-line pt-4 text-sm text-muted">
                প্রাক্তন সবুজিয়ান? আপনি আগেই তালিকায় আছেন।{' '}
                <Link
                    href="/login"
                    className="font-semibold text-blood-600 hover:underline"
                >
                    exsabujian.org-এর ইমেইল বা মোবাইল দিয়ে সাইন ইন করুন
                </Link>
            </p>
        </Card>
    );
}

function DonorForm({
    member,
    districts,
    defaultDistrict,
    verifiedPhone,
    verified,
}: Props & { verified: string }) {
    const form = useForm({
        phone: '',
        name: '',
        batch: '' as string | number,
        email: '',
        blood_group: '',
        district: defaultDistrict,
        area: '',
        last_donated: '',
        consent: false,
    });
    const e = form.errors;

    return (
        <form
            onSubmit={(ev) => {
                ev.preventDefault();
                form.post('/join');
            }}
            className="flex flex-col gap-5"
        >
            <Alert tone="success" className="flex items-center gap-2">
                <CheckIcon className="size-5" />{' '}
                <span className="tabular-nums">{verified}</span> যাচাই হয়েছে ·
                verified
            </Alert>
            <Card className="flex flex-col gap-5 p-5">
                {!verifiedPhone && (
                    <Field
                        label="মোবাইল নম্বর"
                        en="Mobile number"
                        htmlFor="phone"
                        error={e.phone}
                        hint="এই নম্বরেই রক্তের অনুরোধ যাবে; অ্যাডমিন যাচাই করে তালিকায় দেখাবেন"
                    >
                        <Input
                            id="phone"
                            type="tel"
                            inputMode="tel"
                            autoComplete="tel"
                            placeholder="01XXXXXXXXX"
                            value={form.data.phone}
                            onChange={(ev) =>
                                form.setData('phone', ev.target.value)
                            }
                            maxLength={16}
                            required
                        />
                    </Field>
                )}
                {member ? (
                    <p className="text-sm">
                        সদস্য হিসেবে আপনার নাম: <b>{member.name}</b>
                        {member.batch && (
                            <> · এসএসসি {bnDigits(member.batch)}</>
                        )}
                    </p>
                ) : (
                    <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
                        <Field
                            label="নাম"
                            en="Name"
                            htmlFor="name"
                            error={e.name}
                        >
                            <Input
                                id="name"
                                autoComplete="name"
                                value={form.data.name}
                                onChange={(ev) =>
                                    form.setData('name', ev.target.value)
                                }
                                maxLength={100}
                                required
                            />
                        </Field>
                        <Field
                            label="এসএসসি ব্যাচ"
                            en="Batch"
                            htmlFor="batch"
                            error={e.batch}
                            hint="ঐচ্ছিক"
                        >
                            <Input
                                id="batch"
                                inputMode="numeric"
                                placeholder="2010"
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
                    </div>
                )}
                <GroupChips
                    name="blood_group"
                    legend="আপনার রক্তের গ্রুপ"
                    en="Your blood group"
                    value={form.data.blood_group}
                    onChange={(g) => form.setData('blood_group', g)}
                    error={e.blood_group}
                />
                <div className="grid gap-4 sm:grid-cols-2">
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
                        label="এলাকা / উপজেলা"
                        en="Area"
                        htmlFor="area"
                        error={e.area}
                    >
                        <Input
                            id="area"
                            value={form.data.area}
                            onChange={(ev) =>
                                form.setData('area', ev.target.value)
                            }
                            placeholder="যেমন: সীতাকুণ্ড"
                            maxLength={120}
                        />
                    </Field>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field
                        label="শেষ রক্তদান"
                        en="Last donated"
                        htmlFor="last_donated"
                        error={e.last_donated}
                        hint="না দিয়ে থাকলে খালি রাখুন"
                    >
                        <Input
                            id="last_donated"
                            type="date"
                            max={new Date().toISOString().slice(0, 10)}
                            value={form.data.last_donated}
                            onChange={(ev) =>
                                form.setData('last_donated', ev.target.value)
                            }
                        />
                    </Field>
                    {verifiedPhone && (
                        <Field
                            label="ইমেইল"
                            en="Email (optional)"
                            htmlFor="email"
                            error={e.email}
                            hint="ফ্রি নোটিফিকেশন ও সাইন-ইন লিংকের জন্য"
                        >
                            <Input
                                id="email"
                                type="email"
                                autoComplete="email"
                                value={form.data.email}
                                onChange={(ev) =>
                                    form.setData('email', ev.target.value)
                                }
                            />
                        </Field>
                    )}
                </div>
            </Card>
            <div>
                <label className="flex cursor-pointer items-start gap-3 rounded-control border border-line bg-white p-4 text-sm">
                    <input
                        type="checkbox"
                        name="consent"
                        checked={form.data.consent}
                        onChange={(ev) =>
                            form.setData('consent', ev.target.checked)
                        }
                        aria-invalid={!!e.consent}
                        aria-describedby={
                            e.consent ? 'consent-error' : undefined
                        }
                        className="mt-0.5 size-5 shrink-0 accent-blood-600"
                        required
                    />
                    <span>
                        রক্তের অনুরোধের জন্য আমাকে এসএমএস ও ইমেইলে যোগাযোগ করা যাবে।
                        আমি স্বেচ্ছায় যোগ দিচ্ছি এবং{' '}
                        <Link
                            href="/terms"
                            className="font-semibold text-forest-700 underline"
                        >
                            শর্তাবলি ও গোপনীয়তা
                        </Link>{' '}
                        মেনে নিচ্ছি।
                        <small lang="en" className="mt-1 block">
                            I agree to be contacted by SMS and email for blood
                            requests, I join voluntarily, and I accept the terms
                            and privacy policy.
                        </small>
                    </span>
                </label>
                {e.consent && (
                    <p
                        id="consent-error"
                        className="mt-1.5 text-sm font-medium text-blood-700"
                    >
                        {e.consent}
                    </p>
                )}
            </div>
            <p className="flex gap-2 text-xs text-muted">
                <ShieldIcon className="size-4 shrink-0" />
                আপনার নম্বর কখনো দেখানো হয় না। আপনি "হ্যাঁ" বললে শুধু সেই রোগীর পরিবার
                নম্বর পাবে। যেকোনো সময় বিরতি নিতে বা বের হতে পারবেন।
            </p>
            <Button
                type="submit"
                size="lg"
                disabled={
                    form.processing ||
                    !form.data.blood_group ||
                    !form.data.consent
                }
            >
                <Bi
                    bn="যোগ দিন"
                    en="Join the list"
                    enClassName="text-white/80"
                />
            </Button>
            <p className="text-center text-sm text-muted">
                <Link href="/eligibility" className="underline">
                    কে রক্ত দিতে পারেন?
                </Link>
            </p>
        </form>
    );
}
