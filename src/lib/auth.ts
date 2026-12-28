import { timingSafeEqual } from "node:crypto";

function unauthorized(): Response {
  return Response.json({ error: "Unauthorized" }, { status: 401 });
}

export function requireAdmin(request: Request): Response | null {
  const secret = process.env.ADMIN_API_SECRET?.trim() ?? "";
  if (secret === "") {
    return Response.json({ error: "Admin API is not configured" }, { status: 503 });
  }

  const header = request.headers.get("authorization") ?? "";
  const provided = header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
  const left = Buffer.from(provided);
  const right = Buffer.from(secret);
  if (left.length !== right.length || !timingSafeEqual(left, right)) {
    return unauthorized();
  }
  return null;
}
