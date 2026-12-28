import { requireAdmin } from "@/lib/auth";
import {
  bookingUrlFor,
  isValidEmail,
  isValidToken,
  upsertCandidates,
  type UpsertCandidate,
} from "@/lib/candidates";

export const dynamic = "force-dynamic";

const MAX_CANDIDATES = 500;

function asCandidateList(body: unknown): unknown[] | null {
  if (Array.isArray(body)) return body;
  if (body && typeof body === "object" && "candidates" in body && Array.isArray(body.candidates)) {
    return body.candidates;
  }
  return null;
}

export async function POST(request: Request) {
  const denied = requireAdmin(request);
  if (denied) return denied;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Expected a JSON array of candidates" }, { status: 400 });
  }

  const list = asCandidateList(body);
  if (!list) {
    return Response.json({ error: "Expected a JSON array of candidates" }, { status: 400 });
  }
  if (list.length === 0 || list.length > MAX_CANDIDATES) {
    return Response.json({ error: "Provide between 1 and 500 candidates" }, { status: 400 });
  }

  const parsed: UpsertCandidate[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") {
      return Response.json({ error: "Each candidate must be an object" }, { status: 400 });
    }
    const token = "token" in item && typeof item.token === "string" ? item.token.trim() : "";
    const firstName = "first_name" in item && typeof item.first_name === "string" ? item.first_name.trim() : "";
    const email = "email" in item && typeof item.email === "string" ? item.email.trim().toLowerCase() : "";
    const groupLabel =
      "group_label" in item && typeof item.group_label === "string" ? item.group_label.trim() : null;

    if (!isValidToken(token) || firstName === "" || firstName.length > 80 || !isValidEmail(email)) {
      return Response.json({ error: "Each candidate needs a valid token, first_name, and email" }, { status: 400 });
    }
    parsed.push({
      token,
      first_name: firstName,
      email,
      group_label: groupLabel === "" ? null : groupLabel,
    });
  }

  await upsertCandidates(parsed);

  return Response.json({
    candidates: parsed.map((candidate) => ({
      token: candidate.token,
      booking_url: bookingUrlFor(request, candidate.token),
    })),
  });
}
