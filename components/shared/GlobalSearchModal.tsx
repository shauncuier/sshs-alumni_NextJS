"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Search, X, User, Calendar, Layers, ArrowRight } from "lucide-react";
import type { EventItem } from "@/lib/data";
import { avatarAt } from "@/lib/avatar";

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

// Shapes returned by /api/alumni and /api/batches; profile fields are optional in the database.
interface SearchAlumnus {
  id: string;
  fullName: string;
  sscBatch: number;
  profession: string | null;
  company: string | null;
  locationCity: string | null;
  avatarUrl: string | null;
}

interface SearchBatch {
  year: number;
  name: string;
  tagline: string;
  totalAlumni: number;
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} failed (${res.status})`);
  return res.json();
}

const matches = (value: string | null | undefined, q: string) => !!value && value.toLowerCase().includes(q);

export default function GlobalSearchModal({ isOpen, onClose }: GlobalSearchModalProps) {
  const [query, setQuery] = useState("");
  // Alumni are searched on the server: the directory is too big to load whole (544 members on
  // 2026-12-14, the old 200-member download only held the oldest batches) and the server also
  // matches Bangla names. `alumniFor` is the query the current results belong to.
  const [alumni, setAlumni] = useState<SearchAlumnus[]>([]);
  const [alumniTotal, setAlumniTotal] = useState(0);
  const [alumniFor, setAlumniFor] = useState("");
  const [alumniError, setAlumniError] = useState(false);
  const [batches, setBatches] = useState<SearchBatch[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  useEffect(() => {
    if (!isOpen || loaded) return;
    Promise.all([
      getJson<{ batches: SearchBatch[] }>("/api/batches"),
      getJson<{ events: EventItem[] }>("/api/events"),
    ])
      .then(([b, e]) => {
        setBatches(b.batches);
        setEvents(e.events);
        setLoadError(false);
        setLoaded(true);
      })
      .catch(() => setLoadError(true));
  }, [isOpen, loaded]);

  const q = query.trim().toLowerCase();

  // Ask the server once typing pauses; a reply for an older query is dropped.
  useEffect(() => {
    if (!isOpen || q.length < 2) return;
    let stale = false;
    const timer = setTimeout(() => {
      getJson<{ alumni: SearchAlumnus[]; total: number }>(`/api/alumni?limit=8&q=${encodeURIComponent(q)}`)
        .then((a) => {
          if (stale) return;
          setAlumni(a.alumni);
          setAlumniTotal(a.total);
          setAlumniError(false);
          setAlumniFor(q);
        })
        .catch(() => {
          if (stale) return;
          setAlumniError(true);
          setAlumniFor(q);
        });
    }, 250);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [isOpen, q]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        onClose();
      }
    };
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // Results shown only once they belong to what is typed now; until then the search is still running.
  const alumniReady = q.length >= 2 && alumniFor === q;
  const filteredAlumni = alumniReady && !alumniError ? alumni : [];
  const alumniSearching = q.length >= 2 && !alumniReady;

  // Only batches with registered members are worth surfacing; the rest are empty pages.
  const filteredBatches = q
    ? batches.filter(
        (b) => b.totalAlumni > 0 && (matches(b.name, q) || String(b.year).includes(q) || matches(b.tagline, q))
      )
    : [];

  const filteredEvents = q
    ? events.filter((e) => matches(e.title, q) || matches(e.venue, q) || matches(e.category, q))
    : [];

  const totalResults = filteredAlumni.length + filteredBatches.length + filteredEvents.length;
  const alumniCount = alumniReady && !alumniError ? alumniTotal : 0;

  // Suggest the batches that actually have members, largest first.
  const suggestions = batches
    .filter((b) => b.totalAlumni > 0)
    .sort((a, b) => b.totalAlumni - a.totalAlumni)
    .slice(0, 5)
    .map((b) => `Batch ${b.year}`);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center pt-16 sm:pt-24 px-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in"
      onMouseDown={(e) => {
        // Only a press that starts on the backdrop itself closes; a drag-select out of the input must not.
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search the alumni community"
        className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[80vh]"
      >
        {/* Search Input Bar */}
        <div className="flex items-center px-4 py-3.5 border-b border-slate-100 bg-slate-50/50">
          <Search className="w-5 h-5 text-emerald-700 mr-3 shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search alumni, batches, or events..."
            className="w-full bg-transparent text-slate-800 placeholder-slate-400 focus:outline-none text-base"
            autoFocus
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Results Area */}
        <div className="overflow-y-auto p-4 space-y-5">
          {q && (loadError || (alumniReady && alumniError)) && (
            <p role="alert" className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
              Search data couldn&apos;t be loaded. Please close search and try again.
            </p>
          )}
          {!query && (
            <div className="py-12 text-center text-slate-400">
              <p className="text-sm font-medium">Type to search the Sabuj Shikshayatan community...</p>
              <div className="flex flex-wrap justify-center gap-2 mt-4">
                {suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    onClick={() => setQuery(suggestion)}
                    className="text-xs bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 text-slate-600 px-3 py-1.5 rounded-full transition-colors"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}

          {q && alumniSearching && totalResults === 0 && (
            <p className="py-12 text-center text-sm text-slate-400" aria-live="polite">Searching…</p>
          )}

          {q && !alumniSearching && totalResults === 0 && (
            <div className="py-12 text-center text-slate-400">
              <p className="text-base font-medium text-slate-600">No results found for &ldquo;{query}&rdquo;</p>
              <p className="text-sm mt-1">Try searching by batch year (e.g. 2008), profession, or classmate name.</p>
            </div>
          )}

          {/* Alumni Matches */}
          {filteredAlumni.length > 0 && (
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-800 mb-2 px-1">
                <User className="w-3.5 h-3.5" /> Alumni ({alumniCount})
              </div>
              <div className="space-y-1">
                {filteredAlumni.slice(0, 4).map((alumnus) => (
                  <Link
                    key={alumnus.id}
                    href={`/alumni?q=${encodeURIComponent(alumnus.fullName)}`}
                    onClick={onClose}
                    className="flex items-center justify-between p-2.5 rounded-xl hover:bg-emerald-50/80 transition-colors group"
                  >
                    <div className="flex items-center gap-3">
                      <img loading="lazy" decoding="async"
                        src={avatarAt(alumnus.avatarUrl, 40, alumnus.fullName)}
                        alt={alumnus.fullName}
                        className="w-10 h-10 rounded-full object-cover border border-emerald-200"
                      />
                      <div>
                        <div className="font-semibold text-slate-900 group-hover:text-emerald-800 text-sm">
                          {alumnus.fullName}
                        </div>
                        <div className="text-xs text-slate-500">
                          {[`SSC '${alumnus.sscBatch}`, alumnus.profession, alumnus.locationCity].filter(Boolean).join(" • ")}
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-emerald-700 transition-colors" />
                  </Link>
                ))}
              </div>
              {alumniCount > 4 && (
                <Link
                  href={`/alumni?q=${encodeURIComponent(query.trim())}`}
                  onClick={onClose}
                  className="mt-1 inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:underline"
                >
                  See all {alumniCount} in the directory <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>
          )}

          {/* Batches Matches */}
          {filteredBatches.length > 0 && (
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-800 mb-2 px-1">
                <Layers className="w-3.5 h-3.5" /> Batches ({filteredBatches.length})
              </div>
              <div className="space-y-1">
                {filteredBatches.slice(0, 3).map((batch) => (
                  <Link
                    key={batch.year}
                    href={`/batches/${batch.year}`}
                    onClick={onClose}
                    className="flex items-center justify-between p-2.5 rounded-xl hover:bg-emerald-50/80 transition-colors group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-emerald-900 text-amber-300 font-bold text-xs flex items-center justify-center">
                        &apos;{String(batch.year).slice(-2)}
                      </div>
                      <div>
                        <div className="font-semibold text-slate-900 group-hover:text-emerald-800 text-sm">
                          {batch.name}
                        </div>
                        <div className="text-xs text-slate-500">
                          {batch.totalAlumni} {batch.totalAlumni === 1 ? "Member" : "Members"}
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-emerald-700 transition-colors" />
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Events Matches */}
          {filteredEvents.length > 0 && (
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-800 mb-2 px-1">
                <Calendar className="w-3.5 h-3.5" /> Events ({filteredEvents.length})
              </div>
              <div className="space-y-1">
                {filteredEvents.slice(0, 3).map((evt) => (
                  <Link
                    key={evt.id}
                    href={`/events/${evt.slug ?? evt.id}`}
                    onClick={onClose}
                    className="flex items-center justify-between p-2.5 rounded-xl hover:bg-emerald-50/80 transition-colors group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 font-bold text-xs flex flex-col items-center justify-center leading-tight">
                        <span>{new Date(evt.date).getDate()}</span>
                        <span className="text-[10px] uppercase">{new Date(evt.date).toLocaleString("default", { month: "short" })}</span>
                      </div>
                      <div>
                        <div className="font-semibold text-slate-900 group-hover:text-emerald-800 text-sm">
                          {evt.title}
                        </div>
                        <div className="text-xs text-slate-500">
                          {evt.venue} • {evt.attendeesCount} Registered
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-emerald-700 transition-colors" />
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer info */}
        <div className="p-3 border-t border-slate-100 bg-slate-50 flex items-center justify-between text-xs text-slate-400">
          <span>Press <kbd className="px-1.5 py-0.5 bg-slate-200 text-slate-600 rounded text-[10px]">ESC</kbd> to exit</span>
          <span className="text-emerald-700 font-medium">প্রাক্তন সবুজিয়ান পরিষদ Global Search</span>
        </div>
      </div>
    </div>
  );
}
