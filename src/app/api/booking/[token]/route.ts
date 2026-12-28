import { availableSlotsFor, bookSlot, findCandidate, isValidToken } from "@/lib/candidates";
import { formatIstDateTime } from "@/lib/slots";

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

  const slots = await availableSlotsFor(token);
  const slotIso =
    candidate.slot_iso == null
      ? null
      : candidate.slot_iso instanceof Date
        ? candidate.slot_iso.toISOString()
        : new Date(candidate.slot_iso).toISOString();

  return Response.json(
    {
      first_name: candidate.first_name,
      status: candidate.status,
      slot_iso: slotIso,
      slot_label: slotIso ? formatIstDateTime(slotIso) : null,
      slots,
    },
    { headers: NO_STORE },
  );
}

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  const { token: raw } = await context.params;
  const token = decodeURIComponent(raw);
  if (!isValidToken(token)) return invalidInvitation();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Please choose a time and confirm." }, { status: 400, headers: NO_STORE });
  }

  if (!body || typeof body !== "object") {
    return Response.json({ error: "Please choose a time and confirm." }, { status: 400, headers: NO_STORE });
  }

  const slotIso = "slot_iso" in body && typeof body.slot_iso === "string" ? body.slot_iso : "";
  const consent = "consent" in body && body.consent === true;
  if (!consent) {
    return Response.json(
      { error: "Please confirm that you understand this conversation is conducted by an AI assistant and will be recorded." },
      { status: 400, headers: NO_STORE },
    );
  }
  if (!slotIso || Number.isNaN(new Date(slotIso).getTime())) {
    return Response.json({ error: "Please choose a time." }, { status: 400, headers: NO_STORE });
  }

  const result = await bookSlot(token, slotIso);
  if (!result.ok) {
    return Response.json({ error: result.error }, { status: result.status, headers: NO_STORE });
  }

  const bookedIso =
    result.row.slot_iso instanceof Date
      ? result.row.slot_iso.toISOString()
      : new Date(String(result.row.slot_iso)).toISOString();

  return Response.json(
    {
      first_name: result.row.first_name,
      status: result.row.status,
      slot_iso: bookedIso,
      slot_label: formatIstDateTime(bookedIso),
    },
    { headers: NO_STORE },
  );
}
