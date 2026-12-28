import { requireAdmin } from "@/lib/auth";
import { findCandidate, isValidToken, recordJoinRoom, recordRoom, serializeCandidate } from "@/lib/candidates";
import { isHttpsRoomUrl, normalizeIso } from "@/lib/join";

export const dynamic = "force-dynamic";

function isSafeHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  const denied = requireAdmin(request);
  if (denied) return denied;

  const { token: raw } = await context.params;
  const token = decodeURIComponent(raw);
  if (!isValidToken(token)) {
    return Response.json({ error: "Candidate not found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Expected room_url and slot_iso" }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return Response.json({ error: "Expected room_url and slot_iso" }, { status: 400 });
  }

  const roomUrl = "room_url" in body && typeof body.room_url === "string" ? body.room_url.trim() : "";
  const slotIso = "slot_iso" in body && typeof body.slot_iso === "string" ? body.slot_iso.trim() : "";

  if (roomUrl !== "" || slotIso !== "") {
    const normalizedSlot = normalizeIso(slotIso);
    if (!isHttpsRoomUrl(roomUrl) || !normalizedSlot) {
      return Response.json({ error: "Expected an https room_url and a valid slot_iso" }, { status: 400 });
    }

    const existing = await findCandidate(token);
    if (!existing) {
      return Response.json({ error: "Candidate not found" }, { status: 404 });
    }

    const row = await recordJoinRoom(token, roomUrl, normalizedSlot);
    if (!row) {
      return Response.json({ error: "Candidate not found" }, { status: 404 });
    }

    return Response.json({
      ok: true,
      token: row.token,
      room_url: row.room_url,
      room_slot_iso: row.room_slot_iso,
    });
  }

  const interviewUrl =
    "interview_url" in body && typeof body.interview_url === "string" ? body.interview_url.trim() : "";
  const conversationId =
    "tavus_conversation_id" in body && typeof body.tavus_conversation_id === "string"
      ? body.tavus_conversation_id.trim()
      : "";

  if (!isSafeHttpUrl(interviewUrl) || conversationId === "" || conversationId.length > 200) {
    return Response.json({ error: "Expected room_url and slot_iso" }, { status: 400 });
  }

  const existing = await findCandidate(token);
  if (!existing) {
    return Response.json({ error: "Candidate not found" }, { status: 404 });
  }

  const row = await recordRoom(token, interviewUrl, conversationId);
  return Response.json({ booking: row ? serializeCandidate(row) : null });
}
