import { requireAdmin } from "@/lib/auth";
import {
  STATUSES,
  isValidToken,
  serializeCandidate,
  updateStatus,
  type CandidateStatus,
} from "@/lib/candidates";

export const dynamic = "force-dynamic";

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
    return Response.json({ error: "Expected a status" }, { status: 400 });
  }

  const status =
    body && typeof body === "object" && "status" in body && typeof body.status === "string"
      ? body.status
      : "";
  if (!STATUSES.includes(status as CandidateStatus)) {
    return Response.json({ error: "Invalid status" }, { status: 400 });
  }

  const row = await updateStatus(token, status as CandidateStatus);
  if (!row) {
    return Response.json({ error: "Candidate not found" }, { status: 404 });
  }
  return Response.json({ booking: serializeCandidate(row) });
}
