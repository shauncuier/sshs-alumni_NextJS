import { Head, router, useForm } from '@inertiajs/react';
import { Bi } from '@/components/bi';
import { Button, Card, Field, Input, PageHeader } from '@/components/ui';

type Props = {
    /** Code sent: the number and reference it is for. */
    pending: { phone: string; ref: string } | null;
};

/** A requester finds their own request again: reference + the number used, then an SMS code. */
export default function TrackRequest({ pending }: Props) {
    return (
        <div className="mx-auto max-w-md px-4 py-6 md:py-10">
            <Head title="অনুরোধ খুঁজুন" />
            <PageHeader
                width="max-w-md"
                title="আপনার অনুরোধ খুঁজুন"
                en="Track your request"
            />
            {pending ? <CodeStep pending={pending} /> : <FindStep />}
        </div>
    );
}

function FindStep() {
    const form = useForm({ ref: '', phone: '' });
    return (
        <Card className="p-5 md:p-6">
            <p className="mb-4 text-sm text-muted">
                অনুরোধ পাঠানোর পর পাওয়া রেফারেন্স (যেমন EXB-AB12CD) আর যে নম্বর
                দিয়েছিলেন তা লিখুন। নম্বরে একটি কোড যাবে।
                <small lang="en" className="mt-1 block">
                    Enter the reference you got and the number you used. We text
                    a code to that number.
                </small>
            </p>
            <form
                onSubmit={(ev) => {
                    ev.preventDefault();
                    form.post('/track');
                }}
                className="flex flex-col gap-4"
            >
                <Field
                    label="রেফারেন্স"
                    en="Reference"
                    htmlFor="ref"
                    error={form.errors.ref}
                >
                    <Input
                        id="ref"
                        value={form.data.ref}
                        onChange={(ev) =>
                            form.setData('ref', ev.target.value.toUpperCase())
                        }
                        placeholder="EXB-AB12CD"
                        autoCapitalize="characters"
                        autoComplete="off"
                        spellCheck={false}
                        maxLength={20}
                        className="tracking-wider uppercase"
                        required
                    />
                </Field>
                <Field
                    label="মোবাইল"
                    en="Mobile used for the request"
                    htmlFor="phone"
                    error={form.errors.phone}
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
                        required
                    />
                </Field>
                <Button type="submit" size="lg" disabled={form.processing}>
                    <Bi
                        bn="কোড পাঠান"
                        en="Send code"
                        enClassName="text-white/80"
                    />
                </Button>
            </form>
        </Card>
    );
}

function CodeStep({ pending }: { pending: NonNullable<Props['pending']> }) {
    const form = useForm({ code: '' });
    return (
        <Card className="p-5 md:p-6">
            <p className="mb-4 text-sm text-muted">
                <b className="text-ink tabular-nums">{pending.phone}</b> নম্বরে
                কোড পাঠানো হয়েছে। কোড দিলে{' '}
                <b className="text-ink">{pending.ref}</b> অনুরোধটি খুলবে।
            </p>
            <form
                onSubmit={(ev) => {
                    ev.preventDefault();
                    form.post('/track/verify');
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
                        maxLength={6}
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
                        bn="অনুরোধ দেখুন"
                        en="Open my request"
                        enClassName="text-white/80"
                    />
                </Button>
            </form>
            <button
                type="button"
                onClick={() => router.post('/track/cancel')}
                className="mt-4 w-full text-center text-sm font-medium text-forest-700 hover:underline"
            >
                অন্য রেফারেন্স বা নম্বর <small lang="en">Start over</small>
            </button>
        </Card>
    );
}
