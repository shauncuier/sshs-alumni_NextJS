import { Head, useForm, usePage } from '@inertiajs/react';
import { Table } from '@/components/admin';
import { DistrictSelect } from '@/components/blood';
import {
    Alert,
    Button,
    Card,
    Field,
    PageHeader,
    Textarea,
} from '@/components/ui';
import { GROUPS, groupLabel } from '@/lib/blood';
import { cn } from '@/lib/utils';
import type { DivisionOption } from '@/types';

type Props = {
    districts: DivisionOption[];
    remaining: number;
    costPerPart: number;
    log: {
        id: number;
        to: string;
        purpose: string;
        parts: number;
        status: string;
        at: string;
    }[];
};

export default function Broadcast({ districts, remaining, log }: Props) {
    const preview = usePage().props.flash.preview;
    const form = useForm({
        groups: [] as string[],
        district: '',
        ready_only: true,
        message: '',
        confirm: false,
        expected: null as number | null,
    });
    const toggle = (g: string) =>
        form.setData(
            'groups',
            form.data.groups.includes(g)
                ? form.data.groups.filter((x) => x !== g)
                : [...form.data.groups, g],
        );
    const ascii = /^[\x20-\x7E\n]*$/.test(form.data.message);

    const check = (ev: React.FormEvent) => {
        ev.preventDefault();
        form.transform((d) => ({ ...d, confirm: false, expected: null }));
        form.post('/admin/broadcast', { preserveScroll: true });
    };
    const send = () => {
        if (!preview) return;
        form.transform((d) => ({
            ...d,
            confirm: true,
            expected: preview.count,
        }));
        form.post('/admin/broadcast', {
            preserveScroll: true,
            onSuccess: () => form.reset('message'),
        });
    };

    return (
        <>
            <Head title="এসএমএস · অ্যাডমিন" />
            <PageHeader
                plain
                title="এসএমএস পাঠান"
                en={`Broadcast SMS · ${remaining} left today`}
            />
            <div className="grid gap-5 lg:grid-cols-[1fr_22rem]">
                <Card className="p-5">
                    <form onSubmit={check} className="flex flex-col gap-4">
                        <fieldset>
                            <legend className="mb-2 text-sm font-semibold">
                                গ্রুপ (খালি = সব){' '}
                                <small lang="en">Groups, none = all</small>
                            </legend>
                            <div className="flex flex-wrap gap-1.5">
                                {GROUPS.map((g) => (
                                    <button
                                        key={g}
                                        type="button"
                                        aria-pressed={form.data.groups.includes(
                                            g,
                                        )}
                                        onClick={() => toggle(g)}
                                        className={cn(
                                            'h-11 min-w-12 rounded-full border px-3 font-display text-lg font-bold',
                                            form.data.groups.includes(g)
                                                ? 'border-blood-600 bg-blood-600 text-white'
                                                : 'border-line bg-white',
                                        )}
                                    >
                                        {groupLabel(g)}
                                    </button>
                                ))}
                            </div>
                        </fieldset>
                        <Field label="জেলা" htmlFor="bc-district">
                            <DistrictSelect
                                id="bc-district"
                                districts={districts}
                                value={form.data.district}
                                onChange={(d) => form.setData('district', d)}
                                allLabel="সব জেলা / All"
                            />
                        </Field>
                        <label className="flex items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                className="size-4 accent-forest-700"
                                checked={form.data.ready_only}
                                onChange={(e) =>
                                    form.setData('ready_only', e.target.checked)
                                }
                            />
                            শুধু প্রস্তুত দাতা (১২০ দিন পার)
                        </label>
                        <Field
                            label="বার্তা (ইংরেজি অক্ষরে)"
                            en={`${form.data.message.length}/160 = 1 SMS`}
                            htmlFor="bc-msg"
                            error={form.errors.message}
                            hint={
                                ascii
                                    ? undefined
                                    : 'বাংলা অক্ষর বাদ যাবে — ইংরেজিতে লিখুন'
                            }
                        >
                            <Textarea
                                id="bc-msg"
                                maxLength={300}
                                value={form.data.message}
                                onChange={(e) =>
                                    form.setData('message', e.target.value)
                                }
                                placeholder="ExSabujian Blood: Camp on 16 Dec at Sitakunda. Register: blood.exsabujian.org/camps"
                                required
                            />
                        </Field>
                        <Button
                            type="submit"
                            variant="outline"
                            disabled={form.processing}
                        >
                            কতজন পাবে দেখুন · Check count
                        </Button>
                    </form>
                </Card>
                <div className="flex flex-col gap-4">
                    {preview && (
                        <Card className="p-5">
                            <div className="text-3xl font-bold text-forest-900 tabular-nums">
                                {preview.count}
                            </div>
                            <div className="text-sm text-muted">
                                জন পাবে · {preview.parts} part · ৳{preview.cost}
                            </div>
                            <pre className="mt-3 rounded-control bg-paper p-3 text-xs whitespace-pre-wrap">
                                {preview.text}
                            </pre>
                            {preview.count * preview.parts >
                            preview.remaining ? (
                                <Alert tone="error" className="mt-3">
                                    আজকের সীমা পার হবে ({preview.remaining} বাকি)।
                                </Alert>
                            ) : (
                                <Button
                                    className="mt-3 w-full"
                                    disabled={
                                        form.processing || preview.count === 0
                                    }
                                    onClick={() =>
                                        confirm(
                                            `${preview.count} জনকে পাঠাবেন? ফেরানো যাবে না।`,
                                        ) && send()
                                    }
                                >
                                    পাঠান · Send {preview.count}
                                </Button>
                            )}
                        </Card>
                    )}
                    <Alert>প্রতিটি এসএমএস টাকা খরচ করে। দরকার ছাড়া পাঠাবেন না।</Alert>
                </div>
            </div>
            <h2 className="mt-8 mb-3 font-bold text-forest-900">
                সাম্প্রতিক এসএমএস{' '}
                <small lang="en" className="font-normal">
                    Recent SMS
                </small>
            </h2>
            <Table head={['সময়', 'নম্বর', 'কারণ', 'পার্ট', 'অবস্থা']}>
                {log.map((l) => (
                    <tr key={l.id}>
                        <td className="px-3 py-2 text-xs">{l.at}</td>
                        <td className="px-3 py-2 text-xs tabular-nums">
                            {l.to}
                        </td>
                        <td className="px-3 py-2 text-xs">{l.purpose}</td>
                        <td className="px-3 py-2 text-xs">{l.parts}</td>
                        <td
                            className={cn(
                                'px-3 py-2 text-xs',
                                l.status === 'failed' &&
                                    'font-semibold text-blood-600',
                            )}
                        >
                            {l.status}
                        </td>
                    </tr>
                ))}
            </Table>
        </>
    );
}
