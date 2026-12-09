import { Head, Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { Bi } from '@/components/bi';
import { MailIcon, PhoneIcon } from '@/components/icons';
import { PhoneVerify } from '@/components/phone-verify';
import { Alert, Button, Card, Field, Input } from '@/components/ui';
import { cn } from '@/lib/utils';

type Props = { codeSentTo: string | null; mode: 'phone' | 'email' };

export default function Login({ codeSentTo, mode }: Props) {
    const [tab, setTab] = useState(mode);

    return (
        <div className="mx-auto max-w-md px-4 py-8 md:py-14">
            <Head title="সাইন ইন" />
            <div className="mb-6 text-center">
                <h1 className="text-2xl font-bold text-forest-900">সাইন ইন</h1>
                <p lang="en" className="text-sm text-muted">
                    Sign in — no password needed
                </p>
            </div>
            <Card className="p-5 md:p-6">
                <div
                    role="tablist"
                    className="mb-5 grid grid-cols-2 gap-1 rounded-control bg-paper p-1"
                >
                    {(
                        [
                            ['phone', 'ফোন কোড', 'SMS code', PhoneIcon],
                            ['email', 'ইমেইল লিংক', 'Email link', MailIcon],
                        ] as const
                    ).map(([key, bn, en, Icon]) => (
                        <button
                            key={key}
                            role="tab"
                            type="button"
                            aria-selected={tab === key}
                            onClick={() => setTab(key)}
                            className={cn(
                                'flex h-11 items-center justify-center gap-2 rounded-control text-sm font-semibold transition',
                                tab === key
                                    ? 'bg-white text-forest-900 shadow-sm'
                                    : 'text-muted',
                            )}
                        >
                            <Icon className="size-4" />
                            <Bi bn={bn} en={en} />
                        </button>
                    ))}
                </div>
                {tab === 'phone' ? (
                    <PhoneVerify codeSentTo={codeSentTo} />
                ) : (
                    <EmailLink />
                )}
            </Card>
            <p className="mt-6 text-center text-sm text-muted">
                নতুন?{' '}
                <Link
                    href="/join"
                    className="font-semibold text-blood-600 hover:underline"
                >
                    রক্তদাতা হিসেবে যোগ দিন
                </Link>
                <br />
                <span lang="en">
                    Alumni members: sign in with the phone number on your
                    main-site profile.
                </span>
            </p>
        </div>
    );
}

function EmailLink() {
    const form = useForm({ email: '' });
    const [sent, setSent] = useState(false);
    if (sent) {
        return (
            <Alert tone="success">
                ইমেইল ঠিক থাকলে একটি সাইন-ইন লিংক পাঠানো হয়েছে। ১৫ মিনিটের মধ্যে খুলুন।
                স্প্যাম ফোল্ডারও দেখুন।
                <small lang="en" className="mt-1 block">
                    If the address is on file, a sign-in link is on its way.
                    Check spam too.
                </small>
                <button
                    type="button"
                    className="mt-2 font-semibold underline"
                    onClick={() => setSent(false)}
                >
                    আবার পাঠান
                </button>
            </Alert>
        );
    }
    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                form.post('/login/email', {
                    preserveScroll: true,
                    onSuccess: () => setSent(true),
                });
            }}
            className="flex flex-col gap-4"
        >
            <Field
                label="ইমেইল"
                en="Email"
                htmlFor="email"
                error={form.errors.email}
            >
                <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    value={form.data.email}
                    onChange={(e) => form.setData('email', e.target.value)}
                    required
                    autoFocus
                />
            </Field>
            <Button type="submit" size="lg" disabled={form.processing}>
                <Bi bn="লিংক পাঠান" en="Send link" enClassName="text-white/80" />
            </Button>
            <p className="text-xs text-muted">
                ইমেইল নেই?{' '}
                <button
                    type="button"
                    onClick={() => router.visit('/login')}
                    className="font-semibold underline"
                >
                    ফোন দিয়ে সাইন ইন
                </button>
            </p>
        </form>
    );
}
