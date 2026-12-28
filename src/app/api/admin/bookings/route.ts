import { requireAdmin } from "@/lib/auth";
import { listCandidates, serializeCandidate } from "@/lib/candidates";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const denied = requireAdmin(request);
  if (denied) return denied;

  const rows = await listCandidates();
  return Response.json(
    { bookings: rows.map(serializeCandidate) },
    { headers: { "cache-control": "no-store" } },
  );
}
