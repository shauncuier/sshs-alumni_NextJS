export type User = {
    id: number;
    name: string;
    name_bn: string | null;
    phone: string;
    email: string | null;
    batch: number | null;
    role: 'user' | 'moderator' | 'admin';
    is_member: boolean;
    is_donor: boolean;
};

export type Auth = {
    user: User | null;
};
