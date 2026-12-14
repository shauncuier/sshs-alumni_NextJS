import { Head, Link } from '@inertiajs/react';
import { OrgLogo } from '@/components/brand';
import { useState } from 'react';
import { EmailLink } from '@/components/email-link';
import { MailIcon, PhoneIcon } from '@/components/icons';
import { PhoneVerify } from '@/components/phone-verify';
import { Card } from '@/components/ui';
import { cn } from '@/lib/utils';

type Mode = 'email' | 'phone';
type Props = { codeSentTo: string | null; mode: Mode };

// Cheapest first: an email link costs nothing; an SMS code costs money.
const TABS = [
    ['email', 'ইমেইল লিংক', 'Email link', MailIcon],
    ['phone', 'ফোন কোড', 'SMS code', PhoneIcon],
] as const;

export default function Login({ codeSentTo, mode }: Props) {
    // The server picks the tab (the form that failed, or a code just sent).
    const [tab, setTab] = useState<Mode>(mode);

    return (
        <div className="mx-auto max-w-md px-4 py-8 md:py-14">
            <Head title="সাইন ইন" />
            <div className="mb-6 flex flex-col items-center text-center">
                <OrgLogo size={72} className="mb-3" />
                <h1 className="text-2xl font-bold text-forest-900">সাইন ইন</h1>
                <p lang="en" className="text-sm text-muted">
                    Sign in
                </p>
            </div>
            <Card className="p-5 md:p-6">
                <div
                    role="tablist"
                    className="mb-5 grid grid-cols-2 gap-1 rounded-control bg-paper p-1"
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
                {tab === 'email' && (
                    <>
                        <p className="mb-4 text-sm text-muted">
                            প্রাক্তন সবুজিয়ান? <b lang="en">exsabujian.org</b>
                            -এর ইমেইল বা মোবাইল নম্বর দিন, ইমেইলে সাইন-ইন লিংক যাবে।
                            নতুন হলে সেই লিংক থেকেই যোগ দিতে পারবেন।
                        </p>
                        <EmailLink autoFocus allowPhone />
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
