import { Head, Link, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { Bi } from '@/components/bi';
import { EmailLink } from '@/components/email-link';
import { MailIcon, PhoneIcon, UserIcon } from '@/components/icons';
import { PhoneVerify } from '@/components/phone-verify';
import { Button, Card, Field, Input } from '@/components/ui';
import { cn } from '@/lib/utils';

type Mode = 'member' | 'email' | 'phone';
type Props = { codeSentTo: string | null; mode: Mode };

// Cheapest first: a password and an email link cost nothing; an SMS code costs money.
const TABS = [
    ['member', 'সবুজিয়ান', 'Ex-Sabujian', UserIcon],
    ['email', 'ইমেইল লিংক', 'Email link', MailIcon],
    ['phone', 'ফোন কোড', 'SMS code', PhoneIcon],
] as const;

export default function Login({ codeSentTo, mode }: Props) {
    // The server picks the tab (the form that failed, or a code just sent).
    const [tab, setTab] = useState<Mode>(mode);

    return (
        <div className="mx-auto max-w-md px-4 py-8 md:py-14">
            <Head title="সাইন ইন" />
            <div className="mb-6 text-center">
                <h1 className="text-2xl font-bold text-forest-900">সাইন ইন</h1>
                <p lang="en" className="text-sm text-muted">
                    Sign in
                </p>
            </div>
            <Card className="p-5 md:p-6">
                <div
                    role="tablist"
                    className="mb-5 grid grid-cols-3 gap-1 rounded-control bg-paper p-1"
                >
                    {TABS.map(([key, bn, en, Icon]) => (
                        <button
                            key={key}
                            role="tab"
                            type="button"
                            aria-selected={tab === key}
                            onClick={() => setTab(key)}
                            className={cn(
                                'flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-control px-1 py-1.5 text-xs font-semibold transition sm:text-sm',
                                tab === key
                                    ? 'bg-white text-forest-900 shadow-sm'
                                    : 'text-muted',
                            )}
                        >
                            <Icon className="size-4" />
                            <span>{bn}</span>
                            <span lang="en" className="sr-only">
                                {en}
                            </span>
                        </button>
                    ))}
                </div>
                {tab === 'member' && <MemberLogin />}
                {tab === 'email' && (
                    <>
                        <p className="mb-4 text-sm text-muted">
                            ইমেইলে একটি লিংক যাবে। তালিকায় না থাকলে সেই লিংক থেকেই
                            যোগ দিতে পারবেন।
                        </p>
                        <EmailLink autoFocus />
                    </>
                )}
                {tab === 'phone' && <PhoneVerify codeSentTo={codeSentTo} />}
            </Card>
            <p className="mt-6 text-center text-sm text-muted">
                নতুন?{' '}
                <Link
                    href="/join"
                    className="font-semibold text-blood-600 hover:underline"
                >
                    রক্তদাতা হিসেবে যোগ দিন
                </Link>
            </p>
        </div>
    );
}

function MemberLogin() {
    const form = useForm({ login: '', password: '' });
    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                form.post('/login/password', {
                    preserveScroll: true,
                    preserveState: 'errors',
                    onFinish: () => form.reset('password'),
                });
            }}
            className="flex flex-col gap-4"
        >
            <p className="text-sm text-muted">
                প্রধান সাইট{' '}
                <span lang="en" className="font-semibold text-ink">
                    exsabujian.org
                </span>
                -এর ইমেইল বা মোবাইল নম্বর ও পাসওয়ার্ড দিন।
            </p>
            <Field
                label="ইমেইল বা মোবাইল"
                en="Email or mobile"
                htmlFor="m-login"
                error={form.errors.login}
            >
                <Input
                    id="m-login"
                    type="text"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="you@email.com / 01XXXXXXXXX"
                    value={form.data.login}
                    onChange={(e) => form.setData('login', e.target.value)}
                    required
                    autoFocus
                />
            </Field>
            <Field
                label="পাসওয়ার্ড"
                en="Password"
                htmlFor="m-password"
                error={form.errors.password}
            >
                <Input
                    id="m-password"
                    type="password"
                    autoComplete="current-password"
                    value={form.data.password}
                    onChange={(e) => form.setData('password', e.target.value)}
                    required
                />
            </Field>
            <Button type="submit" size="lg" disabled={form.processing}>
                <Bi
                    bn={form.processing ? 'যাচাই হচ্ছে…' : 'সাইন ইন'}
                    en="Sign in"
                    enClassName="text-white/80"
                />
            </Button>
            <a
                href="https://www.exsabujian.org/forgot-password"
                className="text-center text-sm text-muted underline"
            >
                পাসওয়ার্ড ভুলে গেছেন?
            </a>
        </form>
    );
}
