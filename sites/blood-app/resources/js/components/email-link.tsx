import { useForm } from '@inertiajs/react';
import { useState } from 'react';
import { Bi } from './bi';
import { Alert, Button, Field, Input } from './ui';

/**
 * Email, then a one-time link: free, unlike an SMS code. A known address gets a sign-in
 * link; a new one gets a link that opens the donor form. The answer is the same either way.
 * With allowPhone, a listed mobile number works too: the link goes to that account's email.
 */
export function EmailLink({
    autoFocus = false,
    allowPhone = false,
}: {
    autoFocus?: boolean;
    allowPhone?: boolean;
}) {
    const form = useForm({ email: '' });
    const [sent, setSent] = useState(false);
    if (sent) {
        const isEmail = form.data.email.includes('@');
        return (
            <Alert tone="success">
                {isEmail ? (
                    <b className="tabular-nums">{form.data.email}</b>
                ) : (
                    'এই নম্বরের অ্যাকাউন্টের ইমেইল'
                )}{' '}
                ঠিকানায় একটি লিংক পাঠানো হয়েছে। ৩০ মিনিটের মধ্যে খুলুন, স্প্যাম ফোল্ডারও
                দেখুন।
                <small lang="en" className="mt-1 block">
                    A link is on its way. Open it within 30 minutes; check spam
                    too.
                </small>
                <button
                    type="button"
                    className="mt-2 font-semibold underline"
                    onClick={() => setSent(false)}
                >
                    অন্য ইমেইল দিন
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
                label={allowPhone ? 'ইমেইল বা মোবাইল' : 'ইমেইল'}
                en={allowPhone ? 'Email or mobile' : 'Email'}
                htmlFor="link-email"
                error={form.errors.email}
            >
                <Input
                    id="link-email"
                    type={allowPhone ? 'text' : 'email'}
                    inputMode={allowPhone ? 'email' : undefined}
                    autoComplete={allowPhone ? 'username' : 'email'}
                    autoCapitalize="none"
                    placeholder={
                        allowPhone ? 'you@email.com / 01XXXXXXXXX' : undefined
                    }
                    spellCheck={false}
                    value={form.data.email}
                    onChange={(e) => form.setData('email', e.target.value)}
                    required
                    autoFocus={autoFocus}
                />
            </Field>
            <Button type="submit" size="lg" disabled={form.processing}>
                <Bi
                    bn={form.processing ? 'পাঠানো হচ্ছে…' : 'লিংক পাঠান'}
                    en="Send link"
                    enClassName="text-white/80"
                />
            </Button>
        </form>
    );
}
