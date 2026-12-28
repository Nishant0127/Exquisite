const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;
const SLOT_MINUTES = 30;
const LEAD_MS = 30 * 60 * 1000;
const DAY_COUNT = 7;
const START_HOUR = 10;
const END_HOUR = 20;

export type SlotOption = {
  iso: string;
  dayKey: string;
  dateLabel: string;
  timeLabel: string;
};

function istParts(date: Date): { year: number; month: number; day: number } {
  const shifted = new Date(date.getTime() + IST_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  };
}

function istWallToUtc(year: number, month: number, day: number, hour: number, minute: number): Date {
  return new Date(Date.UTC(year, month - 1, day, hour, minute) - IST_OFFSET_MS);
}

function addIstDays(year: number, month: number, day: number, days: number) {
  const utc = Date.UTC(year, month - 1, day + days);
  const shifted = new Date(utc);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  };
}

function formatIstDate(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
}

function formatIstTime(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function formatIstDateTime(iso: string): string {
  const date = new Date(iso);
  const day = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
  return `${day} at ${formatIstTime(date)} IST`;
}

export function dayKeyFromIso(iso: string): string {
  const parts = istParts(new Date(iso));
  return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

export function listBookableSlots(now = new Date()): SlotOption[] {
  const start = istParts(now);
  const earliest = now.getTime() + LEAD_MS;
  const slots: SlotOption[] = [];

  for (let dayOffset = 0; dayOffset < DAY_COUNT; dayOffset += 1) {
    const day = addIstDays(start.year, start.month, start.day, dayOffset);
    for (let hour = START_HOUR; hour <= END_HOUR; hour += 1) {
      for (const minute of [0, 30]) {
        if (hour === END_HOUR && minute === 30) continue;
        const instant = istWallToUtc(day.year, day.month, day.day, hour, minute);
        if (instant.getTime() < earliest) continue;
        slots.push({
          iso: instant.toISOString(),
          dayKey: `${day.year}-${String(day.month).padStart(2, "0")}-${String(day.day).padStart(2, "0")}`,
          dateLabel: formatIstDate(instant),
          timeLabel: formatIstTime(instant),
        });
      }
    }
  }

  return slots;
}

export function isBookableSlot(iso: string, now = new Date()): boolean {
  const target = new Date(iso).toISOString();
  return listBookableSlots(now).some((slot) => slot.iso === target);
}

export { SLOT_MINUTES };
