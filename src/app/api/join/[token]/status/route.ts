import { findCandidate, isValidToken } from "@/lib/candidates";
import { isJoinRoomReady, normalizeIso } from "@/lib/join";

export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store" };

function invalidInvitation() {
  return Response.json(
    {
      error: "invalid",
      message:
        "We could not find this invitation. Please reply to pn@exquisite.living and the ExQuisite Living team will help you.",
    },
    { status: 404, headers: NO_STORE },
  );
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> },
) {
  const { token: raw } = await context.params;
  const token = decodeURIComponent(raw);
  if (!isValidToken(token)) return invalidInvitation();

  const candidate = await findCandidate(token);
  if (!candidate) return invalidInvitation();

  const ready = isJoinRoomReady(candidate);
  return Response.json(
    {
      status: candidate.status,
      first_name: candidate.first_name,
      slot_iso: normalizeIso(candidate.slot_iso),
      ready,
      room_url: ready ? candidate.room_url : null,
    },
    { headers: NO_STORE },
  );
}
