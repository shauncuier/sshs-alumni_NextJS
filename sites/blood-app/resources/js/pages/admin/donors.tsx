import { Head, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { FilterTabs, SmallBtn, Table, act } from '@/components/admin';
import { GroupBadge } from '@/components/blood';
import { Pager } from '@/components/cards';
import { Input, PageHeader, Pill, Select } from '@/components/ui';
import { GROUPS, bnDigits, groupLabel, telHref } from '@/lib/blood';
import type { Paginated } from '@/types';

type Row = {
    id: number;
    name: string;
    phone: string;
    email: string | null;
    batch: number | null;
    source: string;
    role: string;
    group: string | null;
    place: string | null;
    verified: boolean;
    available: boolean;
    opted_out: boolean;
    member_active: boolean;
    ready: boolean;
    last_donated: string | null;
    donations: number;
    joined: string;
};
type Props = {
    filters: { show: string; group: string | null; q: string };
    donors: Paginated<Row>;
    counts: { pending: number };
};

export default function AdminDonors({ filters, donors, counts }: Props) {
    const me = usePage().props.auth.user!;
    const [q, setQ] = useState(filters.q);
    const go = (next: Partial<Props['filters']>) =>
        router.get('/admin/donors', { ...filters, q, ...next } as never, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    const url = (id: number) => `/admin/donors/${id}`;

    return (
        <>
            <Head title="রক্তদাতা · অ্যাডমিন" />
            <PageHeader plain title="রক্তদাতা" en={`Donors · ${donors.total}`} />
            <div className="mb-4 flex flex-wrap gap-2">
                <FilterTabs
                    value={filters.show}
                    onChange={(show) => go({ show })}
                    options={[
                        ['all', 'সব'],
                        ['pending', `যাচাই বাকি (${counts.pending})`],
                        ['members', 'সদস্য'],
                        ['signups', 'অতিথি'],
                        ['paused', 'বিরতি'],
                        ['out', 'বাদ'],
                        ...(me.role === 'admin'
                            ? ([['staff', 'স্টাফ']] as [string, string][])
                            : []),
                    ]}
                />
                <Select
                    className="h-11 w-28"
                    value={filters.group ?? ''}
                    onChange={(e) => go({ group: e.target.value || null })}
                    aria-label="Group"
                >
                    <option value="">গ্রুপ</option>
                    {GROUPS.map((g) => (
                        <option key={g} value={g}>
                            {groupLabel(g)}
                        </option>
                    ))}
                </Select>
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        go({ q });
                    }}
                    className="min-w-48 flex-1"
                >
                    <Input
                        type="search"
                        className="h-11"
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        placeholder="নাম, ফোন, ব্যাচ…"
                        aria-label="Search"
                    />
                </form>
            </div>
            <Table head={['', 'নাম', 'ফোন', 'এলাকা', 'রক্তদান', 'অবস্থা', '']}>
                {donors.data.map((d) => (
                    <tr key={d.id} className="align-top">
                        <td className="px-3 py-2.5">
                            {d.group && (
                                <GroupBadge
                                    group={d.group}
                                    size="sm"
                                    muted={!d.ready}
                                />
                            )}
                        </td>
                        <td className="px-3 py-2.5">
                            <div className="font-semibold">{d.name}</div>
                            <div className="text-xs text-muted">
                                {d.batch && <>SSC {d.batch} · </>}
                                {d.source === 'member'
                                    ? 'সদস্য'
                                    : 'অতিথি'} ·{' '}
                                {d.joined}
                                {d.role !== 'user' && (
                                    <Pill className="ml-1 bg-amber-soft">
                                        {d.role}
                                    </Pill>
                                )}
                            </div>
                        </td>
                        <td className="px-3 py-2.5 text-xs">
                            <a
                                href={telHref(d.phone)}
                                className="text-forest-700 tabular-nums"
                            >
                                {d.phone}
                            </a>
                            {d.email && (
                                <div className="text-muted">{d.email}</div>
                            )}
                        </td>
                        <td className="px-3 py-2.5 text-xs">{d.place}</td>
                        <td className="px-3 py-2.5 text-xs">
                            {bnDigits(d.donations)} বার
                            {d.last_donated && (
                                <div className="text-muted">
                                    {d.last_donated}
                                </div>
                            )}
                        </td>
                        <td className="px-3 py-2.5">
                            <div className="flex flex-wrap gap-1">
                                {!d.verified && (
                                    <Pill className="bg-amber-soft">
                                        যাচাই বাকি
                                    </Pill>
                                )}
                                {d.opted_out && (
                                    <Pill className="bg-paper text-muted">
                                        বাদ
                                    </Pill>
                                )}
                                {!d.member_active && (
                                    <Pill className="bg-paper text-muted">
                                        সদস্যপদ নেই
                                    </Pill>
                                )}
                                {!d.available && (
                                    <Pill className="bg-paper text-muted">
                                        বিরতি
                                    </Pill>
                                )}
                                {d.ready && (
                                    <Pill className="bg-forest-50 text-forest-700">
                                        প্রস্তুত
                                    </Pill>
                                )}
                            </div>
                        </td>
                        <td className="px-3 py-2.5">
                            <div className="flex flex-wrap gap-1">
                                {d.group &&
                                    (d.verified ? (
                                        <SmallBtn
                                            onClick={() =>
                                                act(url(d.id), {
                                                    action: 'unverify',
                                                })
                                            }
                                        >
                                            যাচাই তুলুন
                                        </SmallBtn>
                                    ) : (
                                        <SmallBtn
                                            className="border-forest-600 text-forest-700"
                                            onClick={() =>
                                                act(url(d.id), {
                                                    action: 'verify',
                                                })
                                            }
                                        >
                                            ✓ যাচাই
                                        </SmallBtn>
                                    ))}
                                {d.group &&
                                    (d.available ? (
                                        <SmallBtn
                                            onClick={() =>
                                                act(url(d.id), {
                                                    action: 'pause',
                                                })
                                            }
                                        >
                                            বিরতি
                                        </SmallBtn>
                                    ) : (
                                        <SmallBtn
                                            onClick={() =>
                                                act(url(d.id), {
                                                    action: 'resume',
                                                })
                                            }
                                        >
                                            চালু
                                        </SmallBtn>
                                    ))}
                                {d.group &&
                                    (d.opted_out ? (
                                        <SmallBtn
                                            onClick={() =>
                                                act(url(d.id), {
                                                    action: 'restore',
                                                })
                                            }
                                        >
                                            ফেরত
                                        </SmallBtn>
                                    ) : (
                                        <SmallBtn
                                            className="text-blood-600"
                                            onClick={() =>
                                                act(
                                                    url(d.id),
                                                    { action: 'remove' },
                                                    `${d.name}-কে তালিকা থেকে বাদ দেবেন?`,
                                                )
                                            }
                                        >
                                            বাদ
                                        </SmallBtn>
                                    ))}
                                {d.group && (
                                    <SmallBtn
                                        onClick={() => {
                                            const date = prompt(
                                                'রক্তদানের তারিখ (YYYY-MM-DD)',
                                                new Date()
                                                    .toISOString()
                                                    .slice(0, 10),
                                            );
                                            if (date)
                                                act(url(d.id), {
                                                    action: 'donation',
                                                    donated_on: date,
                                                });
                                        }}
                                    >
                                        + রক্তদান
                                    </SmallBtn>
                                )}
                                {me.role === 'admin' && d.id !== me.id && (
                                    <select
                                        aria-label="Role"
                                        value={d.role}
                                        onChange={(e) =>
                                            act(
                                                url(d.id),
                                                {
                                                    action: 'role',
                                                    role: e.target.value,
                                                },
                                                `ভূমিকা "${e.target.value}" করবেন?`,
                                            )
                                        }
                                        className="rounded-control border border-line px-1 py-1 text-xs"
                                    >
                                        <option value="user">user</option>
                                        <option value="moderator">
                                            moderator
                                        </option>
                                        <option value="admin">admin</option>
                                    </select>
                                )}
                            </div>
                        </td>
                    </tr>
                ))}
            </Table>
            <Pager
                prev={donors.prev_page_url}
                next={donors.next_page_url}
                current={donors.current_page}
                last={donors.last_page}
            />
        </>
    );
}
