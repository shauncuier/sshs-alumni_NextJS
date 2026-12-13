import { useForm } from '@inertiajs/react';
import { useState } from 'react';
import { Bi } from './bi';
import { Alert, Button, Field, Input } from './ui';

/**
 * Email, then a one-time link: free, unlike an SMS code. A known address gets a sign-in
 * link; a new one gets a link that opens the donor form. The answer is the same either way.
 */
export function EmailLink({ autoFocus = false }: { autoFocus?: boolean }) {
    const form = useForm({ email: '' });
    const [sent, setSent] = useState(false);
    if (sent) {
        return (
            <Alert tone="success">
                <b className="tabular-nums">{form.data.email}</b> ঠিকানায় একটি
                লিংক পাঠানো হয়েছে। ৩০ মিনিটের মধ্যে খুলুন, স্প্যাম ফোল্ডারও দেখুন।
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
                label="ইমেইল"
                en="Email"
                htmlFor="link-email"
                error={form.errors.email}
            >
                <Input
                    id="link-email"
                    type="email"
                    autoComplete="email"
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
