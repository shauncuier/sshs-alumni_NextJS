/* Small inline icons (stroke = currentColor), so no icon font or outside requests. */
type P = React.SVGProps<SVGSVGElement>;
const base = (props: P) => ({
    width: 24,
    height: 24,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    ...props,
});

export const DropIcon = (p: P) => (
    <svg {...base(p)}>
        <path d="M12 2.7C9 7 5.5 10.6 5.5 14.5a6.5 6.5 0 0 0 13 0C18.5 10.6 15 7 12 2.7z" />
    </svg>
);
export const DropPlusIcon = (p: P) => (
    <svg {...base(p)}>
        <path d="M12 2.7C9 7 5.5 10.6 5.5 14.5a6.5 6.5 0 0 0 13 0C18.5 10.6 15 7 12 2.7z" />
        <path d="M12 11v6M9 14h6" />
    </svg>
);
export const SearchIcon = (p: P) => (
    <svg {...base(p)}>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
    </svg>
);
export const HeartIcon = (p: P) => (
    <svg {...base(p)}>
        <path d="M12 20s-7-4.4-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.6-9 9-9 9z" />
    </svg>
);
export const UserIcon = (p: P) => (
    <svg {...base(p)}>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21a8 8 0 0 1 16 0" />
    </svg>
);
export const PhoneIcon = (p: P) => (
    <svg {...base(p)}>
        <path d="M5 3h3l2 5-2.5 1.5a11 11 0 0 0 7 7L16 14l5 2v3a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z" />
    </svg>
);
export const MapPinIcon = (p: P) => (
    <svg {...base(p)}>
        <path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z" />
        <circle cx="12" cy="9" r="2.5" />
    </svg>
);
export const CalendarIcon = (p: P) => (
    <svg {...base(p)}>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 11h18" />
    </svg>
);
export const ClockIcon = (p: P) => (
    <svg {...base(p)}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
    </svg>
);
export const BuildingIcon = (p: P) => (
    <svg {...base(p)}>
        <path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h2a2 2 0 0 1 2 2v10M3 21h18M8 7h4M8 11h4M8 15h4" />
    </svg>
);
export const TentIcon = (p: P) => (
    <svg {...base(p)}>
        <path d="M3 20 12 4l9 16H3zM12 4v16M9 20l3-5 3 5" />
    </svg>
);
export const ListIcon = (p: P) => (
    <svg {...base(p)}>
        <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
    </svg>
);
export const CheckIcon = (p: P) => (
    <svg {...base(p)}>
        <path d="m5 12 5 5L20 7" />
    </svg>
);
export const XIcon = (p: P) => (
    <svg {...base(p)}>
        <path d="M18 6 6 18M6 6l12 12" />
    </svg>
);
export const ChevronRightIcon = (p: P) => (
    <svg {...base(p)}>
        <path d="m9 6 6 6-6 6" />
    </svg>
);
export const ChevronLeftIcon = (p: P) => (
    <svg {...base(p)}>
        <path d="m15 6-6 6 6 6" />
    </svg>
);
export const ShieldIcon = (p: P) => (
    <svg {...base(p)}>
        <path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3z" />
    </svg>
);
export const ChartIcon = (p: P) => (
    <svg {...base(p)}>
        <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    </svg>
);
export const SettingsIcon = (p: P) => (
    <svg {...base(p)}>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.6 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.6-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </svg>
);
export const MessageIcon = (p: P) => (
    <svg {...base(p)}>
        <path d="M21 12a8 8 0 0 1-11.7 7.1L4 20l1-4.5A8 8 0 1 1 21 12z" />
    </svg>
);
export const MailIcon = (p: P) => (
    <svg {...base(p)}>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="m3 7 9 6 9-6" />
    </svg>
);
export const AwardIcon = (p: P) => (
    <svg {...base(p)}>
        <circle cx="12" cy="9" r="6" />
        <path d="M8.5 14 7 22l5-3 5 3-1.5-8" />
    </svg>
);
export const LogOutIcon = (p: P) => (
    <svg {...base(p)}>
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
    </svg>
);
export const MenuIcon = (p: P) => (
    <svg {...base(p)}>
        <path d="M3 6h18M3 12h18M3 18h18" />
    </svg>
);
export const InfoIcon = (p: P) => (
    <svg {...base(p)}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5M12 8h.01" />
    </svg>
);
export const PrinterIcon = (p: P) => (
    <svg {...base(p)}>
        <path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v7H6z" />
    </svg>
);
export const DownloadIcon = (p: P) => (
    <svg {...base(p)}>
        <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />
    </svg>
);
export const PauseIcon = (p: P) => (
    <svg {...base(p)}>
        <circle cx="12" cy="12" r="9" />
        <path d="M10 9v6M14 9v6" />
    </svg>
);
