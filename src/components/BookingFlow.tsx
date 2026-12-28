"use client";

import { useEffect, useMemo, useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { downloadJoinCalendarInvite } from "@/lib/ics";
import { joinUrlFor } from "@/lib/join";

type SlotOption = {
  iso: string;
  dayKey: string;
  dateLabel: string;
  timeLabel: string;
};

type BookingState = {
  first_name: string;
  status: string;
  slot_iso: string | null;
  slot_label: string | null;
  slots: SlotOption[];
};

const DISCLOSURE =
  "This ~20-minute preliminary conversation will be conducted by Maya, ExQuisite Living's AI assistant, on behalf of Nishant Jairath. The session will be recorded and transcribed so that Nishant and the ExQuisite team can review it.";

const CONSENT =
  "I understand this conversation is conducted by an AI assistant and will be recorded and transcribed for the ExQuisite Living team.";

const INVALID_MESSAGE =
  "We could not find this invitation. Please reply to pn@exquisite.living and the ExQuisite Living team will help you.";

export function BookingFlow({ token }: { token: string }) {
  const [loading, setLoading] = useState(true);
  const [invalid, setInvalid] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [booking, setBooking] = useState<BookingState | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [changing, setChanging] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(`/api/booking/${encodeURIComponent(token)}`, {
          cache: "no-store",
        });
        if (response.status === 404) {
          if (!cancelled) setInvalid(true);
          return;
        }
        if (!response.ok) {
          throw new Error("Unable to load this invitation.");
        }
        const data = (await response.json()) as BookingState;
        if (cancelled) return;
        setBooking(data);
        setSelected(data.slot_iso);
        setConfirmed(Boolean(data.slot_iso) && (data.status === "booked" || data.status === "rescheduled"));
      } catch {
        if (!cancelled) setError("Unable to load this invitation. Please try again in a moment.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const grouped = useMemo(() => {
    const days: { dayKey: string; dateLabel: string; slots: SlotOption[] }[] = [];
    for (const slot of booking?.slots ?? []) {
      const last = days[days.length - 1];
      if (!last || last.dayKey !== slot.dayKey) {
        days.push({ dayKey: slot.dayKey, dateLabel: slot.dateLabel, slots: [slot] });
      } else {
        last.slots.push(slot);
      }
    }
    return days;
  }, [booking]);

  async function confirm() {
    if (!selected || !consent || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch(`/api/booking/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slot_iso: selected, consent: true }),
      });
      const data = (await response.json()) as { error?: string; slot_iso?: string; slot_label?: string; status?: string; first_name?: string };
      if (!response.ok) {
        setError(data.error ?? "Unable to confirm this time. Please choose another.");
        return;
      }
      setBooking((current) =>
        current
          ? {
              ...current,
              status: data.status ?? current.status,
              slot_iso: data.slot_iso ?? selected,
              slot_label: data.slot_label ?? current.slot_label,
            }
          : current,
      );
      setConfirmed(true);
      setChanging(false);
    } catch {
      setError("Unable to confirm this time. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const closed = booking?.status === "completed" || booking?.status === "declined";
  const showPicker = booking && !closed && (!confirmed || changing);
  const joinUrl = joinUrlFor(token);

  async function copyJoinUrl() {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col px-5 pb-16">
      <SiteHeader />

      {loading ? (
        <p className="mt-16 text-center text-charcoal-soft">Preparing your invitation…</p>
      ) : null}

      {invalid ? (
        <section className="mt-10 rounded-3xl border border-[var(--line)] bg-paper px-6 py-10 text-center">
          <h1 className="font-serif text-3xl text-charcoal">Invitation not found</h1>
          <p className="mt-5 leading-relaxed text-charcoal-soft">{INVALID_MESSAGE}</p>
        </section>
      ) : null}

      {error && !booking ? (
        <p className="mt-10 text-center text-charcoal-soft">{error}</p>
      ) : null}

      {booking && !invalid ? (
        <section className="mt-8">
          <h1 className="font-serif text-4xl leading-tight text-charcoal">Welcome, {booking.first_name}</h1>
          <p className="mt-3 text-charcoal-soft">Choose a time that suits you. All times are India Standard Time.</p>

          {closed ? (
            <div className="mt-8 rounded-3xl border border-[var(--line)] bg-paper px-6 py-8">
              <p className="leading-relaxed text-charcoal-soft">
                This invitation is no longer open for booking. Please reply to{" "}
                <a className="text-gold underline decoration-gold/40 underline-offset-4" href="mailto:pn@exquisite.living">
                  pn@exquisite.living
                </a>{" "}
                if you need assistance.
              </p>
            </div>
          ) : null}

          {confirmed && !changing && booking.slot_label ? (
            <div className="mt-8 rounded-3xl border border-[var(--line)] bg-paper px-6 py-8">
              <p className="text-[0.7rem] tracking-[0.24em] uppercase text-gold">Confirmed</p>
              <h2 className="mt-3 font-serif text-[1.7rem] leading-snug text-charcoal sm:text-3xl">
                {booking.slot_label}
              </h2>
              <p className="mt-5 leading-relaxed text-charcoal-soft">
                Your personal joining link opens your live room with Maya 10 minutes before your chosen
                date and time.
              </p>
              <p className="mt-4 break-all rounded-2xl border border-[var(--line)] bg-ivory px-4 py-3 text-sm text-charcoal">
                {joinUrl}
              </p>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => void copyJoinUrl()}
                  className="w-full rounded-full bg-charcoal px-5 py-3 text-sm tracking-wide text-ivory"
                >
                  {copied ? "Copied" : "Copy joining link"}
                </button>
                <a
                  href={`/join/${encodeURIComponent(token)}`}
                  className="inline-flex w-full items-center justify-center rounded-full border border-gold/50 px-5 py-3 text-sm tracking-wide text-charcoal"
                >
                  Open joining page
                </a>
              </div>
              {booking.slot_iso ? (
                <button
                  type="button"
                  onClick={() =>
                    downloadJoinCalendarInvite({
                      token,
                      firstName: booking.first_name,
                      slotIso: booking.slot_iso as string,
                    })
                  }
                  className="mt-3 w-full rounded-full border border-gold/50 px-5 py-3 text-sm tracking-wide text-charcoal"
                >
                  Add to calendar
                </button>
              ) : null}
              <p className="mt-4 text-sm leading-relaxed text-charcoal-soft">
                You may return to this same link at any time to choose a different time.
              </p>
              <button
                type="button"
                onClick={() => {
                  setChanging(true);
                  setConsent(false);
                  setError(null);
                }}
                className="mt-6 w-full rounded-full border border-gold/50 px-5 py-3 text-sm tracking-wide text-charcoal"
              >
                Choose a different time
              </button>
            </div>
          ) : null}

          {showPicker ? (
            <>
              <aside className="mt-7 rounded-2xl border border-gold/30 bg-[#f3ead8] px-4 py-4 text-sm leading-relaxed text-charcoal">
                {DISCLOSURE}
              </aside>

              {booking.slot_label && changing ? (
                <p className="mt-5 text-sm text-charcoal-soft">Currently booked: {booking.slot_label}</p>
              ) : null}

              <div className="mt-7 space-y-6">
                {grouped.length === 0 ? (
                  <p className="text-charcoal-soft">No times are available in the next seven days. Please reply to pn@exquisite.living.</p>
                ) : (
                  grouped.map((day) => (
                    <div key={day.dayKey}>
                      <h2 className="mb-3 font-serif text-xl text-charcoal">{day.dateLabel}</h2>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {day.slots.map((slot) => {
                          const active = selected === slot.iso;
                          return (
                            <button
                              key={slot.iso}
                              type="button"
                              onClick={() => setSelected(slot.iso)}
                              className={`rounded-2xl border px-3 py-3 text-sm transition ${
                                active
                                  ? "border-gold bg-charcoal text-ivory"
                                  : "border-[var(--line)] bg-paper text-charcoal"
                              }`}
                            >
                              {slot.timeLabel}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))
                )}
              </div>

              <label className="mt-8 flex items-start gap-3 text-sm leading-relaxed text-charcoal">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(event) => setConsent(event.target.checked)}
                  className="mt-1 h-4 w-4 accent-[var(--gold)]"
                />
                <span>{CONSENT}</span>
              </label>

              {error ? <p className="mt-4 text-sm text-[#8a3b2a]">{error}</p> : null}

              <button
                type="button"
                disabled={!selected || !consent || submitting}
                onClick={() => void confirm()}
                className="mt-6 w-full rounded-full bg-charcoal px-5 py-3.5 text-sm tracking-[0.16em] uppercase text-ivory disabled:cursor-not-allowed disabled:opacity-40"
              >
                {submitting ? "Confirming…" : changing ? "Confirm new time" : "Confirm this time"}
              </button>
            </>
          ) : null}
        </section>
      ) : null}
    </main>
  );
}
