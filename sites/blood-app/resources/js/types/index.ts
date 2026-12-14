export type * from './auth';

export type BloodGroup =
    | 'A+'
    | 'A-'
    | 'B+'
    | 'B-'
    | 'O+'
    | 'O-'
    | 'AB+'
    | 'AB-';

export type DistrictOption = { slug: string; bn: string; en: string };
export type DivisionOption = { division: string; districts: DistrictOption[] };

export type DonorCard = {
    id: number;
    name: string;
    name_bn: string | null;
    batch: number | null;
    group: BloodGroup;
    place: string;
    is_member: boolean;
    ready: boolean;
    next_date: string | null;
    donations: number;
};

export type RequestStatus =
    | 'open'
    | 'matched'
    | 'fulfilled'
    | 'closed'
    | 'expired'
    | 'cancelled';

export type RequestComponent = 'whole' | 'red_cells' | 'platelets' | 'plasma';
export type RequestUrgency = 'critical' | 'urgent' | 'planned';

export type RequestCard = {
    code: string;
    /** EXB-AB12CD, the reference people read out. */
    ref: string;
    component: RequestComponent;
    urgency: RequestUrgency;
    group: BloodGroup;
    units: number;
    units_received: number;
    hospital: string;
    district: string;
    district_name: string;
    needed_by: string;
    needed_by_label: string;
    urgent: boolean;
    status: RequestStatus;
    responders: number;
    created_ago: string;
    targeted: boolean;
};

export type Paginated<T> = {
    data: T[];
    current_page: number;
    last_page: number;
    total: number;
    prev_page_url: string | null;
    next_page_url: string | null;
};
