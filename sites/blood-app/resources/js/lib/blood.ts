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

/** [Bangla, English, short hint] for each blood component. */
export const COMPONENTS: Record<string, [string, string, string]> = {
    whole: ['পূর্ণ রক্ত', 'Whole blood', 'সাধারণত এটাই'],
    red_cells: ['লোহিত কণিকা', 'Red cells', 'PRBC / প্যাকড সেল'],
    platelets: ['প্লাটিলেট', 'Platelets', 'ডেঙ্গু, ক্যানসার'],
    plasma: ['প্লাজমা', 'Plasma', 'FFP'],
};

/** [Bangla, English, hint] for each urgency. */
export const URGENCIES: Record<string, [string, string, string]> = {
    critical: ['খুব জরুরি', 'Critical', 'কয়েক ঘণ্টার মধ্যে'],
    urgent: ['জরুরি', 'Urgent', 'আজ-কালের মধ্যে'],
    planned: ['পরিকল্পিত', 'Planned', 'অপারেশন বা নির্দিষ্ট তারিখে'],
};

export const REPORT_REASONS: [string, string, string][] = [
    ['fake', 'ভুয়া অনুরোধ মনে হচ্ছে', 'Looks fake'],
    ['money', 'টাকা চাওয়া হয়েছে', 'Asked for money'],
    ['wrong', 'তথ্য ভুল', 'Wrong information'],
    ['abuse', 'খারাপ ব্যবহার', 'Abusive'],
    ['other', 'অন্য কারণ', 'Other'],
];
