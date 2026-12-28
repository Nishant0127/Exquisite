"use client";

import { useEffect, useMemo, useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { formatIstDateTime } from "@/lib/slots";

type JoinStatus = {
  status: string;
  first_name: string;
  slot_iso: string | null;
  ready: boolean;
  room_url: string | null;
};

const INVALID_MESSAGE =
  "We could not find this invitation. Please reply to pn@exquisite.living and the ExQuisite Living team will help you.";

function formatCountdown(ms: number): string {
  if (ms <= 0) return "Starting now";
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  parts.push(`${hours}h`, `${minutes}m`, `${seconds}s`);
  return parts.join(" ");
}

export function JoinFlow({ token }: { token: string }) {
  const [loading, setLoading] = useState(true);
  const [invalid, setInvalid] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [join, setJoin] = useState<JoinStatus | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const response = await fetch(`/api/join/${encodeURIComponent(token)}/status`, {
          cache: "no-store",
        });
        if (response.status === 404) {
          if (!cancelled) {
            setInvalid(true);
            setJoin(null);
          }
          return;
        }
        if (!response.ok) {
          throw new Error("Unable to load this joining page.");
        }
        const data = (await response.json()) as JoinStatus;
        if (cancelled) return;
        setJoin(data);
        setInvalid(false);
        setError(null);
      } catch {
        if (!cancelled) setError("Unable to load this joining page. Please try again in a moment.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    const poll = window.setInterval(() => {
      void load();
    }, 15000);
    return () => {
      cancelled = true;
      window.clearInterval(poll);
    };
  }, [token]);

  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(tick);
  }, []);

  const booked = join?.status === "booked" || join?.status === "rescheduled";
  const slotMs = join?.slot_iso ? new Date(join.slot_iso).getTime() : Number.NaN;
  const countdown = Number.isNaN(slotMs) ? null : formatCountdown(slotMs - now);
  const roomUrl = join?.ready && join.room_url?.startsWith("https://") ? join.room_url : null;

  useEffect(() => {
    if (!roomUrl) return;
    const timer = window.setTimeout(() => {
      window.location.assign(roomUrl);
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [roomUrl]);

  const slotLabel = useMemo(
    () => (join?.slot_iso ? formatIstDateTime(join.slot_iso) : null),
    [join?.slot_iso],
  );

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col px-5 pb-16">
      <SiteHeader />

      {loading ? (
        <p className="mt-16 text-center text-charcoal-soft">Preparing your joining page…</p>
      ) : null}

      {invalid ? (
        <section className="mt-10 rounded-3xl border border-[var(--line)] bg-paper px-6 py-10 text-center">
          <h1 className="font-serif text-3xl text-charcoal">Invitation not found</h1>
          <p className="mt-5 leading-relaxed text-charcoal-soft">{INVALID_MESSAGE}</p>
        </section>
      ) : null}

      {error && !join ? <p className="mt-10 text-center text-charcoal-soft">{error}</p> : null}

      {join && !invalid ? (
        <section className="mt-8">
          <h1 className="font-serif text-4xl leading-tight text-charcoal">Welcome, {join.first_name}</h1>

          {!booked ? (
            <div className="mt-8 rounded-3xl border border-[var(--line)] bg-paper px-6 py-8">
              <p className="text-[0.7rem] tracking-[0.24em] uppercase text-gold">Choose a time</p>
              <h2 className="mt-3 font-serif text-[1.7rem] leading-snug text-charcoal sm:text-3xl">
                Your conversation is not booked yet
              </h2>
              <p className="mt-5 leading-relaxed text-charcoal-soft">
                Please pick a time first. After you confirm, this joining page will open your live room
                with Maya 10 minutes before the session.
              </p>
              <a
                href={`/book/${encodeURIComponent(token)}`}
                className="mt-6 inline-flex w-full items-center justify-center rounded-full bg-charcoal px-5 py-3.5 text-sm tracking-[0.16em] uppercase text-ivory"
              >
                Choose a time
              </a>
            </div>
          ) : null}

          {booked && roomUrl ? (
            <div className="mt-8 rounded-3xl border border-[var(--line)] bg-paper px-6 py-8 text-center">
              <p className="text-[0.7rem] tracking-[0.24em] uppercase text-gold">Ready</p>
              <h2 className="mt-3 font-serif text-[1.7rem] leading-snug text-charcoal sm:text-3xl">
                Your conversation with Maya is ready
              </h2>
              {slotLabel ? <p className="mt-4 text-charcoal-soft">{slotLabel}</p> : null}
              <a
                href={roomUrl}
                className="mt-7 inline-flex w-full items-center justify-center rounded-full bg-charcoal px-5 py-3.5 text-sm tracking-[0.16em] uppercase text-ivory"
              >
                Join conversation with Maya
              </a>
              <p className="mt-4 text-sm leading-relaxed text-charcoal-soft">
                Opening your room in a moment…
              </p>
            </div>
          ) : null}

          {booked && !roomUrl ? (
            <div className="mt-8 rounded-3xl border border-[var(--line)] bg-paper px-6 py-8">
              <p className="text-[0.7rem] tracking-[0.24em] uppercase text-gold">Confirmed</p>
              <h2 className="mt-3 font-serif text-[1.7rem] leading-snug text-charcoal sm:text-3xl">
                {slotLabel ?? "Your time is confirmed"}
              </h2>
              {countdown ? (
                <p className="mt-5 font-serif text-2xl text-charcoal" aria-live="polite">
                  {countdown}
                </p>
              ) : null}
              <p className="mt-5 leading-relaxed text-charcoal-soft">
                Your room opens automatically 10 minutes before your scheduled slot. This page refreshes
                on its own, so you can keep it open and join as soon as Maya is ready.
              </p>
            </div>
          ) : null}
        </section>
      ) : null}
    </main>
  );
}
