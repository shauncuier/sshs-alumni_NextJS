"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePaymentDetails } from "@/components/shared/usePaymentDetails";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { computeFee, discountOff, formatTaka, isChildGuestType, MAX_CHILD_GUEST_AGE, normalizePackages } from "@/lib/events/pricing";
import type { PublicDiscount } from "@/lib/events/discounts";
import { PAYMENT_METHODS, type MemberRegistration, type PublicEvent } from "@/lib/events/types";
import { PROOF_ACCEPT, PROOF_MAX_BYTES, PROOF_TYPES } from "@/lib/members/proof-types";
import { DOCUMENT_UPLOAD_SIDE, LARGE_PDF_BYTES, PHOTO_UPLOAD_SIDE, shrinkImage } from "@/lib/media/shrink-image";
import { untilAnswered } from "@/lib/media/piece-upload";
import { type StagedUpload, uploadStatusText, useStagedUpload } from "./useStagedUpload";
import { SUBCOMMITTEES } from "@/lib/volunteers-types";
import ContactVerifyField, { type ContactVerification, useCodeRequired } from "./ContactVerifyField";
import { FIRST_SSC_BATCH } from "@/lib/data";
import PasswordInput from "@/components/shared/PasswordInput";
import { useTurnstile } from "@/components/shared/useTurnstile";
import { track } from "@/lib/track";
import { BLOOD_GROUPS } from "@/lib/members/blood-groups";
import { GENDER_LABELS, GENDERS } from "@/lib/members/gender";
import { TSHIRT_SIZES } from "@/lib/events/tshirt-sizes";

const BATCH_YEARS = Array.from({ length: new Date().getFullYear() - FIRST_SSC_BATCH + 1 }, (_, i) => new Date().getFullYear() - i);
const input = "w-full px-3.5 py-3 sm:py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-base sm:text-xs min-h-[46px] focus:outline-none focus:ring-2 focus:ring-emerald-600 transition-colors";
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
const PHOTO_MIN_SIDE = 600;
const label = "block text-xs font-semibold text-slate-700 mb-1.5";

/** Returns an error message, or null when the file is an acceptable profile photo. */
// Some Android phones (and iPhones sharing the original file) save photos as HEIC/HEIF,
// which the server cannot read: say what to do instead of a generic "wrong type".
const HEIC_HELP = "This photo is in HEIC format. Take a screenshot of it and upload the screenshot, or set the camera to save JPEG (Camera settings → Picture format).";
const isHeic = (file: File) => /hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name);

async function checkPhoto(file: File): Promise<string | null> {
  if (isHeic(file)) return HEIC_HELP;
  if (!PHOTO_TYPES.includes(file.type)) return "Please upload a JPEG, PNG or WebP photo.";
  if (file.size > PHOTO_MAX_BYTES) return "The photo must be 5 MB or smaller.";
  try {
    const bitmap = await createImageBitmap(file);
    const { width, height } = bitmap;
    bitmap.close();
    if (Math.min(width, height) < PHOTO_MIN_SIDE) return "The photo must be at least 600 × 600 pixels.";
  } catch {
    return "Please upload a JPEG, PNG or WebP photo.";
  }
  return null;
}

const PROOF_FILE_TYPES = PROOF_ACCEPT.split(",");
const PROOF_MISSING = "Please add a document that shows you studied at SSGHS.";

/** Returns an error message, or null when the file can be sent as the proof document. */
function checkProof(file: File): string | null {
  // Some systems send PDFs without a MIME type; the server checks the real bytes anyway.
  if (isHeic(file)) return HEIC_HELP;
  const looksLikePdf = !file.type && /\.pdf$/i.test(file.name);
  if (!PROOF_FILE_TYPES.includes(file.type) && !looksLikePdf) return "Please upload your proof as a JPEG, PNG, WebP or PDF file.";
  if (file.size > PROOF_MAX_BYTES) return "The proof document must be 10 MB or smaller.";
  return null;
}

function formatSize(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

// Files go ahead of the form, smaller and in pieces (lib/media/staged-uploads.ts).
const preparePhoto = (file: File) => shrinkImage(file, { maxSide: PHOTO_UPLOAD_SIDE, minSide: PHOTO_MIN_SIDE });
const prepareDocument = (file: File) => shrinkImage(file, { maxSide: DOCUMENT_UPLOAD_SIDE });

/** A random id for this form, so sending it again never registers twice (lib/submit-once.ts). */
function newFormId(): string {
  // getRandomValues also works on plain http (testing over the LAN), randomUUID does not.
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** One line under a file input about its upload. */
function UploadLine({ upload, passError }: { upload: StagedUpload & { retry: () => void }; passError: string | null }) {
  if (upload.status === "error") {
    return (
      <p role="alert" className="text-[11px] font-bold text-rose-700 mt-1">
        {upload.message}{" "}
        <button type="button" onClick={upload.retry} className="underline cursor-pointer">Try again</button>
      </p>
    );
  }
  const text = upload.status === "waiting" && passError ? passError : uploadStatusText(upload);
  if (!text) return null;
  const tone = upload.status === "done" ? "text-emerald-700" : upload.status === "reconnecting" ? "text-amber-700" : "text-slate-600";
  return (
    <p role="status" aria-live="polite" className={`text-[11px] font-semibold mt-1 ${tone}`}>
      {text}
    </p>
  );
}

const DRAFT_DAYS = 7;
type Draft = Record<string, unknown> & { savedAt: number };

/**
 * One form for joining (membership event, signed out: account + registration) and
 * for registering signed-in members. The live total uses the same rules as the server,
 * which recalculates it and is the only source of truth.
 */
export default function RegistrationForm({
  event,
  initialPackage,
  source,
  onRegistered,
}: {
  event: PublicEvent;
  initialPackage?: string;
  /** Where the visitor came from (the /jubilee link's ad tag), saved with the registration. */
  source?: string;
  onRegistered: (registration: MemberRegistration, createdAccount: boolean) => void;
}) {
  const { data: session, status: sessionStatus } = useSession();
  const payment = usePaymentDetails();
  const isAuthed = sessionStatus === "authenticated" && Boolean(session?.user);
  const needsAccount = !isAuthed && Boolean(event.isMembershipEvent);
  // Robot check on joining (signed out); members are already known.
  const joinBot = useTurnstile("register", { enabled: needsAccount });
  // Step 1 (account details) only exists for signed-out visitors joining.
  const [step, setStepState] = useState<1 | 2>(1);
  const formRef = useRef<HTMLFormElement>(null);
  // Changing step swaps a long form for another: start the new step at its top, not
  // wherever the old one was scrolled to.
  const setStep = (next: 1 | 2) => {
    setStepState(next);
    requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const showAccount = needsAccount && step === 1;
  const showRegistration = !needsAccount || step === 2;

  const [account, setAccount] = useState({ fullName: "", fullNameBn: "", email: "", phone: "", password: "", sscBatch: "", rollNumber: "", section: "", gender: "", bloodGroup: "", dateOfBirth: "", profession: "", designation: "", company: "", address: "" });
  const [contactVerification, setContactVerification] = useState<ContactVerification | null>(null);
  const [phoneRequired, setPhoneRequired] = useState(false);
  const codeRequired = useCodeRequired();
  const contactReady = Boolean(contactVerification) || !codeRequired;
  const [packageName, setPackageName] = useState(initialPackage ?? event.packages[0]?.name ?? "");
  // How many of each guest type (Spouse, Child, ...) the member brings.
  const [guestCounts, setGuestCounts] = useState<Record<string, number>>({});
  // Each guest's name, and a child's age, by guest type (one entry per guest counted).
  const [guestPeople, setGuestPeople] = useState<Record<string, { name: string; age: string }[]>>({});
  const setGuestPerson = (type: string, index: number, field: "name" | "age", value: string) =>
    setGuestPeople((all) => {
      const list = [...(all[type] ?? [])];
      list[index] = { ...(list[index] ?? { name: "", age: "" }), [field]: value };
      return { ...all, [type]: list };
    });
  const [tshirtSize, setTshirtSize] = useState("L");
  const [mealPreference, setMealPreference] = useState("");
  const [isVolunteer, setIsVolunteer] = useState(false);
  const [volunteerSubcommittee, setVolunteerSubcommittee] = useState<string>(SUBCOMMITTEES[0].id);
  const [volunteerNotes, setVolunteerNotes] = useState("");
  const [donation, setDonation] = useState("");
  // Discounts (lib/events/discounts.ts): the automatic ones running now, and a coupon the
  // member applied. The server checks both again on submit.
  const [offer, setOffer] = useState<{ automatic: PublicDiscount[]; couponsAvailable: boolean } | null>(null);
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState<PublicDiscount | null>(null);
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [paymentMethodChoice, setPaymentMethod] = useState<string | null>(null);
  const [transactionId, setTransactionId] = useState("");
  // Bangla QR: the payer's app and our OK Wallet number the payment differently, so it
  // is matched by the paying account's last 4 digits and the time on the receipt.
  const [payerLast4, setPayerLast4] = useState("");
  const [payerPaidAt, setPayerPaidAt] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [proofType, setProofType] = useState("");
  const [proof, setProof] = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState<string | null>(null);
  const [proofError, setProofError] = useState<string | null>(null);
  const [paymentReceipt, setPaymentReceipt] = useState<File | null>(null);
  const [paymentReceiptPreview, setPaymentReceiptPreview] = useState<string | null>(null);
  const [isScanningReceipt, setIsScanningReceipt] = useState(false);
  const [ocrDetectedTrx, setOcrDetectedTrx] = useState<string | null>(null);
  // The receipt reader can be switched off in Admin → Settings → Security; then the
  // screenshot is not sent to be read. Unknown until loaded: assume off (the member
  // can always type the transaction ID).
  const [ocrEnabled, setOcrEnabled] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [existingAccount, setExistingAccount] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [joined, setJoined] = useState(false);
  // Pressed while files were still uploading: the form sends itself once they are done.
  const [waitingForFiles, setWaitingForFiles] = useState(false);
  // "Connection dropped — trying again" while the form is being sent.
  const [sendNote, setSendNote] = useState<string | null>(null);
  const formId = useRef<string | null>(null);
  // Files already sent again once after the server lost them; never loop on it.
  const resentFiles = useRef(false);

  // The upload pass (lib/media/staged-uploads.ts): a signed-in member's, or after the
  // phone or email code, or anyone's while the site asks for no code. Only fetched
  // once a file is chosen.
  const passSource = !(photo || proof || paymentReceipt)
    ? null
    : isAuthed
      ? "session"
      : needsAccount && contactVerification
        ? `${contactVerification.via}:${contactVerification.token}`
        : needsAccount && !codeRequired
          ? "open"
          : null;
  const [uploadPass, setUploadPass] = useState<{ source: string; pass: string } | null>(null);
  const [passError, setPassError] = useState<string | null>(null);
  const pass = uploadPass && uploadPass.source === passSource ? uploadPass.pass : null;
  useEffect(() => {
    if (!passSource || uploadPass?.source === passSource) return;
    const controller = new AbortController();
    const verification = contactVerification && passSource.startsWith(`${contactVerification.via}:`) ? { via: contactVerification.via, token: contactVerification.token } : null;
    setPassError(null); // eslint-disable-line react-hooks/set-state-in-effect
    untilAnswered(
      "/api/uploads/pass",
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ verification }) },
      { signal: controller.signal }
    )
      .then((answer) => {
        if (answer.status === 200 && typeof answer.body.pass === "string") setUploadPass({ source: passSource, pass: answer.body.pass });
        else setPassError(typeof answer.body.error === "string" ? answer.body.error : "Your files could not be uploaded. Please reload the page.");
      })
      .catch(() => {});
    return () => controller.abort();
    // contactVerification is part of passSource.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [passSource, uploadPass?.source]);

  // Joining sends the photo and the proof; anyone paying sends the payment screenshot.
  const photoUpload = useStagedUpload(needsAccount ? photo : null, "photo", pass, preparePhoto);
  const proofUpload = useStagedUpload(needsAccount ? proof : null, "proof", pass, prepareDocument);
  const receiptUpload = useStagedUpload(paymentReceipt, "receipt", pass, prepareDocument);
  const neededUploads = [...(needsAccount ? [photoUpload, proofUpload] : []), ...(paymentReceipt ? [receiptUpload] : [])];
  const filesUploading = neededUploads.some((u) => u.status !== "done" && u.status !== "error");
  // How much of all files has gone, or null while a file's size is not known yet (being prepared).
  const uploadedShare = (() => {
    if (neededUploads.some((u) => !("total" in u))) return null;
    const totals = neededUploads.map((u) => ("total" in u ? { sent: u.status === "done" ? u.total : u.sent, total: u.total } : { sent: 0, total: 0 }));
    const all = totals.reduce((s, t) => s + t.total, 0);
    return all > 0 ? Math.floor((totals.reduce((s, t) => s + t.sent, 0) / all) * 100) : null;
  })();
  const shareText = uploadedShare === null ? "" : ` ${uploadedShare}%`;

  // Answers typed so far stay on this phone (DRAFT_DAYS), so a closed tab or a crash
  // loses nothing. Never the password, a code or a file.
  const draftKey = `registration-draft:${event.slug}:${(session?.user as { id?: string } | undefined)?.id ?? "new"}`;
  const draftReady = useRef<string | null>(null);
  useEffect(() => {
    if (sessionStatus === "loading" || draftReady.current === draftKey) return;
    try {
      const raw = localStorage.getItem(draftKey);
      const d = raw ? (JSON.parse(raw) as Draft) : null;
      if (d && Date.now() - d.savedAt < DRAFT_DAYS * 24 * 60 * 60_000) {
        const str = (v: unknown) => (typeof v === "string" ? v : undefined);
        if (d.account && typeof d.account === "object") {
          const saved = d.account as Record<string, unknown>;
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setAccount((a) => {
            const next = { ...a };
            for (const k of Object.keys(a) as (keyof typeof a)[]) if (k !== "password" && typeof saved[k] === "string") next[k] = saved[k] as string;
            return next;
          });
        }
        if (str(d.packageName) && event.packages.some((p) => p.name === d.packageName)) setPackageName(d.packageName as string);
        if (d.guestCounts && typeof d.guestCounts === "object") setGuestCounts(d.guestCounts as Record<string, number>);
        if (d.guestPeople && typeof d.guestPeople === "object") setGuestPeople(d.guestPeople as Record<string, { name: string; age: string }[]>);
        if (str(d.tshirtSize)) setTshirtSize(d.tshirtSize as string);
        if (str(d.mealPreference) !== undefined) setMealPreference(d.mealPreference as string);
        if (typeof d.isVolunteer === "boolean") setIsVolunteer(d.isVolunteer);
        if (str(d.volunteerSubcommittee)) setVolunteerSubcommittee(d.volunteerSubcommittee as string);
        if (str(d.volunteerNotes) !== undefined) setVolunteerNotes(d.volunteerNotes as string);
        if (str(d.donation) !== undefined) setDonation(d.donation as string);
        if (str(d.paymentMethodChoice)) setPaymentMethod(d.paymentMethodChoice as string);
        if (str(d.transactionId) !== undefined) setTransactionId(d.transactionId as string);
        if (str(d.payerLast4) !== undefined) setPayerLast4(d.payerLast4 as string);
        if (str(d.payerPaidAt) !== undefined) setPayerPaidAt(d.payerPaidAt as string);
        if (str(d.proofType) !== undefined) setProofType(d.proofType as string);
      }
    } catch {}
    draftReady.current = draftKey;
  }, [draftKey, sessionStatus, event.packages]);
  useEffect(() => {
    if (draftReady.current !== draftKey) return;
    const { password: _password, ...accountWithoutPassword } = account; // eslint-disable-line @typescript-eslint/no-unused-vars
    const draft: Draft = {
      savedAt: Date.now(),
      account: accountWithoutPassword,
      packageName, guestCounts, guestPeople, tshirtSize, mealPreference, isVolunteer, volunteerSubcommittee, volunteerNotes,
      donation, paymentMethodChoice, transactionId, payerLast4, payerPaidAt, proofType,
    };
    try {
      localStorage.setItem(draftKey, JSON.stringify(draft));
    } catch {}
  }, [draftKey, account, packageName, guestCounts, guestPeople, tshirtSize, mealPreference, isVolunteer, volunteerSubcommittee, volunteerNotes, donation, paymentMethodChoice, transactionId, payerLast4, payerPaidAt, proofType]);
  const clearDraft = () => {
    draftReady.current = null; // and stop saving it again
    try {
      localStorage.removeItem(draftKey);
    } catch {}
  };

  // Pressed while uploading: send once every file is up; stop on a failed one.
  useEffect(() => {
    if (!waitingForFiles) return;
    const failed = neededUploads.find((u) => u.status === "error");
    if (failed && failed.status === "error") {
      setWaitingForFiles(false); // eslint-disable-line react-hooks/set-state-in-effect
      setError(failed.message);
      return;
    }
    if (neededUploads.every((u) => u.status === "done")) {
      setWaitingForFiles(false);
      formRef.current?.requestSubmit();
    }
    // neededUploads is rebuilt every render; its statuses are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waitingForFiles, photoUpload.status, proofUpload.status, receiptUpload.status]);

  useEffect(() => {
    let alive = true;
    fetch("/api/media/ocr", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (alive) setOcrEnabled(d?.enabled === true);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    fetch(`/api/events/${event.slug}/discounts`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (alive && d) setOffer(d);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [event.slug]);

  const applyCoupon = async () => {
    setCouponError(null);
    setCouponBusy(true);
    try {
      const res = await fetch(`/api/events/${event.slug}/discounts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: couponInput }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "This code can't be used.");
      setCoupon(data.coupon);
    } catch (err) {
      setCoupon(null);
      setCouponError((err as Error).message);
    } finally {
      setCouponBusy(false);
    }
  };

  useEffect(() => {
    if (!photo) {
      setPhotoPreview(null); // eslint-disable-line react-hooks/set-state-in-effect
      return;
    }
    const url = URL.createObjectURL(photo);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  useEffect(() => {
    if (!proof || !proof.type.startsWith("image/")) {
      setProofPreview(null); // eslint-disable-line react-hooks/set-state-in-effect
      return;
    }
    const url = URL.createObjectURL(proof);
    setProofPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [proof]);

  const chooseProof = (file: File | undefined) => {
    setProof(null);
    setProofError(null);
    if (!file) return;
    const problem = checkProof(file);
    if (problem) setProofError(problem);
    else setProof(file);
  };

  const chooseReceipt = async (file: File | undefined) => {
    setPaymentReceipt(null);
    setPaymentReceiptPreview(null);
    setOcrDetectedTrx(null);
    if (!file) return;

    setPaymentReceipt(file);
    if (file.type.startsWith("image/")) {
      const url = URL.createObjectURL(file);
      setPaymentReceiptPreview(url);
      if (!ocrEnabled) return;

      // Trigger automatic OCR scan to read Transaction ID from screenshot
      setIsScanningReceipt(true);
      try {
        const formData = new FormData();
        formData.append("file", file);
        const res = await fetch("/api/media/ocr", { method: "POST", body: formData });
        if (res.ok) {
          const data = await res.json();
          if (data.detectedTrxId) {
            setTransactionId(data.detectedTrxId);
            setOcrDetectedTrx(data.detectedTrxId);
          }
        }
      } catch (ocrErr) {
        console.warn("Auto OCR scan note:", ocrErr);
      } finally {
        setIsScanningReceipt(false);
      }
    }
  };

  /** The first problem with the proof section, or null when it is complete. */
  const proofProblem = (): string | null => {
    if (!proofType) return "Please choose the type of document.";
    if (!proof) return proofError ?? PROOF_MISSING;
    return null;
  };

  const choosePhoto = async (file: File | undefined) => {
    setPhoto(null);
    setPhotoError(null);
    if (!file) return;
    const problem = await checkPhoto(file);
    if (problem) setPhotoError(problem);
    else setPhoto(file);
  };

  if (joined) {
    return (
      <div role="status" className="space-y-3 text-xs">
        <p className="font-bold text-emerald-900">
          Registered — payment and membership under review. You can sign in once the committee approves your membership.
        </p>
        <div className="flex gap-2">
          <Link href="/events" className="px-4 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-700 text-white font-bold">Back to events</Link>
          <Link href="/" className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold">Home</Link>
        </div>
      </div>
    );
  }
  if (sessionStatus === "loading" && !event.isMembershipEvent) {
    return (
      <div className="py-8 flex flex-col items-center justify-center space-y-2">
        <p role="status" className="text-xs font-semibold text-slate-500 animate-pulse">Loading event registration…</p>
      </div>
    );
  }
  if (sessionStatus === "unauthenticated" && !event.isMembershipEvent) {
    return (
      <p className="text-xs text-slate-600">
        This event is for verified members. <Link href={`/login?callbackUrl=/events/${event.slug}`} className="font-bold text-emerald-800 underline">Sign in</Link> or{" "}
        <Link href="/register" className="font-bold text-emerald-800 underline">join the association</Link>.
      </p>
    );
  }
  if (!event.isRegistrationOpen) {
    return <p role="status" className="text-xs font-bold text-rose-700">{event.closedMessage}</p>;
  }

  // The member's fee can depend on their SSC batch: the one picked below, or a signed-in member's.
  const memberBatch = needsAccount ? account.sscBatch || null : (session?.user as { batchYear?: number } | undefined)?.batchYear ?? null;
  const batchPriced = event.batchFees.length > 0 && !packageName;
  let total: ReturnType<typeof computeFee> | null = null;
  // The discount the preview uses: the biggest of the applied coupon and the automatic ones.
  let applied: PublicDiscount | null = null;
  try {
    const feeEvent = {
      registrationFee: event.registrationFeeAmount,
      extraAdultFee: event.extraAdultFee,
      childFee: event.childFee,
      packages: normalizePackages(event.packages.map((p) => ({ ...p, price: p.priceAmount }))),
      guestTypes: event.customGuestTypes ? event.guestTypes : [],
      batchFees: event.batchFees,
    };
    const choice = { packageName, guests: guestCounts, donationAmount: donation ? Number(donation) : 0 };
    const full = computeFee(feeEvent, choice, { sscBatch: memberBatch });
    for (const d of [...(coupon ? [coupon] : []), ...(offer?.automatic ?? [])]) {
      if (discountOff(d, full.memberPrice) > (applied ? discountOff(applied, full.memberPrice) : 0)) applied = d;
    }
    total = applied ? computeFee(feeEvent, choice, { sscBatch: memberBatch }, applied) : full;
  } catch {
    total = null;
  }
  const paid = (total?.total ?? 0) > 0;
  // The methods the association accepts (Admin → Payment settings); all of them only
  // when nothing is set there and the event gives its own instructions.
  const methods: string[] = event.paymentMethods.length > 0 ? event.paymentMethods : [...PAYMENT_METHODS];
  const paymentMethod = paymentMethodChoice && methods.includes(paymentMethodChoice) ? paymentMethodChoice : methods[0];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setExistingAccount(false);
    try {
      const volunteerNoteFormatted = isVolunteer
        ? `[Volunteer: ${SUBCOMMITTEES.find((s) => s.id === volunteerSubcommittee)?.name || volunteerSubcommittee}]${volunteerNotes.trim() ? ` ${volunteerNotes.trim()}` : ""}`
        : null;
      if (paid && paymentMethod !== "Cash" && !paymentReceipt) throw new Error("Attach the screenshot of your payment receipt.");
      if (paid && paymentMethod === "Bangla QR") {
        if (!/^\d{4}$/.test(payerLast4)) throw new Error("Type the last 4 digits of the number or account you paid from.");
      }
      if (needsAccount) {
        if (!photo) throw new Error("Please add a profile photo.");
        const problem = proofProblem();
        if (problem || !proof) throw new Error(problem ?? PROOF_MISSING);
      }
      // The files went ahead in pieces (lib/media/staged-uploads.ts). Still on their way:
      // the form sends itself once they are up.
      const failed = neededUploads.find((u) => u.status === "error");
      if (failed && failed.status === "error") throw new Error(failed.message);
      if (neededUploads.some((u) => u.status !== "done")) {
        setWaitingForFiles(true);
        return;
      }
      const uploadId = (u: StagedUpload) => (u.status === "done" ? u.id : null);

      setSubmitting(true);
      const turnstileToken = needsAccount ? joinBot.token ?? undefined : undefined;
      if (needsAccount) joinBot.reset();
      formId.current ??= newFormId();
      const payload = JSON.stringify({
          formId: formId.current,
          turnstileToken,
          uploadPass: neededUploads.length > 0 ? pass : undefined,
          uploads: {
            photo: needsAccount ? uploadId(photoUpload) : null,
            proof: needsAccount ? uploadId(proofUpload) : null,
            receipt: paymentReceipt ? uploadId(receiptUpload) : null,
          },
          account: needsAccount
            ? {
                ...account,
                sscBatch: Number(account.sscBatch),
                phoneVerificationToken: contactVerification?.via === "phone" ? contactVerification.token : null,
                emailVerificationToken: contactVerification?.via === "email" ? contactVerification.token : null,
              }
            : undefined,
          proof: needsAccount ? { type: proofType, note: null } : undefined,
          rsvp: {
            packageName: event.packages.length ? packageName : null,
            guests: guestCounts,
            guestPeople: Object.fromEntries(
              Object.entries(guestCounts).map(([type, n]) => [
                type,
                Array.from({ length: n }, (_, i) => ({ name: guestPeople[type]?.[i]?.name ?? "", age: guestPeople[type]?.[i]?.age ?? "" })),
              ])
            ),
            source: source ?? null,
            tshirtSize,
            mealPreference: mealPreference || null,
            notes: volunteerNoteFormatted,
            donationAmount: donation ? Number(donation) : 0,
            couponCode: coupon?.code ?? null,
            paymentMethod: paid ? paymentMethod : null,
            transactionId: paid ? transactionId : null,
            payerAccountLast4: paid && paymentMethod === "Bangla QR" ? payerLast4 : null,
            payerPaidAt: paid && paymentMethod === "Bangla QR" && payerPaidAt ? new Date(payerPaidAt).toISOString() : null,
          },
        });
      // Only the details now, a few KB. A drop or a proxy error page is tried again by
      // itself with the same form id, so a form that did arrive is never saved twice.
      const answer = await untilAnswered(
        `/api/events/${event.slug}/rsvp`,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: payload },
        {
          maxAttempts: 8,
          // "Too many attempts from your network" is shown as it is, not as a dropped connection.
          retryBusy: false,
          onRetry: (n) => setSendNote(`The connection dropped. Trying again by itself (${n})… keep this page open.`),
          isRetryAnswer: (a) => a.status === 409 && a.body.code === "SUBMISSION_IN_PROGRESS",
        }
      );
      const body = answer.body as { code?: string; error?: string; createdAccount?: unknown; registration?: MemberRegistration };
      if (answer.status < 200 || answer.status >= 300) {
        if (body.code === "EMAIL_EXISTS") setExistingAccount(true);
        // The 30-minute verification ran out while filling in the form: verify again on step 1.
        if (["PHONE_NOT_VERIFIED", "EMAIL_NOT_VERIFIED", "CONTACT_NOT_VERIFIED"].includes(body.code ?? "")) {
          setContactVerification(null);
          setPhoneRequired(true);
          setStep(1);
        }
        // The server no longer has a file (kept 24 hours) or the upload session ran out:
        // send the files again under a new pass, then the form, once.
        if (["UPLOAD_NOT_FOUND", "UPLOAD_PASS_INVALID", "UPLOAD_INCOMPLETE", "UPLOAD_PASS_MISMATCH"].includes(body.code ?? "") && !resentFiles.current) {
          resentFiles.current = true;
          setUploadPass(null);
          for (const u of neededUploads) u.retry();
          setWaitingForFiles(true);
          return;
        }
        throw new Error(body.error || "Registration failed. Please try again.");
      }
      clearDraft();
      // A new member is not signed in: the committee must approve the membership first.
      if (body.createdAccount) {
        setJoined(true);
        track("sign_up", { method: "event_registration" });
      }
      track("event_registration", { event: event.slug, new_member: Boolean(body.createdAccount), volunteer: isVolunteer });
      if (isVolunteer) {
        fetch("/api/volunteers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            // Signed-in members: the server fills these from their profile.
            ...(needsAccount ? { fullName: account.fullName, email: account.email, phone: account.phone, sscBatch: Number(account.sscBatch) } : {}),
            subcommittee: volunteerSubcommittee,
            notes: volunteerNotes.trim() || undefined,
            source: "EVENT_REGISTRATION",
          }),
        }).catch(() => {});
      }
      onRegistered(body.registration as MemberRegistration, Boolean(body.createdAccount));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
      setSendNote(null);
    }
  };

  return (
    <form ref={formRef} onSubmit={submit} className="space-y-4 scroll-mt-24">
      {needsAccount && (
        <div className="flex gap-2 text-[11px] font-bold">
          <span className={step === 1 ? "text-emerald-800" : "text-slate-400"}>1. Your details</span>
          <span className="text-slate-300">/</span>
          <span className={step === 2 ? "text-emerald-800" : "text-slate-400"}>2. Registration &amp; payment</span>
        </div>
      )}

      {showAccount && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2 flex items-center gap-4">
            <div className="w-20 h-20 shrink-0 rounded-full overflow-hidden bg-slate-100 border border-slate-300 flex items-center justify-center text-[10px] text-slate-400 text-center">
              {photoPreview ? <img loading="lazy" decoding="async" src={photoPreview} alt="Your profile photo preview" className="w-full h-full object-cover" /> : "No photo"}
            </div>
            <div className="flex-1 min-w-0">
              <label htmlFor="reg-photo" className={label}>Profile photo *</label>
              <input
                id="reg-photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => void choosePhoto(e.target.files?.[0])}
                aria-describedby="reg-photo-help"
                className="block w-full text-xs text-slate-600 file:mr-3 file:px-3 file:py-2 file:rounded-lg file:border-0 file:bg-emerald-50 file:text-emerald-800 file:font-bold"
              />
              <p id="reg-photo-help" className="text-[11px] text-slate-500 mt-1">
                A clear, recent photo of your face. It will be used on your alumni card and in association publications. JPEG, PNG or WebP, up to 5 MB, at least 600 × 600 px.
              </p>
              {account.gender === "FEMALE" && (
                <p className="text-[11px] font-semibold text-emerald-800 mt-1">
                  Your photo stays hidden from other members and visitors: they see a plain avatar. Only you and the committee see it. You can show it later in Settings.
                </p>
              )}
              {photoError && <p role="alert" className="text-[11px] font-bold text-rose-700 mt-1">{photoError}</p>}
              {photo && <UploadLine upload={photoUpload} passError={passError} />}
            </div>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="reg-name" className={label}>Full name (in English) *</label>
            <input id="reg-name" required autoComplete="name" className={input} value={account.fullName} onChange={(e) => setAccount({ ...account, fullName: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="reg-name-bn" className={label}>Name in Bangla <span className="font-normal text-slate-400">(বাংলায় নাম)</span></label>
            <input id="reg-name-bn" lang="bn" maxLength={120} placeholder="যেমন: মোঃ রহিম উদ্দিন" className={input} value={account.fullNameBn} onChange={(e) => setAccount({ ...account, fullNameBn: e.target.value })} />
          </div>
          <div>
            <label htmlFor="reg-email" className={label}>Email *</label>
            <input
              id="reg-email"
              type="email"
              required
              autoComplete="email"
              className={input}
              value={account.email}
              onChange={(e) => {
                setAccount({ ...account, email: e.target.value });
                // An email verification only holds for the address that received the code.
                if (contactVerification?.via === "email") setContactVerification(null);
              }}
            />
          </div>
          <div>
            <label htmlFor="reg-password" className={label}>Password (8+ characters) *</label>
            <PasswordInput id="reg-password" minLength={8} required autoComplete="new-password" className={input} value={account.password} onChange={(e) => setAccount({ ...account, password: e.target.value })} />
          </div>
          <ContactVerifyField
            phone={account.phone}
            onPhoneChange={(phone) => setAccount((a) => ({ ...a, phone }))}
            email={account.email}
            verification={contactVerification}
            onVerification={setContactVerification}
            showRequired={phoneRequired}
            codeRequired={codeRequired}
          />
          <div>
            <label htmlFor="reg-batch" className={label}>SSC batch *</label>
            <select id="reg-batch" required className={input} value={account.sscBatch} onChange={(e) => setAccount({ ...account, sscBatch: e.target.value })}>
              <option value="" disabled>Choose your SSC batch</option>
              {BATCH_YEARS.map((y) => <option key={y} value={y}>SSC Batch {y}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="reg-roll" className={label}>Roll number</label>
            <input id="reg-roll" inputMode="numeric" className={input} value={account.rollNumber} onChange={(e) => setAccount({ ...account, rollNumber: e.target.value })} />
          </div>
          <div>
            <label htmlFor="reg-section" className={label}>Group <span className="font-normal text-slate-400">(বিভাগ)</span></label>
            <select id="reg-section" className={input} value={account.section} onChange={(e) => setAccount({ ...account, section: e.target.value })}>
              <option value="">— Select your group —</option>
              <option value="Science">Science (বিজ্ঞান বিভাগ)</option>
              <option value="Business Studies">Business Studies (ব্যবসায় শিক্ষা / বাণিজ্য)</option>
              <option value="Humanities">Humanities (মানবিক বিভাগ)</option>
            </select>
          </div>
          <div>
            <label htmlFor="reg-gender" className={label}>Gender * <span className="font-normal text-slate-400">(লিঙ্গ)</span></label>
            <select id="reg-gender" required className={input} value={account.gender} onChange={(e) => setAccount({ ...account, gender: e.target.value })}>
              <option value="" disabled>Choose</option>
              {GENDERS.map((g) => <option key={g} value={g}>{GENDER_LABELS[g]}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="reg-blood" className={label}>Blood group <span className="font-normal text-slate-400">(optional · রক্তের গ্রুপ)</span></label>
            <select id="reg-blood" className={input} value={account.bloodGroup} onChange={(e) => setAccount({ ...account, bloodGroup: e.target.value })}>
              <option value="">Not given</option>
              {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="reg-dob" className={label}>Date of birth * <span className="font-normal text-slate-400">(জন্ম তারিখ)</span></label>
            <input
              id="reg-dob"
              type="date"
              required
              min="1916-01-01"
              max={`${new Date().getFullYear() - 10}-12-31`}
              autoComplete="bday"
              className={input}
              value={account.dateOfBirth}
              onChange={(e) => setAccount({ ...account, dateOfBirth: e.target.value })}
            />
          </div>
          <div>
            <label htmlFor="reg-profession" className={label}>Profession <span className="font-normal text-slate-400">(পেশা)</span></label>
            <input id="reg-profession" maxLength={100} autoComplete="off" placeholder="e.g. Doctor, Engineer, Business, Student" className={input} value={account.profession} onChange={(e) => setAccount({ ...account, profession: e.target.value })} />
          </div>
          <div>
            <label htmlFor="reg-designation" className={label}>Designation <span className="font-normal text-slate-400">(পদবী)</span></label>
            <input id="reg-designation" maxLength={100} autoComplete="organization-title" placeholder="e.g. Assistant Professor, Manager" className={input} value={account.designation} onChange={(e) => setAccount({ ...account, designation: e.target.value })} />
          </div>
          <div>
            <label htmlFor="reg-company" className={label}>Company / organisation <span className="font-normal text-slate-400">(কোম্পানি)</span></label>
            <input id="reg-company" maxLength={150} autoComplete="organization" className={input} value={account.company} onChange={(e) => setAccount({ ...account, company: e.target.value })} />
          </div>
          <div>
            <label htmlFor="reg-address" className={label}>Present address <span className="font-normal text-slate-400">(ঠিকানা)</span></label>
            <input id="reg-address" maxLength={255} autoComplete="street-address" placeholder="House, road, area, city" className={input} value={account.address} onChange={(e) => setAccount({ ...account, address: e.target.value })} />
          </div>
          <fieldset className="sm:col-span-2 min-w-0 p-3 rounded-xl border border-slate-300 bg-slate-50/60 space-y-3" aria-describedby="reg-proof-help">
            <legend className="px-1 text-xs font-bold text-slate-800">Proof you studied at SSGHS *</legend>
            <p id="reg-proof-help" className="text-[11px] text-slate-500">
              Only the alumni committee can see this. It is kept privately with your membership record.
            </p>
            <div>
              <label htmlFor="reg-proof-type" className={label}>Type of document *</label>
              <select id="reg-proof-type" required className={input} value={proofType} onChange={(e) => setProofType(e.target.value)}>
                <option value="">Choose a document…</option>
                {PROOF_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="reg-proof-file" className={label}>Document *</label>
              <input
                id="reg-proof-file"
                type="file"
                accept={PROOF_ACCEPT}
                onChange={(e) => chooseProof(e.target.files?.[0])}
                aria-describedby="reg-proof-file-help"
                className="block w-full min-w-0 text-xs text-slate-600 file:mr-3 file:px-3 file:py-2 file:rounded-lg file:border-0 file:bg-emerald-50 file:text-emerald-800 file:font-bold"
              />
              <p id="reg-proof-file-help" className="text-[11px] text-slate-500 mt-1">A photo or scan (JPEG, PNG or WebP) or a PDF, up to 10 MB.</p>
              {proof && (
                <div className="mt-2 flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 shrink-0 rounded-lg overflow-hidden bg-white border border-slate-300 flex items-center justify-center text-[10px] font-bold text-slate-500">
                    {proofPreview ? <img loading="lazy" decoding="async" src={proofPreview} alt="Your proof document preview" className="w-full h-full object-cover" /> : "PDF"}
                  </div>
                  <div className="min-w-0 text-[11px]">
                    <div className="font-semibold text-slate-800 truncate">{proof.name}</div>
                    <div className="text-slate-500">{formatSize(proof.size)}</div>
                  </div>
                </div>
              )}
              {proof && !proof.type.startsWith("image/") && proof.size > LARGE_PDF_BYTES && (
                <p className="text-[11px] font-semibold text-amber-800 mt-1">
                  This PDF is {formatSize(proof.size)}. On mobile data a photo of the document uploads much faster; you can choose a photo instead.
                </p>
              )}
              {proof && <UploadLine upload={proofUpload} passError={passError} />}
              {proofError && <p role="alert" className="text-[11px] font-bold text-rose-700 mt-1">{proofError}</p>}
            </div>
          </fieldset>
          <button
            type="button"
            className="sm:col-span-2 py-3.5 px-4 min-h-[48px] rounded-xl bg-emerald-800 hover:bg-emerald-700 active:scale-[0.99] text-white text-sm font-bold shadow-md transition-all cursor-pointer flex items-center justify-center"
            onClick={(e) => {
              const form = (e.currentTarget as HTMLButtonElement).form!;
              if (!photo && !photoError) setPhotoError("Please add a profile photo.");
              // The type and note are required fields (reportValidity shows those); the file is checked here.
              if (!proof && !proofError) setProofError(PROOF_MISSING);
              setPhoneRequired(!contactReady);
              if (form.reportValidity() && photo && !proofProblem() && contactReady) setStep(2);
            }}
          >
            Continue to registration &amp; payment →
          </button>
        </div>
      )}

      {showRegistration && (
        <div className="space-y-3">
          {event.packages.length > 0 && (
            <div>
              <label htmlFor="reg-package" className={label}>Package *</label>
              <select id="reg-package" className={input} value={packageName} onChange={(e) => setPackageName(e.target.value)}>
                {event.packages.map((p) => <option key={p.name} value={p.name}>{p.name} — {p.price}</option>)}
              </select>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            {event.guestTypes.map((g, i) => (
              <div key={g.name}>
                <label htmlFor={`reg-guest-${i}`} className={label}>
                  {g.name}
                  {g.price > 0 ? ` (+${formatTaka(g.price)} each)` : ""}
                </label>
                <input
                  id={`reg-guest-${i}`}
                  type="number"
                  min={0}
                  max={g.max}
                  className={input}
                  value={guestCounts[g.name] ?? 0}
                  onChange={(e) => {
                    const n = Math.max(0, Math.min(g.max, Math.floor(Number(e.target.value)) || 0));
                    setGuestCounts((c) => ({ ...c, [g.name]: n }));
                  }}
                />
                {g.max < 10 && <p className="text-[10px] text-slate-500 mt-0.5">Up to {g.max}</p>}
              </div>
            ))}
            {event.guestTypes.some((g) => (guestCounts[g.name] ?? 0) > 0) && (
              <div className="col-span-2 p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <p className="text-xs font-bold text-slate-800">Guest details <span className="font-normal text-slate-500">(name of each guest; age for children)</span></p>
                {event.guestTypes.flatMap((g, ti) =>
                  Array.from({ length: guestCounts[g.name] ?? 0 }, (_, i) => {
                    const child = isChildGuestType(g.name);
                    const which = (guestCounts[g.name] ?? 0) > 1 ? `${g.name} ${i + 1}` : g.name;
                    return (
                      <div key={`${g.name}-${i}`} className={`grid gap-2 ${child ? "grid-cols-[1fr_5.5rem]" : "grid-cols-1"}`}>
                        <div>
                          <label htmlFor={`reg-guest-${ti}-${i}-name`} className={label}>{which}: name *</label>
                          <input
                            id={`reg-guest-${ti}-${i}-name`}
                            required
                            minLength={2}
                            maxLength={100}
                            autoComplete="off"
                            className={input}
                            value={guestPeople[g.name]?.[i]?.name ?? ""}
                            onChange={(e) => setGuestPerson(g.name, i, "name", e.target.value)}
                          />
                        </div>
                        {child && (
                          <div>
                            <label htmlFor={`reg-guest-${ti}-${i}-age`} className={label}>Age *</label>
                            <input
                              id={`reg-guest-${ti}-${i}-age`}
                              type="number"
                              inputMode="numeric"
                              required
                              min={0}
                              max={MAX_CHILD_GUEST_AGE}
                              className={input}
                              value={guestPeople[g.name]?.[i]?.age ?? ""}
                              onChange={(e) => setGuestPerson(g.name, i, "age", e.target.value)}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}
            <div>
              <label htmlFor="reg-tshirt" className={label}>T-shirt size</label>
              <select id="reg-tshirt" className={input} value={tshirtSize} onChange={(e) => setTshirtSize(e.target.value)}>
                {TSHIRT_SIZES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="reg-meal" className={label}>Meal preference</label>
              <input id="reg-meal" className={input} value={mealPreference} onChange={(e) => setMealPreference(e.target.value)} placeholder="e.g. Vegetarian" />
            </div>
          </div>
          <div>
            <label htmlFor="reg-donation" className={label}>Additional donation (optional, ৳)</label>
            <input id="reg-donation" type="number" min={0} step={1} className={input} value={donation} onChange={(e) => setDonation(e.target.value)} placeholder="Any amount you'd like to give" />
          </div>

          {offer?.automatic.map((d) => (
            <p key={d.label} className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
              <strong>{d.label}:</strong> {d.type === "PERCENT" ? `${d.value}%` : formatTaka(d.value)} off your own fee
              {d.endsAt ? ` until ${new Date(d.endsAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Asia/Dhaka" })}` : ""}. Applied below.
            </p>
          ))}
          {(offer?.couponsAvailable || coupon) && (
            <div>
              <label htmlFor="reg-coupon" className={label}>Coupon code (optional)</label>
              {coupon ? (
                <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-emerald-300 bg-emerald-50 text-xs">
                  <span className="text-emerald-900">
                    <strong className="font-mono">{coupon.code}</strong> · {coupon.label}: {coupon.type === "PERCENT" ? `${coupon.value}%` : formatTaka(coupon.value)} off your own fee
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setCoupon(null);
                      setCouponInput("");
                    }}
                    className="font-bold text-emerald-800 underline shrink-0"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    id="reg-coupon"
                    className={`${input} font-mono uppercase`}
                    value={couponInput}
                    maxLength={40}
                    autoComplete="off"
                    onChange={(e) => setCouponInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        if (couponInput.trim()) void applyCoupon();
                      }
                    }}
                    placeholder="e.g. BATCH2013"
                    aria-describedby={couponError ? "reg-coupon-error" : undefined}
                  />
                  <button
                    type="button"
                    disabled={couponBusy || !couponInput.trim()}
                    onClick={() => void applyCoupon()}
                    className="px-4 rounded-xl bg-emerald-800 text-white text-xs font-bold disabled:opacity-50 shrink-0"
                  >
                    {couponBusy ? "Checking…" : "Apply"}
                  </button>
                </div>
              )}
              {couponError && <p id="reg-coupon-error" role="alert" className="mt-1 text-xs font-bold text-rose-700">{couponError}</p>}
              {coupon && applied && applied !== coupon && (
                <p className="mt-1 text-[11px] text-slate-600">{applied.label} saves you more, so it applies instead. Only one discount is used.</p>
              )}
            </div>
          )}

          {/* Volunteer Squad Opt-In */}
          <div className="p-3.5 rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50/70 to-emerald-100/30 text-xs space-y-3">
            <label className="flex items-start gap-3 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isVolunteer}
                onChange={(e) => setIsVolunteer(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded text-emerald-700 border-slate-300 focus:ring-emerald-600 focus:ring-offset-0 cursor-pointer"
              />
              <div className="flex-1">
                <span className="font-bold text-slate-900 block">
                  Join the Organizing Committee Volunteer Squad (ঐচ্ছিক স্বেচ্ছাসেবী)
                </span>
                <span className="text-[11px] text-slate-600 block mt-0.5">
                  Help during the event; the committee will contact you about tasks.
                </span>
              </div>
            </label>

            {isVolunteer && (
              <div className="pt-2 border-t border-emerald-200/60 space-y-2.5">
                <div>
                  <label htmlFor="reg-subcommittee" className={label}>
                    Preferred Committee Wing / Sub-Committee *
                  </label>
                  <select
                    id="reg-subcommittee"
                    className={input}
                    value={volunteerSubcommittee}
                    onChange={(e) => setVolunteerSubcommittee(e.target.value)}
                  >
                    {SUBCOMMITTEES.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {sub.name} — {sub.bengaliName}
                      </option>
                    ))}
                  </select>
                  {SUBCOMMITTEES.find((s) => s.id === volunteerSubcommittee) && (
                    <p className="text-[11px] text-emerald-800 mt-1 italic">
                      {SUBCOMMITTEES.find((s) => s.id === volunteerSubcommittee)?.description}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="reg-vol-notes" className={label}>
                    Relevant experience or availability notes (optional)
                  </label>
                  <input
                    id="reg-vol-notes"
                    type="text"
                    maxLength={150}
                    className={input}
                    value={volunteerNotes}
                    onChange={(e) => setVolunteerNotes(e.target.value)}
                    placeholder="e.g. Doctor on standby, photography gear, gate scanner shift"
                  />
                </div>
              </div>
            )}
          </div>

          {total && batchPriced && !memberBatch && (
            <p className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              The fee depends on your SSC batch: choose your batch above to see your total.
            </p>
          )}
          {total && !(batchPriced && !memberBatch) && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              {total.guests.length > 0 || batchPriced || total.discount > 0 ? (
                <>
                  <div className="flex justify-between">
                    <span>{total.pkg ? total.pkg.name : batchPriced ? `Alumnus (batch ${memberBatch})` : "Member"}</span>
                    <strong>{formatTaka(total.memberPrice)}</strong>
                  </div>
                  {total.discount > 0 && applied && (
                    <div className="flex justify-between text-emerald-800">
                      <span>{applied.label}{applied.code ? ` (${applied.code})` : ""}</span>
                      <strong>−{formatTaka(total.discount)}</strong>
                    </div>
                  )}
                  {total.guests.map((g) => (
                    <div key={g.name} className="flex justify-between">
                      <span>{g.name} × {g.count}</span>
                      <strong>{formatTaka(g.count * g.price)}</strong>
                    </div>
                  ))}
                  <div className="flex justify-between border-t border-slate-200 pt-1"><span>Registration</span><strong>{formatTaka(total.fee)}</strong></div>
                </>
              ) : (
                <div className="flex justify-between"><span>Registration</span><strong>{formatTaka(total.fee)}</strong></div>
              )}
              {total.donation > 0 && <div className="flex justify-between"><span>Donation</span><strong>{formatTaka(total.donation)}</strong></div>}
              <div className="flex justify-between text-sm"><span className="font-bold">Total to pay</span><strong>{formatTaka(total.total)}</strong></div>
              <div className="text-slate-500">{total.headCount} {total.headCount === 1 ? "person" : "people"}</div>
            </div>
          )}

          {paid && (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 space-y-1">
                <p className="font-bold">How to pay {total ? formatTaka(total.total) : ""}</p>
                {payment?.lines.map((line) => <p key={line}>{line}</p>)}
                {event.paymentInstructions && <p className="whitespace-pre-line pt-1">{event.paymentInstructions}</p>}
              </div>
              <div>
                <p id="reg-pay-channel" className={label}>Select Payment Channel *</p>
                <div role="group" aria-labelledby="reg-pay-channel" className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {methods.map((m) => {
                    const isSelected = paymentMethod === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setPaymentMethod(m)}
                        aria-pressed={isSelected}
                        className={`min-h-[46px] px-3 py-2 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 ${
                          isSelected
                            ? m === "bKash"
                              ? "bg-[#e2136e] text-white border-[#e2136e] shadow-sm ring-2 ring-[#e2136e]/20"
                              : m === "Nagad"
                                ? "bg-[#f7941d] text-white border-[#f7941d] shadow-sm ring-2 ring-[#f7941d]/20"
                                : m === "Bangla QR"
                                  ? "bg-[#006a4e] text-white border-[#006a4e] shadow-sm ring-2 ring-[#006a4e]/20"
                                  : m === "Bank"
                                  ? "bg-slate-900 text-white border-slate-900 shadow-sm ring-2 ring-slate-900/20"
                                  : "bg-emerald-800 text-white border-emerald-800 shadow-sm ring-2 ring-emerald-800/20"
                            : "bg-white text-slate-700 border-slate-300 hover:border-slate-400"
                        }`}
                      >
                        <span>{m}</span>
                        {isSelected && <span className="text-[10px]">✓</span>}
                      </button>
                    );
                  })}
                </div>
              </div>

              {paymentMethod === "Bangla QR" && (
                <div className="p-3.5 rounded-xl border border-[#006a4e]/30 bg-emerald-50/60 flex flex-col sm:flex-row items-center gap-4">
                  {payment?.banglaQrImage && (
                    <img loading="lazy" decoding="async" src={payment.banglaQrImage} alt="Bangla QR code for paying the association" className="w-48 h-48 shrink-0 bg-white rounded-xl border object-contain p-2" />
                  )}
                  <div className="text-[11px] text-slate-700 space-y-1.5">
                    <p className="font-bold text-[#006a4e] text-xs">Pay with Bangla QR</p>
                    {payment?.banglaQrMerchant && <p>Merchant: <strong>{payment.banglaQrMerchant}</strong></p>}
                    <p>
                      {payment?.banglaQrImage ? "Scan this code" : "Scan the association's Bangla QR code"} with any bank or mobile banking app
                      (bKash, Nagad, Rocket, Upay or your bank&apos;s app), pay <strong>{total ? formatTaka(total.total) : "the total"}</strong>,
                      then fill in the details from your payment receipt below.
                    </p>
                    <p>
                      The transaction ID in your app is different from the one the association receives; that&apos;s normal. We match your
                      payment by the <strong>last 4 digits</strong> of the number you paid from and the <strong>time</strong>.
                    </p>
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="reg-trx" className={label}>
                  {paymentMethod === "Cash"
                    ? "Cash Voucher / Receipt Serial No. *"
                    : paymentMethod === "Bangla QR"
                      ? "Transaction ID shown in your app"
                      : `${paymentMethod} Transaction ID (TrxID) *`}
                </label>
                <input
                  id="reg-trx"
                  required={paymentMethod !== "Bangla QR"}
                  className={input}
                  value={transactionId}
                  onChange={(e) => setTransactionId(e.target.value)}
                  placeholder={paymentMethod === "Cash" ? "e.g. CASH-2026-0042" : "e.g. 9AB3XK1LQ"}
                />
                {ocrDetectedTrx && (
                  <span className="text-[10px] text-emerald-700 font-bold block mt-1">
                    ✨ Auto-detected from receipt: {ocrDetectedTrx}
                  </span>
                )}
              </div>

              {paymentMethod === "Bangla QR" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="reg-last4" className={label}>Last 4 digits of the number you paid from *</label>
                    <input
                      id="reg-last4"
                      required
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={4}
                      pattern="\d{4}"
                      className={input}
                      value={payerLast4}
                      onChange={(e) => setPayerLast4(e.target.value.replace(/\D/g, "").slice(0, 4))}
                      placeholder="e.g. 5517"
                    />
                    <p className="text-[10px] text-slate-500 mt-1">The bKash, Nagad, Rocket or bank account number the money left from.</p>
                  </div>
                  <div>
                    <label htmlFor="reg-paid-at" className={label}>Payment date and time</label>
                    <input
                      id="reg-paid-at"
                      type="datetime-local"
                      className={input}
                      value={payerPaidAt}
                      onChange={(e) => setPayerPaidAt(e.target.value)}
                    />
                    <p className="text-[10px] text-slate-500 mt-1">As shown on your payment receipt.</p>
                  </div>
                </div>
              )}

              {/* Payment Proof Screenshot Upload with OCR */}
              <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/80 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="reg-receipt" className={label}>
                    {paymentMethod === "Cash" ? "Upload Payment Proof Screenshot (Optional)" : "Payment screenshot *"}
                  </label>
                  {isScanningReceipt && (
                    <span className="text-[10px] text-amber-700 font-semibold animate-pulse">
                      🤖 Scanning with OCR…
                    </span>
                  )}
                </div>
                <input
                  id="reg-receipt"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={(e) => void chooseReceipt(e.target.files?.[0])}
                  className="block w-full text-xs text-slate-600 file:mr-3 file:px-3 file:py-1.5 file:rounded-lg file:border-0 file:bg-emerald-100 file:text-emerald-900 file:font-bold cursor-pointer"
                />
                <p className="text-[10px] text-slate-500">
                  The screenshot of your payment receipt from your bKash, Nagad, Rocket or bank app, showing the amount and time
                  (JPEG, PNG, WebP or PDF, up to 10 MB).
                </p>
                {paymentReceiptPreview && (
                  <div className="mt-2 flex items-center gap-3 p-2 bg-white rounded-lg border border-slate-200">
                    <img loading="lazy" decoding="async"
                      src={paymentReceiptPreview}
                      alt="Payment receipt preview"
                      className="w-12 h-12 object-cover rounded-md border border-slate-200 shrink-0"
                    />
                    <div className="text-xs">
                      <div className="font-semibold text-slate-800">{paymentReceipt?.name}</div>
                      <div className="text-[10px] text-emerald-600 font-bold">✓ Screenshot attached for faster verification</div>
                    </div>
                  </div>
                )}
                {paymentReceipt && <UploadLine upload={receiptUpload} passError={passError} />}
              </div>
            </div>
          )}

          {sendNote && (
            <p role="status" aria-live="polite" className="text-xs font-bold text-amber-700">{sendNote}</p>
          )}
          {waitingForFiles && (
            <p role="status" aria-live="polite" className="text-xs font-bold text-emerald-800">
              Your files are still uploading{shareText ? ` (${shareText.trim()})` : ""}. The form sends itself when they are done; keep this page open.
            </p>
          )}
          {error && (
            <p role="alert" className="text-xs font-bold text-rose-700">
              {error}{" "}
              {existingAccount && <Link href={`/login?callbackUrl=/events/${event.slug}`} className="underline">Sign in</Link>}
            </p>
          )}

          {needsAccount && joinBot.widget}
          <p className="text-[10px] text-slate-500">
            Your answers are kept on this phone until the form is sent, so nothing is lost if the page closes (never your password or your files).
            {filesUploading && !waitingForFiles ? " Your files are uploading in the background; you can press the button any time." : ""}
          </p>

          <div className="flex gap-2.5 pt-2">
            {needsAccount && (
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-5 py-3 min-h-[48px] rounded-xl bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
              >
                Back
              </button>
            )}
            <button
              type="submit"
              disabled={submitting || waitingForFiles || !total || !joinBot.ready}
              className="flex-1 py-3 px-5 min-h-[48px] rounded-xl bg-emerald-800 hover:bg-emerald-700 active:scale-[0.99] text-white text-sm font-bold shadow-md disabled:opacity-50 transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              {submitting ? (
                <span>Submitting RSVP…</span>
              ) : waitingForFiles ? (
                <span>Uploading your files…{shareText}</span>
              ) : event.isMembershipEvent && needsAccount ? (
                <span>Join প্রাক্তন সবুজিয়ান পরিষদ &amp; Register</span>
              ) : (
                <span>Complete Registration &amp; RSVP</span>
              )}
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
