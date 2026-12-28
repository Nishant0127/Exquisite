import { SLOT_MINUTES } from "./slots";
import { joinUrlFor } from "./join";

function icsStamp(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function escapeIcs(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}

export function buildJoinCalendarInvite(input: {
  token: string;
  firstName: string;
  slotIso: string;
}): string {
  const joinUrl = joinUrlFor(input.token);
  const start = new Date(input.slotIso);
  const end = new Date(start.getTime() + SLOT_MINUTES * 60 * 1000);
  const description = [
    `Your preliminary conversation with Maya, ExQuisite Living's AI assistant.`,
    `Join here 10 minutes before your chosen time: ${joinUrl}`,
  ].join("\\n");

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ExQuisite Living//Interview Booking//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${escapeIcs(input.token)}@exquisite-interview.apps.grok.bot`,
    `DTSTAMP:${icsStamp(new Date())}`,
    `DTSTART:${icsStamp(start)}`,
    `DTEND:${icsStamp(end)}`,
    `SUMMARY:${escapeIcs(`ExQuisite Living conversation with Maya`)}`,
    `DESCRIPTION:${description}`,
    `LOCATION:${escapeIcs(joinUrl)}`,
    `URL:${joinUrl}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

export function downloadJoinCalendarInvite(input: {
  token: string;
  firstName: string;
  slotIso: string;
}): void {
  const blob = new Blob([buildJoinCalendarInvite(input)], { type: "text/calendar;charset=utf-8" });
  const href = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = href;
  link.download = "exquisite-living-conversation.ics";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(href);
}
