import { Head, Link } from '@inertiajs/react';
import { PrinterIcon } from '@/components/icons';
import { Button, buttonClass } from '@/components/ui';
import { bnDigits, groupLabel } from '@/lib/blood';

type Props = {
    name: string;
    name_bn: string | null;
    batch: number | null;
    group: string | null;
    date: string;
    place: string | null;
    number: number;
    serial: string;
};

export default function Certificate(p: Props) {
    return (
        <div className="mx-auto max-w-3xl px-4 py-6">
            <Head title="রক্তদান সনদ" />
            <div className="mb-4 flex gap-2 print:hidden">
                <Link href="/me" className={buttonClass('outline')}>
                    ← ফিরে যান
                </Link>
                <Button onClick={() => window.print()}>
                    <PrinterIcon className="size-5" /> প্রিন্ট / PDF
                </Button>
            </div>
            <article className="certificate relative aspect-[1.414] overflow-hidden rounded-card border-8 border-double border-forest-900 bg-white p-8 text-center shadow-card md:p-12">
                <div className="absolute inset-x-0 top-0 h-3 bg-amber-brand" />
                <p className="text-sm font-semibold tracking-widest text-forest-700 uppercase">
                    প্রাক্তন সবুজিয়ান পরিষদ · Praktan Sabujian Parishad
                </p>
                <h1 className="mt-4 text-3xl font-bold text-blood-600 md:text-4xl">
                    রক্তদান সনদ
                </h1>
                <p
                    lang="en"
                    className="text-sm tracking-[0.3em] text-muted uppercase"
                >
                    Certificate of Blood Donation
                </p>
                <p className="mt-8 text-muted">এই সনদ দেওয়া হলো</p>
                <p className="mt-2 text-3xl font-bold text-forest-900">
                    {p.name_bn || p.name}
                </p>
                {p.name_bn && (
                    <p lang="en" className="text-lg text-forest-700">
                        {p.name}
                    </p>
                )}
                <p className="mx-auto mt-6 max-w-lg leading-relaxed">
                    {p.batch && <>এসএসসি {bnDigits(p.batch)} ব্যাচ, </>}রক্তের গ্রুপ{' '}
                    <b>{p.group ? groupLabel(p.group) : ''}</b>, {p.date} তারিখে
                    {p.place ? ` ${p.place}-এ ` : ' '}স্বেচ্ছায় রক্ত দিয়ে একটি জীবন
                    বাঁচাতে সাহায্য করেছেন। এটি তাঁর {bnDigits(p.number)} নম্বর রক্তদান।
                </p>
                <p
                    lang="en"
                    className="mx-auto mt-2 max-w-lg text-sm text-muted"
                >
                    for voluntarily donating blood on {p.date} — donation number{' '}
                    {p.number}. Thank you for saving a life.
                </p>
                <div className="mt-10 flex items-end justify-between text-xs text-muted">
                    <span>নং {p.serial}</span>
                    <span className="border-t border-ink px-8 pt-1">
                        সাধারণ সম্পাদক
                    </span>
                </div>
            </article>
        </div>
    );
}
