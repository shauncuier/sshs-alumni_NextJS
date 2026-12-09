import { Head } from '@inertiajs/react';
import { Table } from '@/components/admin';
import { PageHeader } from '@/components/ui';

type Entry = {
    id: number;
    who: string;
    action: string;
    subject: string | null;
    details: Record<string, unknown> | null;
    at: string;
};

export default function Audit({ entries }: { entries: Entry[] }) {
    return (
        <>
            <Head title="লগ · অ্যাডমিন" />
            <PageHeader title="অডিট লগ" en="Who changed what — last 200" />
            <Table head={['সময়', 'কে', 'কাজ', 'কিসে', 'বিস্তারিত']}>
                {entries.map((a) => (
                    <tr key={a.id}>
                        <td className="px-3 py-2 text-xs whitespace-nowrap">
                            {a.at}
                        </td>
                        <td className="px-3 py-2 text-xs">{a.who}</td>
                        <td className="px-3 py-2 font-mono text-xs">
                            {a.action}
                        </td>
                        <td className="px-3 py-2 text-xs">{a.subject}</td>
                        <td className="px-3 py-2 font-mono text-[0.7rem] break-all text-muted">
                            {a.details ? JSON.stringify(a.details) : ''}
                        </td>
                    </tr>
                ))}
            </Table>
        </>
    );
}
