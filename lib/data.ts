import type { ProofSummary } from "@/lib/members/proof-types";

export interface AlumniMember {
  id: string;
  /** The profile's readable address (lib/members/slug.ts); links fall back to the id. */
  slug?: string | null;
  fullName: string;
  sscBatch: number;
  graduationYear: number;
  rollNumber?: string;
  profession: string;
  company: string;
  industry: string;
  locationCity: string;
  locationCountry: string;
  bio: string;
  avatarUrl: string;
  coverUrl?: string;
  isVerified: boolean;
  phone?: string;
  email: string;
  skills: string[];
  socialLinks?: {
    linkedin?: string;
    facebook?: string;
    github?: string;
    website?: string;
  };
  schoolMemories?: string;
  contributions?: string;
  connectionCount: number;
}

export interface BatchInfo {
  year: number;
  name: string;
  tagline: string;
  totalAlumni: number;
  classRepresentative: string;
  representativePhone: string;
  reunionDate?: string;
  /** YYYY-MM-DD, for editing the reunion date. */
  reunionDateIso?: string;
  coverImage: string;
  description: string;
}

export interface EventItem {
  id: string;
  title: string;
  category: "REUNION" | "SPORTS" | "WEBINAR" | "CULTURAL" | "COMMUNITY";
  date: string;
  /** The date is not fixed yet; shown as approximate (lib/events/date-label.ts). */
  dateTentative?: boolean;
  time: string;
  venue: string;
  locationCity: string;
  organizer: string;
  bannerImage: string;
  maxAttendees: number;
  attendeesCount: number;
  description: string;
  isRegistrationOpen: boolean;
  agenda?: { time: string; activity: string }[];
  isMegaEvent?: boolean;
  subtitle?: string;
  registrationFee?: string;
  registrationDeadline?: string;
  guestOfHonor?: string;
  packages?: { name: string; price: string; description: string; includes: string[]; isPopular?: boolean }[];
  highlights?: string[];
  souvenirDetails?: string;
  slug?: string;
  isMembershipEvent?: boolean;
  placesLeft?: number;
  closedMessage?: string | null;
}

export interface AlumniStoryItem {
  id: string;
  title: string;
  authorName: string;
  batchYear: number;
  profession: string;
  currentOrganization: string;
  coverImage: string;
  summary: string;
  fullStory: string;
  quote: string;
  publishedDate: string;
  /** ISO timestamps (structured data); the display date is `publishedDate`. */
  publishedAt?: string;
  updatedAt?: string;
  readTime: string;
}

export interface AchievementItem {
  id: string;
  recipientName: string;
  batchYear: number;
  category: "Entrepreneurs" | "Doctors" | "Engineers" | "Researchers" | "Government Officers" | "Educators" | "Artists" | "Business Leaders";
  title: string;
  organization: string;
  description: string;
  photoUrl: string;
  yearAwarded: number;
}

export interface GalleryPhotoItem {
  id: string;
  albumCategory: "School Memories" | "Old Campus" | "Reunions" | "Sports" | "Cultural Events" | "Teachers";
  title: string;
  imageUrl: string;
  /** Smaller image for grids; imageUrl is the full-size one for the lightbox. */
  thumbUrl?: string;
  year?: number;
  caption: string;
  submittedBy: string;
}

export interface DonationCampaignItem {
  id: string;
  title: string;
  category: "Scholarship" | "STEM Lab" | "Library" | "Emergency Aid" | "Campus Development" | "Reunion" | "Sports" | "Cultural Program";
  description: string;
  goalAmount: number;
  raisedAmount: number;
  donorCount: number;
  bannerImage: string;
  /** Days until the end date; null when the campaign has no end date. */
  daysLeft: number | null;
  featured: boolean;
}

export interface PostItem {
  id: string;
  author: {
    name: string;
    avatar: string;
    batch: number;
    profession: string;
    isVerified: boolean;
  };
  timestamp: string;
  content: string;
  images?: string[];
  likesCount: number;
  commentsCount: number;
  batchTag?: number;
  isLiked?: boolean;
  /** Set for posts from the database (lib/feed.ts). */
  authorId?: string;
  profileId?: string | null;
  profileSlug?: string | null;
  /** The viewer may delete this post (its author, or a moderator). */
  canDelete?: boolean;
  /** The viewer may change this post's text (its author, or a moderator). */
  canEdit?: boolean;
  /** When the text was last changed ("3 min ago"), or null if never edited. */
  editedAt?: string | null;
}

export interface NewsItem {
  id: string;
  title: string;
  category: "School News" | "Alumni News" | "Events" | "Announcements";
  excerpt: string;
  content: string;
  featuredImage: string;
  date: string;
  /** ISO timestamps (structured data); the display date is `date`. */
  publishedAt?: string;
  updatedAt?: string;
  author: string;
}

export interface VerificationRequestItem {
  id: string;
  /** The member's account (for admin actions such as replacing the photo). */
  userId?: string;
  fullName: string;
  /** The name in Bangla; empty when not given. */
  fullNameBn?: string;
  email: string;
  phone: string;
  /** The number was proved by SMS code (false: typed while codes were off). */
  phoneVerified?: boolean;
  sscBatch: number;
  rollNumber: string;
  profession: string;
  /** "Designation at Company", either part may be missing. */
  work?: string;
  /** Present address (committee only). */
  address?: string;
  location: string;
  documentType: string;
  documentUrl: string;
  submittedAt: string;
  status: "PENDING" | "VERIFIED" | "REJECTED";
  /** Who approved or rejected it, and when (decided requests only). */
  reviewedBy?: string | null;
  decidedAt?: string | null;
  awaitingPayment?: boolean;
  paymentStatus?: "PENDING_PAYMENT" | "CONFIRMED" | "CANCELLED" | string | null;
  membershipEventId?: string | null;
  membershipEventSlug?: string | null;
  registrationId?: string | null;
  paymentMethod?: string | null;
  transactionId?: string | null;
  totalFee?: number | null;
  donationAmount?: number | null;
  /** Bangla QR: last 4 digits and time the member gave, and the SMS TrxID once confirmed. */
  payerAccountLast4?: string | null;
  payerPaidAt?: string | null;
  merchantTrxId?: string | null;
  paymentReceiptUrl?: string | null;
  avatarUrl?: string;
  avatarOriginalUrl?: string | null;
  hasValidPhoto?: boolean;
  /** Proof of study uploaded when joining (admin queue only). */
  proof?: ProofSummary | null;
}

// -----------------------------------------------------------------
// Official Institution Profile: Sabuj Shikshayatan Govt High School
// -----------------------------------------------------------------

export const schoolInfo = {
  name: "Sabuj Shikshayatan Government High School",
  shortName: "SSGHS",
  bengaliName: "সবুজ শিক্ষায়তন সরকারি উচ্চ বিদ্যালয়",
  established: 1976,
  eiin: "105070",
  location: "South Sonaichhari, Sitakunda, Chattogram, Bangladesh",
  board: "Board of Intermediate and Secondary Education, Chattogram",
  email: "info@sabujsghs.edu.bd",
  /** The alumni association's own mailbox: contact details, replies to site emails. */
  associationEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "info@exsabujian.org",
  /** The school's own phone number. */
  phone: "+880 1745-950025",
  website: "https://sabujsghs.edu.bd/",
  /** The school's Facebook page and the alumni association's Facebook group. */
  facebookPage: "https://www.facebook.com/ssghschool",
  facebookGroup: "https://www.facebook.com/groups/sshsalumniassociation",
  /** The alumni association's YouTube channel (the jubilee promo and the registration guide). */
  youtubeChannel: "https://www.youtube.com/@PraktanSabujianParishad",
  /** The association's blood donor site (separate Laravel app, sites/blood-app). */
  bloodSite: "https://blood.exsabujian.org",
  tagline: "Connecting Generations, Preserving Heritage, Shaping the Future",
  motto: "Knowledge, Character, and National Dedication",
};

/** The earliest SSC batch the site accepts: the school's first SSC batch sat the exam in 1989. */
export const FIRST_SSC_BATCH = 1989;
