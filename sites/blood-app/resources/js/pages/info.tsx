import { Head, Link } from '@inertiajs/react';
import { Card, PageHeader } from '@/components/ui';

type Pair = [string, string];
type Item = { 0: string; 1: string; href?: string };
type Page = {
    key: string;
    title: Pair;
    intro: Pair;
    sections: { h: Pair; items: Item[] }[];
    updated?: string;
};

/** About, contact, and terms and privacy: text from App\Support\InfoPages. */
export default function Info({ page }: { page: Page }) {
    return (
        <div className="mx-auto max-w-3xl px-4 py-6 md:py-10">
            <Head title={page.title[0]} />
            <PageHeader
                width="max-w-3xl"
                title={page.title[0]}
                en={page.title[1]}
            />
            <p className="text-lg text-forest-900">{page.intro[0]}</p>
            <p lang="en" className="mt-1 text-sm text-muted">
                {page.intro[1]}
            </p>

            <div className="mt-6 flex flex-col gap-4">
                {page.sections.map((s) => (
                    <Card key={s.h[1]} className="p-5">
                        <h2 className="mb-3 font-bold text-forest-800">
                            {s.h[0]}{' '}
                            <small lang="en" className="font-normal text-muted">
                                {s.h[1]}
                            </small>
                        </h2>
                        <ul className="flex list-disc flex-col gap-2.5 pl-5 marker:text-blood-600">
                            {s.items.map((item) => (
                                <li key={item[1]}>
                                    <ItemText item={item} />
                                </li>
                            ))}
                        </ul>
                    </Card>
                ))}
            </div>

            {page.updated && (
                <p lang="en" className="mt-4 text-xs text-muted">
                    Last updated {page.updated}
                </p>
            )}
        </div>
    );
}

function ItemText({ item }: { item: Item }) {
    const same = item[0] === item[1];
    const text = (
        <>
            {item[0]}
            {!same && (
                <small lang="en" className="block text-xs text-muted">
                    {item[1]}
                </small>
            )}
        </>
    );
    if (!item.href) return <span>{text}</span>;

    const cls =
        'font-medium text-blood-700 underline decoration-blood-200 underline-offset-2 hover:decoration-blood-600';
    if (item.href.startsWith('/')) {
        return (
            <Link href={item.href} className={cls}>
                {text}
            </Link>
        );
    }
    const external = item.href.startsWith('http');
    return (
        <a
            href={item.href}
            className={cls}
            {...(external ? { rel: 'noopener', target: '_blank' } : {})}
        >
            {text}
        </a>
    );
}
