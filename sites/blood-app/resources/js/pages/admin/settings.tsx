import { Head, useForm } from '@inertiajs/react';
import {
    Alert,
    Button,
    Card,
    Field,
    Input,
    PageHeader,
    Textarea,
} from '@/components/ui';

type Props = {
    values: {
        sms_per_request: string;
        sms_daily_cap: string;
        escalate_after_minutes: string;
        banner: string;
    };
    smsMode: string;
};

export default function Settings({ values, smsMode }: Props) {
    const form = useForm(values);
    const e = form.errors;
    return (
        <>
            <Head title="সেটিংস · অ্যাডমিন" />
            <PageHeader plain title="সেটিংস" en="Settings" />
            {smsMode !== 'live' && (
                <Alert tone="warning" className="mb-4">
                    SMS mode: <b>{smsMode}</b> — কোনো আসল এসএমএস যাচ্ছে না।
                </Alert>
            )}
            <Card className="max-w-xl p-5">
                <form
                    onSubmit={(ev) => {
                        ev.preventDefault();
                        form.put('/admin/settings', { preserveScroll: true });
                    }}
                    className="flex flex-col gap-4"
                >
                    <Field
                        label="প্রতি অনুরোধে এসএমএস"
                        en="Donors texted per round"
                        htmlFor="s-per"
                        error={e.sms_per_request}
                    >
                        <Input
                            id="s-per"
                            inputMode="numeric"
                            value={form.data.sms_per_request}
                            onChange={(x) =>
                                form.setData('sms_per_request', x.target.value)
                            }
                        />
                    </Field>
                    <Field
                        label="দৈনিক এসএমএস সীমা"
                        en="Daily SMS cap (login codes not counted)"
                        htmlFor="s-cap"
                        error={e.sms_daily_cap}
                    >
                        <Input
                            id="s-cap"
                            inputMode="numeric"
                            value={form.data.sms_daily_cap}
                            onChange={(x) =>
                                form.setData('sms_daily_cap', x.target.value)
                            }
                        />
                    </Field>
                    <Field
                        label="সাড়া না পেলে কত মিনিট পর আরও দাতা"
                        en="Minutes before texting more donors"
                        htmlFor="s-esc"
                        error={e.escalate_after_minutes}
                    >
                        <Input
                            id="s-esc"
                            inputMode="numeric"
                            value={form.data.escalate_after_minutes}
                            onChange={(x) =>
                                form.setData(
                                    'escalate_after_minutes',
                                    x.target.value,
                                )
                            }
                        />
                    </Field>
                    <Field
                        label="সাইট ব্যানার"
                        en="Banner shown on every page (empty = none)"
                        htmlFor="s-banner"
                        error={e.banner}
                    >
                        <Textarea
                            id="s-banner"
                            maxLength={300}
                            value={form.data.banner}
                            onChange={(x) =>
                                form.setData('banner', x.target.value)
                            }
                        />
                    </Field>
                    <Button type="submit" disabled={form.processing}>
                        সংরক্ষণ
                    </Button>
                </form>
            </Card>
        </>
    );
}
