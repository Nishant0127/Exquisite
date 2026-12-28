export const PUBLIC_APP_ORIGIN = "https://exquisite-interview.apps.grok.bot";

export function joinUrlFor(token: string): string {
  return `${PUBLIC_APP_ORIGIN}/join/${encodeURIComponent(token)}`;
}

export function isHttpsRoomUrl(value: string): boolean {
  if (!value.startsWith("https://")) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname !== "";
  } catch {
    return false;
  }
}

export function normalizeIso(value: Date | string | null | undefined): string | null {
  if (value == null) return null;
  const raw = value instanceof Date ? value.toISOString() : String(value).trim();
  if (raw === "") return null;
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function isJoinRoomReady(input: {
  status: string;
  slot_iso: Date | string | null;
  room_url: string | null;
  room_slot_iso: string | null;
}): boolean {
  const booked = input.status === "booked" || input.status === "rescheduled";
  const roomUrl = input.room_url?.trim() ?? "";
  if (!booked || !isHttpsRoomUrl(roomUrl)) return false;
  const roomSlot = input.room_slot_iso?.trim() ?? "";
  if (roomSlot === "") return true;
  const currentSlot = normalizeIso(input.slot_iso);
  const recordedSlot = normalizeIso(roomSlot);
  return currentSlot !== null && recordedSlot === currentSlot;
}
