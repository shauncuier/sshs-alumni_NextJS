import type { BloodGroup } from '@/types';

export const GROUPS: BloodGroup[] = [
    'A+',
    'A-',
    'B+',
    'B-',
    'O+',
    'O-',
    'AB+',
    'AB-',
];

/** "O-" with a real minus sign. */
export function groupLabel(group: string): string {
    return group.replace('-', '−');
}

/** "০১৭১১" style Bangla digits for numbers shown in Bangla text. */
export function bnDigits(value: number | string): string {
    const digits = '০১২৩৪৫৬৭৮৯';
    return String(value).replace(/\d/g, (d) => digits[Number(d)]);
}

/** Bangladesh numbers get +88; short codes such as 10663 are dialled as they are. */
export function telHref(phone: string): string {
    return phone.startsWith('0') ? `tel:+88${phone}` : `tel:${phone}`;
}
