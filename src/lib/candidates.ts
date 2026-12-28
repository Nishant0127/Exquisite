import { sql } from "./db";
import { joinUrlFor, normalizeIso } from "./join";
import { isBookableSlot, listBookableSlots, type SlotOption } from "./slots";

export const STATUSES = ["invited", "booked", "rescheduled", "completed", "declined"] as const;
export type CandidateStatus = (typeof STATUSES)[number];

export type CandidateRow = {
  token: string;
  first_name: string;
  email: string;
  group_label: string | null;
  status: CandidateStatus;
  slot_iso: Date | string | null;
  booked_at: Date | string | null;
  consent_given_at: Date | string | null;
  room_sent: boolean;
  interview_url: string | null;
  tavus_conversation_id: string | null;
  room_url: string | null;
  room_slot_iso: string | null;
  created_at: Date | string;
  updated_at: Date | string;
};

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{8,128}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidToken(token: string): boolean {
  return TOKEN_PATTERN.test(token);
}

export function isValidEmail(email: string): boolean {
  return email.length <= 254 && EMAIL_PATTERN.test(email);
}

function toIso(value: Date | string | null): string | null {
  if (value == null) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function serializeCandidate(row: CandidateRow) {
  return {
    token: row.token,
    first_name: row.first_name,
    email: row.email,
    group_label: row.group_label,
    status: row.status,
    slot_iso: toIso(row.slot_iso),
    booked_at: toIso(row.booked_at),
    consent_given_at: toIso(row.consent_given_at),
    room_sent: Boolean(row.room_sent),
    interview_url: row.interview_url,
    tavus_conversation_id: row.tavus_conversation_id,
    room_url: row.room_url,
    room_slot_iso: row.room_slot_iso,
    join_url: joinUrlFor(row.token),
    updated_at: toIso(row.updated_at),
  };
}

export async function findCandidate(token: string): Promise<CandidateRow | null> {
  const rows = await sql<CandidateRow>("select * from candidates where token = $1", [token]);
  return rows[0] ?? null;
}

export async function listCandidates(): Promise<CandidateRow[]> {
  return sql<CandidateRow>("select * from candidates order by updated_at desc, token asc");
}

export async function takenSlots(exceptToken: string): Promise<Set<string>> {
  const rows = await sql<{ slot_iso: Date | string }>(
    `select slot_iso from candidates
     where slot_iso is not null
       and token <> $1
       and status in ('booked', 'rescheduled')`,
    [exceptToken],
  );
  return new Set(rows.map((row) => toIso(row.slot_iso)).filter((iso): iso is string => iso !== null));
}

export async function availableSlotsFor(token: string, now = new Date()): Promise<SlotOption[]> {
  const taken = await takenSlots(token);
  return listBookableSlots(now).filter((slot) => !taken.has(slot.iso));
}

export type UpsertCandidate = {
  token: string;
  first_name: string;
  email: string;
  group_label: string | null;
};

export async function upsertCandidates(candidates: UpsertCandidate[]): Promise<void> {
  for (const candidate of candidates) {
    await sql(
      `insert into candidates (token, first_name, email, group_label, status, updated_at)
       values ($1, $2, $3, $4, 'invited', now())
       on conflict (token) do update set
         first_name = excluded.first_name,
         email = excluded.email,
         group_label = excluded.group_label,
         updated_at = now()`,
      [candidate.token, candidate.first_name, candidate.email, candidate.group_label],
    );
  }
}

export async function bookSlot(
  token: string,
  slotIso: string,
  now = new Date(),
): Promise<{ ok: true; row: CandidateRow } | { ok: false; status: number; error: string }> {
  const candidate = await findCandidate(token);
  if (!candidate) {
    return { ok: false, status: 404, error: "Invitation not found" };
  }
  if (candidate.status === "completed" || candidate.status === "declined") {
    return { ok: false, status: 409, error: "This invitation is no longer open for booking" };
  }

  const normalized = new Date(slotIso).toISOString();
  if (!isBookableSlot(normalized, now)) {
    return { ok: false, status: 400, error: "That time is no longer available" };
  }

  const taken = await takenSlots(token);
  if (taken.has(normalized)) {
    return { ok: false, status: 409, error: "That time has just been taken. Please choose another." };
  }

  const alreadyBooked = candidate.status === "booked" || candidate.status === "rescheduled";
  const currentSlot = toIso(candidate.slot_iso);
  const nextStatus: CandidateStatus =
    alreadyBooked && currentSlot !== normalized ? "rescheduled" : alreadyBooked ? candidate.status : "booked";

  const rows = await sql<CandidateRow>(
    `update candidates
     set slot_iso = $2,
         status = $3,
         consent_given_at = now(),
         booked_at = now(),
         room_url = case
           when slot_iso is distinct from $2::timestamptz then null
           else room_url
         end,
         room_slot_iso = case
           when slot_iso is distinct from $2::timestamptz then null
           else room_slot_iso
         end,
         updated_at = now()
     where token = $1
       and status not in ('completed', 'declined')
       and not exists (
         select 1 from candidates other
         where other.token <> $1
           and other.slot_iso = $2
           and other.status in ('booked', 'rescheduled')
       )
     returning *`,
    [token, normalized, nextStatus],
  );

  if (!rows[0]) {
    return { ok: false, status: 409, error: "That time has just been taken. Please choose another." };
  }
  return { ok: true, row: rows[0] };
}

export async function recordRoom(
  token: string,
  interviewUrl: string,
  conversationId: string,
): Promise<CandidateRow | null> {
  const rows = await sql<CandidateRow>(
    `update candidates
     set interview_url = $2,
         tavus_conversation_id = $3,
         room_sent = true,
         updated_at = now()
     where token = $1
     returning *`,
    [token, interviewUrl, conversationId],
  );
  return rows[0] ?? null;
}

export async function recordJoinRoom(
  token: string,
  roomUrl: string,
  slotIso: string,
): Promise<CandidateRow | null> {
  const normalizedSlot = normalizeIso(slotIso);
  if (!normalizedSlot) return null;
  const rows = await sql<CandidateRow>(
    `update candidates
     set room_url = $2,
         room_slot_iso = $3,
         interview_url = $2,
         room_sent = true,
         updated_at = now()
     where token = $1
     returning *`,
    [token, roomUrl, normalizedSlot],
  );
  return rows[0] ?? null;
}

export async function updateStatus(token: string, status: CandidateStatus): Promise<CandidateRow | null> {
  const rows = await sql<CandidateRow>(
    `update candidates
     set status = $2,
         updated_at = now()
     where token = $1
     returning *`,
    [token, status],
  );
  return rows[0] ?? null;
}

export function bookingUrlFor(request: Request, token: string): string {
  const configured = process.env.PUBLIC_APP_URL?.trim() ?? "";
  const origin = configured !== "" ? configured.replace(/\/$/, "") : new URL(request.url).origin;
  return `${origin}/book/${encodeURIComponent(token)}`;
}
