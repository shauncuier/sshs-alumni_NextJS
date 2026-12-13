import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import StatCounter from "@/components/shared/StatCounter";
import AlumniCard from "@/components/alumni/AlumniCard";
import BatchCard from "@/components/batches/BatchCard";
import EventCard from "@/components/events/EventCard";
import StoryCard from "@/components/stories/StoryCard";
import { getMembershipEvent, listPublicEvents } from "@/lib/events/service";
import { latestPublishedPhotos } from "@/lib/gallery";
import { listPublishedStories } from "@/lib/stories";
import { listPublishedAchievements } from "@/lib/achievements";
import { listOpenCampaigns } from "@/lib/campaigns";
import { listPublishedNews } from "@/lib/news";
import { listOpenJobs } from "@/lib/jobs";
import { listApprovedMentors } from "@/lib/mentorship";
import { listBatches } from "@/lib/batches";
import { findPresident, getCurrentCommittee, getPresidentMessage, type PresidentMessage } from "@/lib/committee";
import { listActiveNotices, PRIORITY_BADGE } from "@/lib/notices";
import { ASSOCIATION_AIMS } from "@/lib/association-aims";
import { getFeaturedSponsor } from "@/lib/sponsors";
import { PERSON_PLACEHOLDER } from "@/components/shared/PersonCard";
import { formatTaka } from "@/lib/events/pricing";
import { formatDate } from "@/lib/utils";
import { eventDateShort } from "@/lib/events/date-label";
import prisma from "@/lib/prisma";
import { schoolInfo, type AlumniMember } from "@/lib/data";
import { ArrowRight, Briefcase, CalendarDays, Droplet, GraduationCap, Heart, MapPin, Megaphone, Newspaper, Quote, Sparkles, Target, Users } from "lucide-react";
import { eventJsonLd, pageMetadata, schoolJsonLd, shareCard } from "@/lib/seo";
import JsonLd from "@/components/shared/JsonLd";
import { avatarAt } from "@/lib/avatar";
import { shownAvatar } from "@/lib/members/photo-privacy";
import Picture from "@/components/shared/Picture";
import PersonTile from "@/components/school/PersonTile";
import { SCHOOL_STORY_TEASER } from "@/lib/school-history";
import { getHomeTribute } from "@/lib/teachers";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { lastGood } from "@/lib/last-good";
import { isDbUnavailable } from "@/lib/db-errors";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  path: "/",
  image: shareCard("home"),
  title: "প্রাক্তন সবুজিয়ান পরিষদ, Sitakunda",
  absoluteTitle: true,
  description:
    "Alumni association of Sabuj Shikshayatan Government High School (সবুজ শিক্ষায়তন), Sitakunda: find batchmates, join the Golden Jubilee 2026 and give back to the school.",
});

/**
 * A section that fails for another reason (a bug) shows its empty state, as before; a
 * database outage is passed on so the whole page falls back to its last good copy
 * instead of saving an empty one.
 */
function section<T>(promise: Promise<T>, empty: T): Promise<T> {
  return promise.catch((err) => {
    if (isDbUnavailable(err)) throw err;
    console.error("[home] A section failed to load:", err);
    return empty;
  });
}

const NO_PRESIDENT_MESSAGE: PresidentMessage = { message: "", updatedAt: null, updatedBy: null };

async function loadHomeData() {
  // Members the public directory lists: verified profiles of accounts that are not disabled.
  const listed = { verificationStatus: "VERIFIED" as const, user: { disabledAt: null } };
  const [
    sponsor,
    tribute,
    verifiedCount,
    countries,
    professions,
    recentProfiles,
    batches,
    campaigns,
    stories,
    achievements,
    photos,
    events,
    membershipEvent,
    news,
    jobs,
    mentors,
    committee,
    presidentMessage,
    notices,
  ] = await Promise.all([
    section(getFeaturedSponsor(), null),
    section(getHomeTribute(), []),
    section(prisma.alumniProfile.count({ where: listed }), 0),
    section(prisma.alumniProfile.groupBy({ by: ["locationCountry"], where: { ...listed, locationCountry: { not: "" } } }), []),
    section(prisma.alumniProfile.groupBy({ by: ["profession"], where: { ...listed, profession: { not: "" } } }), []),
    section(prisma.alumniProfile.findMany({ where: listed, take: 4, orderBy: { createdAt: "desc" }, include: { user: { select: { email: true } } } }), []),
    section(listBatches(), []),
    section(listOpenCampaigns(), []),
    section(listPublishedStories(2), []),
    section(listPublishedAchievements(3), []),
    section(latestPublishedPhotos(4), []),
    section(listPublicEvents(), []),
    section(getMembershipEvent(), null),
    section(listPublishedNews(3), []),
    section(listOpenJobs(), []),
    section(listApprovedMentors(), []),
    section(getCurrentCommittee(), null),
    section(getPresidentMessage(), NO_PRESIDENT_MESSAGE),
    section(listActiveNotices(3), []),
  ]);

  // Only what the page shows is kept (and saved): no hidden phone numbers or addresses.
  const recentMembers: AlumniMember[] = recentProfiles.map((p) => ({
    id: p.id,
    slug: p.slug,
    fullName: p.fullName,
    sscBatch: p.sscBatch,
    graduationYear: p.graduationYear || p.sscBatch,
    profession: p.profession,
    company: p.company ?? "",
    industry: p.industry ?? "",
    locationCity: p.locationCity,
    locationCountry: p.locationCountry,
    bio: p.bio ?? "",
    avatarUrl: avatarAt(shownAvatar(p.avatarUrl, p), 48, p.fullName),
    isVerified: true,
    phone: p.isPhonePublic ? p.phone || undefined : undefined,
    email: p.isEmailPublic ? p.user.email : "",
    skills: Array.isArray(p.skills) ? (p.skills as string[]) : [],
    connectionCount: 0,
  }));

  return {
    sponsor,
    tribute,
    verifiedCount,
    countries,
    professions,
    recentMembers,
    batches,
    campaigns,
    stories,
    achievements,
    photos,
    events,
    membershipEvent,
    news,
    jobs,
    mentors,
    committee,
    presidentMessage,
    notices,
  };
}

type HomeData = Awaited<ReturnType<typeof loadHomeData>>;

const EMPTY_HOME: HomeData = {
  sponsor: null,
  tribute: [],
  verifiedCount: 0,
  countries: [],
  professions: [],
  recentMembers: [],
  batches: [],
  campaigns: [],
  stories: [],
  achievements: [],
  photos: [],
  events: [],
  membershipEvent: null,
  news: [],
  jobs: [],
  mentors: [],
  committee: null,
  presidentMessage: NO_PRESIDENT_MESSAGE,
  notices: [],
};

// Every section below shows real records and hides itself when there are none.
export default async function HomePage() {
  const today = new Date().toISOString().slice(0, 10);
  // Anyone signed in has already joined (or applied), so the closing "join" band is for visitors only.
  const signedIn = Boolean((await getServerSession(authOptions))?.user);
  const yearsSinceFounding = new Date().getFullYear() - schoolInfo.established;
  // While the database is unavailable the page shows its last good copy (lib/last-good.ts).
  const {
    sponsor,
    tribute,
    verifiedCount,
    countries,
    professions,
    recentMembers,
    batches,
    campaigns,
    stories,
    achievements,
    photos,
    events,
    membershipEvent,
    news,
    jobs,
    mentors,
    committee,
    presidentMessage,
    notices,
  } = await lastGood("home", loadHomeData, EMPTY_HOME);

  const batchesWithMembers = batches.filter((b) => b.totalAlumni > 0);
  const topBatches = [...batchesWithMembers].sort((a, b) => b.totalAlumni - a.totalAlumni || b.year - a.year).slice(0, 3);

  // The hero shows the membership event (joining the association) or, failing that, the next big event.
  const heroEvent = membershipEvent ?? events.find((e) => e.isMegaEvent && e.date >= today) ?? null;
  // Its own banner photo, or (none, or the old jubilee art) the Golden Jubilee emblem.
  const heroBanner = heroEvent?.bannerImage && !heroEvent.bannerImage.startsWith("/golden-jubilee") ? heroEvent.bannerImage : null;
  const upcomingEvents = events.filter((e) => e.date >= today && e.id !== heroEvent?.id).slice(0, 3);
  const featuredCampaign = campaigns[0] ?? null;
  const latestJobs = jobs.slice(0, 3);
  const president = findPresident(committee);
  const messageParagraphs = presidentMessage.message.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

  return (
    <div className="min-h-screen flex flex-col bg-[#f8fafc]">
      {/* The school and the coming events, for search engines and AI agents. */}
      <JsonLd data={schoolJsonLd()} />
      {[heroEvent, ...upcomingEvents].filter((e): e is NonNullable<typeof heroEvent> => e !== null && e.date >= today).map((e) => (
        <JsonLd key={e.id} data={eventJsonLd(e)} />
      ))}
      <Navbar />

      <main className="flex-1">
        {/* 1. HERO */}
        <section className="relative bg-[#06281e] text-white overflow-hidden py-16 lg:py-24">
          {/* The school campus behind the hero, darkened so the text stays readable. It is the
              page's largest paint, so it loads first; phones get a 640px copy (~23 KB), since the
              overlay hides most of it there. */}
          <Image src="/school-campus.jpg" alt="" fill priority sizes="(max-width: 640px) 640px, 100vw" className="object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#06281e]/90 via-[#06281e]/70 to-[#06281e]/30" />
          <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#10b981_1px,transparent_1px)] [background-size:24px_24px]" />
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-900/80 border border-emerald-700/60 text-emerald-200 text-xs font-semibold">
                  <span className="w-2 h-2 rounded-full bg-amber-400" />
                  <span>প্রাক্তন সবুজিয়ান পরিষদ</span>
                </div>

                <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-[1.1]">
                  Connecting Generations of{" "}
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-emerald-200 to-amber-300">Sabuj Shikshayatan</span>
                </h1>

                <p className="text-base sm:text-xl text-emerald-100/90 leading-relaxed max-w-2xl mx-auto lg:mx-0">
                  One school, {yearsSinceFounding} years of students. Find your batchmates, join our events and help the school that taught us.
                </p>

                <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4 pt-2">
                  <Link href="/register" className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-emerald-700 hover:from-emerald-400 hover:to-emerald-600 text-white font-bold text-base shadow-xl transition-colors text-center flex items-center justify-center gap-2">
                    <span>Join the association</span>
                    <ArrowRight className="w-5 h-5" />
                  </Link>
                  <Link href="/alumni" className="w-full sm:w-auto px-7 py-4 rounded-2xl bg-[#0b3d2c]/90 hover:bg-[#0e4d36] text-emerald-200 hover:text-white border border-emerald-700/60 font-bold text-base transition-colors text-center">
                    Find alumni
                  </Link>
                </div>

                {verifiedCount > 0 && (
                  <div className="pt-2 flex items-center justify-center lg:justify-start gap-4 text-xs text-emerald-300/90">
                    <div className="flex -space-x-2">
                      {recentMembers.map((a) => (
                        <img key={a.id} loading="lazy" decoding="async" src={avatarAt(a.avatarUrl, 32, a.fullName)} alt="" className="w-8 h-8 rounded-full border-2 border-[#06281e] object-cover" />
                      ))}
                    </div>
                    <span>
                      {verifiedCount} verified {verifiedCount === 1 ? "member" : "members"} from {batchesWithMembers.length} {batchesWithMembers.length === 1 ? "batch" : "batches"}
                    </span>
                  </div>
                )}
              </div>

              {/* Membership / next big event, from the events table. Its picture loads after the
                  hero photo: on phones it sits below the fold and would only slow that down.
                  Without a banner of its own the event shows the Golden Jubilee emblem, whole on
                  white, with the event box below it so the emblem's words stay readable. */}
              <div className="lg:col-span-5">
                <div className="relative mx-auto max-w-md lg:max-w-none rounded-3xl overflow-hidden shadow-2xl border-2 border-emerald-600/40 bg-[#041a13]">
                  {heroBanner ? (
                    <>
                      <Picture src={heroBanner} alt="" sizes="(max-width: 1024px) 100vw, 40vw" className="w-full h-[360px] sm:h-[400px] object-cover" />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#06281e] via-[#06281e]/30 to-transparent" />
                      <div className="absolute -top-0 right-4 mt-4 bg-amber-400 text-slate-950 font-black px-3 py-1.5 rounded-xl shadow-xl flex items-center gap-1.5 text-xs">
                        <Sparkles className="w-4 h-4" />
                        <span>{yearsSinceFounding} years · {schoolInfo.established}–{new Date().getFullYear()}</span>
                      </div>
                    </>
                  ) : (
                    <Link href="/jubilee" className="block bg-white p-4 sm:p-6">
                      <Image
                        src="/jubilee-logo.webp"
                        alt="সবুজ শিক্ষায়তন সরকারি উচ্চ বিদ্যালয়, গৌরবের পথচলা ৫০ বছর (১৯৭৬–২০২৬), প্রাক্তন সবুজিয়ান পরিষদ"
                        width={800}
                        height={800}
                        sizes="(max-width: 1024px) 340px, 400px"
                        className="w-full max-w-[340px] lg:max-w-[400px] mx-auto aspect-square object-contain"
                      />
                    </Link>
                  )}
                  <div
                    className={`${heroBanner ? "absolute bottom-4 left-4 right-4 rounded-2xl bg-[#06281e]/95 border border-amber-400/50 shadow-2xl" : "border-t-2 border-amber-400/60 bg-[#06281e]"} p-4 flex items-center justify-between gap-3`}
                  >
                    {heroEvent ? (
                      <>
                        <div className="min-w-0">
                          <p className="text-[11px] font-black text-amber-300 uppercase tracking-wider">
                            {heroEvent.isMembershipEvent ? "Join through this event" : "Coming up"}
                          </p>
                          <p className="font-bold text-sm text-white line-clamp-2">{heroEvent.title}</p>
                          <p className="text-xs text-emerald-200 mt-0.5">
                            {heroEvent.dateTentative ? eventDateShort(heroEvent.date, true) : formatDate(heroEvent.date)}
                            {heroEvent.locationCity ? ` · ${heroEvent.locationCity}` : ""}
                          </p>
                        </div>
                        <Link href={`/events/${heroEvent.slug}`} className="px-3.5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shrink-0">
                          {heroEvent.isMembershipEvent ? "Register" : "Details"}
                        </Link>
                      </>
                    ) : (
                      <>
                        <p className="font-bold text-sm text-white">Become a member of the alumni association</p>
                        <Link href="/register" className="px-3.5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shrink-0">
                          Join
                        </Link>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. NUMBERS (only real counts; hidden until there are members) */}
        {verifiedCount > 0 && (
          <section className="bg-white border-y border-slate-200/80 py-10">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-2 md:grid-cols-4 gap-4 lg:gap-8">
              {[
                { n: verifiedCount, label: "Verified members", note: "In the alumni directory" },
                { n: batchesWithMembers.length, label: "SSC batches", note: "With verified members" },
                { n: countries.length, label: "Countries", note: "Where members live" },
                { n: professions.length, label: "Professions", note: "Members' fields of work" },
              ].map((s) => (
                <div key={s.label} className="text-center p-4 rounded-2xl bg-emerald-50/50 border border-emerald-100">
                  <div className="text-3xl sm:text-4xl lg:text-5xl font-black text-emerald-900 tracking-tight">
                    <StatCounter end={s.n} />
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-emerald-800 uppercase tracking-wider mt-1">{s.label}</div>
                  <p className="text-[11px] text-slate-500 mt-0.5">{s.note}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 3. ABOUT: facts about the school and what the site offers */}
        <section className="py-16 lg:py-20 bg-slate-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold uppercase tracking-wider">
                <GraduationCap className="w-4 h-4" />
                <span>Since {schoolInfo.established}</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">One school, generations of friends</h2>
              <p lang="bn" className="text-slate-800 text-base leading-relaxed font-medium">{SCHOOL_STORY_TEASER.bn}</p>
              <p className="text-slate-600 text-sm leading-relaxed">
                {SCHOOL_STORY_TEASER.en} Today {schoolInfo.name} ({schoolInfo.bengaliName}) has taught students for {yearsSinceFounding} years,
                and the alumni association keeps them in touch with each other and with the school.
              </p>
              <Link href="/school#story" className="inline-flex items-center gap-2 text-sm font-bold text-emerald-800 hover:text-emerald-700">
                <span>Read our story · আমাদের গল্প</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                {[
                  { href: "/batches", label: "Find your batch and classmates" },
                  { href: "/alumni", label: "Verified member directory" },
                  { href: "/events", label: "Events with digital tickets" },
                  { href: "/mentorship", label: "Mentorship from senior alumni" },
                  { href: "/careers", label: "Jobs shared by alumni" },
                  { href: "/donate", label: "Give back to the school" },
                ].map((f) => (
                  <li key={f.href}>
                    <Link href={f.href} className="flex items-center gap-2 text-sm font-semibold text-slate-800 hover:text-emerald-800 py-1">
                      <ArrowRight className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>{f.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <Link href="/about" className="inline-flex items-center gap-2 text-sm font-bold text-emerald-800 hover:text-emerald-700">
                <span>More about the association</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
            {/* With gratitude: the people who started the school and led it (Admin → Teachers) */}
            {tribute.length > 0 && (
            <div className="lg:col-span-6">
              <div className="rounded-3xl bg-[#06281e] text-white p-6 sm:p-8 shadow-md border border-emerald-800">
                <div className="text-center mb-6 space-y-1">
                  <p lang="bn" className="text-amber-300 font-bold text-lg">শ্রদ্ধাঞ্জলি</p>
                  <p className="text-xs text-emerald-100/80">With gratitude to the people who built our school and shaped who we are.</p>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-6">
                  {tribute.map((p) => (
                    <PersonTile key={p.id} person={p} size="lg" dark />
                  ))}
                </div>
                <Link href="/teachers" className="mt-6 flex items-center justify-center gap-2 text-sm font-bold text-amber-300 hover:text-amber-200">
                  <span>Our teachers</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
            )}
          </div>
        </section>

        {/* 3a. MESSAGE FROM THE PRESIDENT (written in Admin → Executive Committee) */}
        {messageParagraphs.length > 0 && (
          <section className="py-16 lg:py-20 bg-white border-t border-slate-200/80">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 items-start">
              <div className="md:col-span-4 flex flex-col items-center text-center gap-3">
                <img
                  loading="lazy"
                  decoding="async"
                  src={president?.photoUrl || PERSON_PLACEHOLDER}
                  alt={president?.photoUrl ? president.name : ""}
                  className="w-48 h-56 sm:w-56 sm:h-64 rounded-3xl object-cover object-top border border-slate-200 shadow-md bg-emerald-50"
                />
                {president && (
                  <div>
                    <p className="font-extrabold text-lg text-slate-900">{president.name}</p>
                    <p className="text-xs font-bold text-emerald-800 uppercase tracking-wider">President</p>
                    <p className="text-xs text-slate-500">প্রাক্তন সবুজিয়ান পরিষদ</p>
                  </div>
                )}
              </div>
              <div className="md:col-span-8 space-y-4">
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
                  <Quote className="w-4 h-4" /> সভাপতির বাণী
                </p>
                <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">Message from the President</h2>
                <div className="space-y-3 text-slate-600 text-sm sm:text-base leading-relaxed">
                  {messageParagraphs.map((p, i) => (
                    <p key={i} className="whitespace-pre-line">{p}</p>
                  ))}
                </div>
                <Link href="/committee" className="inline-flex items-center gap-2 text-sm font-bold text-emerald-800 hover:text-emerald-700">
                  <span>Meet the executive committee</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </section>
        )}

        {/* 3b. AIMS AND OBJECTIVES (lib/association-aims.ts) */}
        <section className="py-16 lg:py-20 bg-emerald-50/60 border-t border-emerald-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-10 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 flex items-center justify-center gap-1.5">
                <Target className="w-4 h-4" /> পরিষদের উদ্দেশ্য ও লক্ষ্য
              </p>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">Aims and objectives</h2>
            </div>
            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              {ASSOCIATION_AIMS.map((aim) => (
                <li key={aim.en} className="bg-white rounded-3xl border border-emerald-100 p-6 shadow-sm space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center">
                    <aim.icon className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-semibold text-slate-900 leading-relaxed">{aim.bn}</p>
                  <p className="text-xs text-slate-500 leading-relaxed">{aim.en}</p>
                </li>
              ))}
            </ul>
            {!signedIn && (
              <div className="mt-10 rounded-3xl bg-[#06281e] text-white p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
                <div>
                  <p className="text-xl font-extrabold">Become a member of this family</p>
                  <p className="text-sm text-emerald-100">Fill in the membership form; the committee checks it and confirms your membership.</p>
                </div>
                <Link href="/register" className="px-6 py-3 min-h-[44px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm inline-flex items-center gap-2 shrink-0">
                  Become a member <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            )}
          </div>
        </section>

        {/* 3c. NOTICE BOARD: the latest active notices */}
        {notices.length > 0 && (
          <section className="py-12 bg-white border-t border-slate-200/80">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <SectionHeader eyebrow="Notices" title="Notice board" href="/notices" link="All notices" icon={<Megaphone className="w-4 h-4" />} />
              <ul className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {notices.map((n) => {
                  const badge = PRIORITY_BADGE[n.priority];
                  return (
                    <li key={n.id}>
                      <Link href={`/notices/${n.id}`} className="block h-full p-5 rounded-2xl border border-slate-200 bg-slate-50 hover:border-emerald-400 hover:bg-white transition-colors">
                        <div className="flex items-center gap-2 text-[11px] font-bold text-emerald-700 uppercase tracking-wider">
                          <span>{n.date}</span>
                          {badge && <span className={`px-2 py-0.5 rounded-full text-[10px] ${badge.className}`}>{badge.label}</span>}
                        </div>
                        <p className="font-bold text-sm text-slate-900 mt-1.5 line-clamp-2">{n.title}</p>
                        <p className="text-xs text-slate-600 mt-1 line-clamp-2">{n.content}</p>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>
        )}

        {/* 4. LATEST NEWS */}
        {news.length > 0 && (
          <section className="py-16 lg:py-20 bg-white">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <SectionHeader eyebrow="News" title="Latest from the association" href="/news" link="All news" icon={<Newspaper className="w-4 h-4" />} />
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {news.map((n) => (
                  <Link key={n.id} href={`/news/${n.id}`} className="group bg-slate-50 rounded-2xl border border-slate-200 overflow-hidden hover:shadow-lg transition-shadow flex flex-col">
                    <Picture src={n.featuredImage} alt="" sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw" className="w-full h-44 object-cover" />
                    <div className="p-5 space-y-2 flex-1">
                      <p className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">{n.category} · {n.date}</p>
                      <h3 className="font-bold text-base text-slate-900 leading-snug group-hover:text-emerald-800">{n.title}</h3>
                      <p className="text-sm text-slate-600 line-clamp-3">{n.excerpt}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* 5. RECENTLY JOINED MEMBERS */}
        {recentMembers.length > 0 && (
          <section className="py-16 lg:py-20 bg-slate-50 border-t border-slate-200/80">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <SectionHeader eyebrow="Directory" title="Recently joined members" href="/alumni" link={`All ${verifiedCount} members`} icon={<Users className="w-4 h-4" />} />
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {recentMembers.map((m) => (
                  <AlumniCard key={m.id} alumni={m} viewMode="grid" />
                ))}
              </div>
            </div>
          </section>
        )}

        {/* 6. UPCOMING EVENTS */}
        {upcomingEvents.length > 0 && (
          <section className="py-16 lg:py-20 bg-white">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <SectionHeader eyebrow="Events" title="Upcoming events" href="/events" link="All events" icon={<CalendarDays className="w-4 h-4" />} />
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {upcomingEvents.map((evt) => (
                  <EventCard key={evt.id} event={evt} />
                ))}
              </div>
            </div>
          </section>
        )}

        {/* 7. BATCHES WITH THE MOST MEMBERS */}
        {topBatches.length > 0 && (
          <section className="py-16 lg:py-20 bg-slate-50 border-t border-slate-200/80">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <SectionHeader eyebrow="Batches" title="Explore by SSC batch" href="/batches" link="All batches" icon={<GraduationCap className="w-4 h-4" />} />
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {topBatches.map((batch) => (
                  <BatchCard key={batch.year} batch={batch} />
                ))}
              </div>
            </div>
          </section>
        )}

        {/* 8. CAREERS & MENTORSHIP */}
        {(latestJobs.length > 0 || mentors.length > 0) && (
          <section className="py-16 lg:py-20 bg-white">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-3 gap-6">
              {latestJobs.length > 0 && (
                <div className={mentors.length > 0 ? "lg:col-span-2" : "lg:col-span-3"}>
                  <SectionHeader eyebrow="Careers" title="Jobs shared by alumni" href="/careers" link={`All ${jobs.length} open jobs`} icon={<Briefcase className="w-4 h-4" />} />
                  <ul className="space-y-3">
                    {latestJobs.map((j) => (
                      <li key={j.id}>
                        <Link href={`/careers/${j.id}`} className="flex items-center justify-between gap-3 p-4 rounded-2xl border border-slate-200 bg-slate-50 hover:border-emerald-400 hover:bg-white transition-colors">
                          <div className="min-w-0">
                            <p className="font-bold text-sm text-slate-900 truncate">{j.title}</p>
                            <p className="text-xs text-slate-500 truncate flex items-center gap-1">
                              {j.company} · <MapPin className="w-3 h-3" /> {j.location} · {j.jobType}
                            </p>
                          </div>
                          <ArrowRight className="w-4 h-4 text-emerald-700 shrink-0" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {mentors.length > 0 && (
                <div className="rounded-3xl bg-[#06281e] text-white p-6 sm:p-8 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-amber-300">Mentorship</p>
                    <p className="text-4xl font-black">{mentors.length}</p>
                    <p className="text-sm text-emerald-100">
                      {mentors.length === 1 ? "alumnus is" : "alumni are"} ready to guide younger members on study and career choices.
                    </p>
                  </div>
                  <Link href="/mentorship" className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm">
                    Find a mentor <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              )}
            </div>
          </section>
        )}

        {/* 8a. BLOOD DONORS: the association's blood site (blood.exsabujian.org, sites/blood-app) */}
        <section className="py-12 bg-red-50 border-y border-red-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start gap-4 max-w-2xl">
              <span className="w-12 h-12 rounded-2xl bg-red-600 text-white flex items-center justify-center shrink-0" aria-hidden="true">
                <Droplet className="w-6 h-6" />
              </span>
              <div className="space-y-1.5">
                <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">রক্ত লাগলে সবুজিয়ানরা পাশে আছে</h2>
                <p className="text-sm text-slate-700 leading-relaxed">
                  Our blood donor site lists alumni donors by blood group and area. Ask for blood in an emergency, or join as a
                  donor and get a text when someone near you needs your group.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <a href={`${schoolInfo.bloodSite}/requests/new`} className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm">
                রক্তের অনুরোধ <ArrowRight className="w-4 h-4" />
              </a>
              <a href={`${schoolInfo.bloodSite}/join`} className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white border border-red-200 hover:border-red-400 text-red-700 font-bold text-sm">
                রক্তদাতা হোন
              </a>
              <a href={`${schoolInfo.bloodSite}/donors`} className="inline-flex items-center justify-center px-2 py-3 text-sm font-semibold text-red-700 underline-offset-4 hover:underline">
                Find donors
              </a>
            </div>
          </div>
        </section>

        {/* 9. STORIES */}
        {stories.length > 0 && (
          <section className="py-16 lg:py-20 bg-[#06281e] text-white">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <SectionHeader dark eyebrow="Stories" title="Stories from our alumni" href="/stories" link="All stories" />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {stories.map((story) => (
                  <StoryCard key={story.id} story={story} />
                ))}
              </div>
            </div>
          </section>
        )}

        {/* 10. HALL OF FAME */}
        {achievements.length > 0 && (
          <section className="py-16 lg:py-20 bg-white">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <SectionHeader eyebrow="Achievements" title="Alumni hall of fame" href="/achievements" link="All achievements" />
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {achievements.map((ach) => (
                  <div key={ach.id} className="bg-slate-50 rounded-2xl border border-slate-200 p-6 flex flex-col justify-between">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold px-2.5 py-1 bg-amber-100 text-amber-800 rounded-full border border-amber-300">{ach.category}</span>
                        <span className="text-xs font-semibold text-slate-500">{ach.yearAwarded}</span>
                      </div>
                      <div className="flex items-center gap-3 pt-1">
                        <img loading="lazy" decoding="async" src={ach.photoUrl} alt="" className="w-12 h-12 rounded-xl object-cover border border-emerald-300" />
                        <div>
                          <div className="font-bold text-sm text-slate-900">{ach.recipientName}</div>
                          <div className="text-xs text-slate-500">SSC {ach.batchYear}</div>
                        </div>
                      </div>
                      <h3 className="font-bold text-base text-slate-800 leading-snug">{ach.title}</h3>
                      <p className="text-xs text-slate-600 leading-relaxed line-clamp-4">{ach.description}</p>
                    </div>
                    {ach.organization && <div className="pt-4 mt-4 border-t border-slate-200/80 text-[11px] text-emerald-800 font-semibold">{ach.organization}</div>}
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* 11. GIVING BACK: the newest open campaign */}
        {featuredCampaign && (
          <section className="py-16 lg:py-20 bg-emerald-950 text-white">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-7 space-y-5">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/20 text-amber-300 text-xs font-bold uppercase tracking-wider border border-amber-400/30">
                  <Heart className="w-3.5 h-3.5 fill-amber-300" />
                  <span>Give back</span>
                </div>
                <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">{featuredCampaign.title}</h2>
                <p className="text-sm text-emerald-100/90 leading-relaxed max-w-xl line-clamp-4">{featuredCampaign.description}</p>
                <div className="space-y-2 max-w-lg">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-amber-300">Raised {formatTaka(featuredCampaign.raisedAmount)}</span>
                    <span className="text-emerald-300">Goal {formatTaka(featuredCampaign.goalAmount)}</span>
                  </div>
                  <div className="w-full h-3 bg-emerald-900 rounded-full overflow-hidden p-0.5 border border-emerald-700">
                    <div
                      className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 rounded-full"
                      style={{ width: `${featuredCampaign.goalAmount > 0 ? Math.min((featuredCampaign.raisedAmount / featuredCampaign.goalAmount) * 100, 100) : 0}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-emerald-300">
                    <span>{featuredCampaign.donorCount} {featuredCampaign.donorCount === 1 ? "donor" : "donors"}</span>
                    {featuredCampaign.daysLeft !== null && <span>{featuredCampaign.daysLeft} days left</span>}
                  </div>
                </div>
                {campaigns.length > 1 && (
                  <Link href="/donate" className="inline-flex px-5 py-2.5 rounded-xl bg-emerald-900 hover:bg-emerald-800 text-emerald-200 font-semibold text-xs border border-emerald-700">
                    See all {campaigns.length} open campaigns
                  </Link>
                )}
              </div>
              <div className="lg:col-span-5 bg-white text-slate-900 rounded-3xl p-6 sm:p-8 shadow-2xl">
                <h3 className="font-extrabold text-lg">Choose an amount</h3>
                <p className="text-xs text-slate-500 mt-1 mb-5">Every donation is checked by the committee before it counts.</p>
                <div className="grid grid-cols-2 gap-3 mb-5">
                  {[500, 1000, 5000, 10000].map((amt) => (
                    <Link key={amt} href={`/donate?amount=${amt}`} className="py-3 rounded-xl text-sm font-bold border bg-slate-50 text-slate-800 border-slate-200 hover:border-emerald-600 hover:bg-emerald-50 text-center">
                      {formatTaka(amt)}
                    </Link>
                  ))}
                </div>
                <Link href="/donate" className="w-full py-3.5 rounded-xl bg-emerald-800 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-1.5">
                  <Heart className="w-4 h-4 fill-white" />
                  <span>Donate</span>
                </Link>
                <p className="text-[11px] text-slate-500 text-center mt-3">Pay by bKash, Nagad, Bangla QR or bank transfer, then enter the transaction ID.</p>
              </div>
            </div>
          </section>
        )}

        {/* 12. GALLERY */}
        {photos.length > 0 && (
          <section className="py-16 lg:py-20 bg-slate-50">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <SectionHeader eyebrow="Gallery" title="Photos from our albums" href="/gallery" link="Open the gallery" />
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                {photos.map((item) => (
                  <Link key={item.id} href="/gallery" className="group relative rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-shadow h-48 sm:h-64 bg-slate-900">
                    <img loading="lazy" decoding="async" src={item.thumbUrl ?? item.imageUrl} alt={item.caption || item.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-90" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                    <div className="absolute bottom-3 left-3 right-3 text-white">
                      <span className="text-[10px] uppercase font-bold text-amber-300 block mb-0.5">{item.albumCategory}</span>
                      <p className="font-bold text-xs sm:text-sm line-clamp-1">{item.title}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* 12a. SPONSOR: the website infrastructure sponsor (Admin → Sponsors) */}
        {sponsor && (
          <section className="py-14 lg:py-16 bg-white border-t border-slate-200/80">
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="flex flex-col sm:flex-row items-center gap-6 sm:gap-10 text-center sm:text-left">
                {sponsor.logoUrl && (
                  <Image
                    src={sponsor.logoUrl}
                    alt={`${sponsor.nameEn ?? sponsor.name} logo`}
                    width={160}
                    height={160}
                    className="w-36 h-36 sm:w-40 sm:h-40 shrink-0 rounded-full object-contain bg-white shadow-lg ring-4 ring-emerald-50"
                  />
                )}
                <div className="space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                    সৌজন্যে · Website infrastructure sponsor
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-black text-slate-900 leading-tight">{sponsor.name}</h2>
                  {sponsor.nameEn && <p className="text-sm font-semibold text-slate-700">{sponsor.nameEn}</p>}
                  {sponsor.address && (
                    <p className="flex items-center justify-center sm:justify-start gap-1.5 text-sm text-slate-600">
                      <MapPin className="w-4 h-4 text-emerald-600 shrink-0" />
                      {sponsor.address}
                    </p>
                  )}
                  {sponsor.note && <p className="text-sm text-slate-500 italic">{sponsor.note}</p>}
                  <Link href="/sponsors" className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-700 hover:text-emerald-600 pt-1">
                    All our sponsors <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* 13. JOIN (visitors only) */}
        {!signedIn && (
        <section className="py-16 lg:py-20 bg-gradient-to-br from-[#06281e] via-[#0b3d2c] to-[#041a13] text-white text-center">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="w-16 h-16 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center mx-auto shadow-xl">
              <GraduationCap className="w-8 h-8" />
            </div>
            <h2 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight">Studied at Sabuj Shikshayatan?</h2>
            <p className="text-emerald-100 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
              Join the association: verify your SSC batch, find your classmates and never miss an alumni event.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
              <Link href="/register" className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-white font-bold text-sm shadow-xl">
                Join the association
              </Link>
              <Link href="/login" className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-emerald-950/80 hover:bg-emerald-900 text-emerald-200 border border-emerald-700/60 font-semibold text-sm">
                Member sign in
              </Link>
            </div>
          </div>
        </section>
        )}
      </main>

      <Footer />
    </div>
  );
}

function SectionHeader({ eyebrow, title, href, link, icon, dark }: { eyebrow: string; title: string; href: string; link: string; icon?: React.ReactNode; dark?: boolean }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-8">
      <div>
        <p className={`text-xs font-bold uppercase tracking-wider mb-1 flex items-center gap-1.5 ${dark ? "text-amber-300" : "text-emerald-700"}`}>
          {icon}
          {eyebrow}
        </p>
        <h2 className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${dark ? "text-white" : "text-slate-900"}`}>{title}</h2>
      </div>
      <Link
        href={href}
        className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl font-semibold text-xs shrink-0 w-fit ${
          dark ? "bg-emerald-900 hover:bg-emerald-800 text-emerald-200 border border-emerald-700/60" : "bg-slate-100 hover:bg-emerald-800 hover:text-white text-slate-700"
        }`}
      >
        <span>{link}</span>
        <ArrowRight className="w-4 h-4" />
      </Link>
    </div>
  );
}
