import { Head } from '@inertiajs/react';
import { CheckIcon, InfoIcon, XIcon } from '@/components/icons';
import { ButtonLink, Card, PageHeader } from '@/components/ui';
import { GROUPS, groupLabel } from '@/lib/blood';

const can = [
    ['বয়স ১৮ থেকে ৬০ বছর', 'Age 18 to 60'],
    ['ওজন ৫০ কেজি বা বেশি', 'Weight 50 kg or more'],
    [
        'শেষ রক্তদানের পর ১২০ দিন (৪ মাস) পার হয়েছে',
        '120 days since the last donation',
    ],
    ['সুস্থ বোধ করছেন, আগের রাতে ভালো ঘুম হয়েছে', 'Feeling well and rested'],
    ['রক্তদানের আগে খেয়েছেন ও পানি পান করেছেন', 'Have eaten and had water'],
];
const wait = [
    [
        'জ্বর, সর্দি বা অ্যান্টিবায়োটিক চলছে — সেরে ওঠার ১ সপ্তাহ পর',
        'Fever, cold or antibiotics — 1 week after recovery',
    ],
    [
        'ট্যাটু, পিয়ার্সিং বা অপারেশন — ৬ মাস পর',
        'Tattoo, piercing or surgery — after 6 months',
    ],
    ['গর্ভাবস্থা বা বুকের দুধ খাওয়ানো চলছে', 'Pregnant or breastfeeding'],
    [
        'ম্যালেরিয়া, ডেঙ্গু বা জন্ডিস হয়েছে সম্প্রতি',
        'Recent malaria, dengue or jaundice',
    ],
    [
        'হেপাটাইটিস বি/সি, এইচআইভি বা রক্তবাহিত রোগ থাকলে রক্ত দেবেন না',
        'Never with hepatitis B/C, HIV or blood-borne disease',
    ],
];
const compatible: Record<string, string[]> = {
    'A+': ['A+', 'A-', 'O+', 'O-'],
    'A-': ['A-', 'O-'],
    'B+': ['B+', 'B-', 'O+', 'O-'],
    'B-': ['B-', 'O-'],
    'O+': ['O+', 'O-'],
    'O-': ['O-'],
    'AB+': ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'],
    'AB-': ['A-', 'B-', 'O-', 'AB-'],
};

export default function Eligibility() {
    return (
        <div className="mx-auto max-w-3xl px-4 py-6 md:py-10">
            <Head title="কে রক্ত দিতে পারেন" />
            <PageHeader
                width="max-w-3xl"
                title="কে রক্ত দিতে পারেন?"
                en="Who can give blood?"
            />
            <div className="grid gap-4 md:grid-cols-2">
                <Card className="p-5">
                    <h2 className="mb-3 font-bold text-forest-800">
                        দিতে পারবেন যদি{' '}
                        <small lang="en" className="font-normal">
                            You can give if
                        </small>
                    </h2>
                    <ul className="flex flex-col gap-2.5">
                        {can.map(([bn, en]) => (
                            <li key={en} className="flex gap-2.5">
                                <CheckIcon className="mt-0.5 size-5 shrink-0 text-forest-600" />
                                <span>
                                    {bn}
                                    <small lang="en" className="block text-xs">
                                        {en}
                                    </small>
                                </span>
                            </li>
                        ))}
                    </ul>
                </Card>
                <Card className="p-5">
                    <h2 className="mb-3 font-bold text-blood-700">
                        অপেক্ষা করুন{' '}
                        <small lang="en" className="font-normal">
                            Wait if
                        </small>
                    </h2>
                    <ul className="flex flex-col gap-2.5">
                        {wait.map(([bn, en]) => (
                            <li key={en} className="flex gap-2.5">
                                <XIcon className="mt-0.5 size-5 shrink-0 text-blood-600" />
                                <span>
                                    {bn}
                                    <small lang="en" className="block text-xs">
                                        {en}
                                    </small>
                                </span>
                            </li>
                        ))}
                    </ul>
                </Card>
            </div>
            <Card className="mt-4 overflow-x-auto p-5">
                <h2 className="mb-3 font-bold text-forest-900">
                    কে কাকে দিতে পারেন{' '}
                    <small lang="en" className="font-normal">
                        Who can receive from whom
                    </small>
                </h2>
                <table className="w-full text-sm">
                    <thead>
                        <tr className="text-left text-muted">
                            <th className="py-2 pr-3 font-medium">রোগী</th>
                            <th className="py-2 font-medium">নিতে পারেন</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                        {GROUPS.map((g) => (
                            <tr key={g}>
                                <td className="py-2 pr-3 font-bold text-blood-600">
                                    {groupLabel(g)}
                                </td>
                                <td className="py-2">
                                    {compatible[g].map(groupLabel).join(', ')}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </Card>
            <p className="mt-4 flex gap-2 text-sm text-muted">
                <InfoIcon className="size-5 shrink-0" /> শেষ সিদ্ধান্ত নেন ব্লাড
                ব্যাংকের চিকিৎসক। সন্দেহ থাকলে তাঁদের জিজ্ঞেস করুন।
            </p>
            <div className="mt-6 flex justify-center">
                <ButtonLink href="/join" size="lg">
                    রক্তদাতা হোন
                </ButtonLink>
            </div>
        </div>
    );
}
