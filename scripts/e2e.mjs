const base = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const secret = process.env.ADMIN_API_SECRET ?? "";

if (!secret) {
  console.error("ADMIN_API_SECRET is required");
  process.exit(1);
}

const token = `e2e_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
const firstName = "Alex";
const email = `alex.${Date.now()}@example.test`;

async function request(path, options = {}) {
  const response = await fetch(`${base}${path}`, options);
  const text = await response.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { response, json, text };
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

const health = await request("/health");
assert(health.response.ok && health.json.ok === true, "health check failed");

const unauth = await request("/api/admin/bookings");
assert(unauth.response.status === 401, "admin bookings should require auth");

const created = await request("/api/admin/candidates", {
  method: "POST",
  headers: {
    authorization: `Bearer ${secret}`,
    "content-type": "application/json",
  },
  body: JSON.stringify([
    { token, first_name: firstName, email, group_label: "shortlist" },
  ]),
});
assert(created.response.ok, `candidate upsert failed: ${created.text}`);
assert(created.json.candidates?.[0]?.booking_url?.includes(`/book/${token}`), "booking_url missing");

const page = await request(`/book/${token}`);
assert(page.response.ok, "booking page failed to load");
assert(typeof page.text === "string" && page.text.includes("ExQuisite Living"), "booking page missing brand");

const invitation = await request(`/api/booking/${token}`);
assert(invitation.response.ok, "invitation lookup failed");
assert(invitation.json.first_name === firstName, "first name mismatch");
assert(Array.isArray(invitation.json.slots) && invitation.json.slots.length > 0, "no slots returned");
assert(!("email" in invitation.json), "candidate email leaked to public booking API");

const firstSlot = invitation.json.slots[0].iso;
const booked = await request(`/api/booking/${token}`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ slot_iso: firstSlot, consent: true }),
});
assert(booked.response.ok, `booking failed: ${booked.text}`);
assert(booked.json.status === "booked", "status should be booked");
assert(booked.json.slot_iso === firstSlot, "booked slot mismatch");

const secondSlot = invitation.json.slots.find((slot) => slot.iso !== firstSlot)?.iso;
assert(secondSlot, "need a second slot to reschedule");
const rescheduled = await request(`/api/booking/${token}`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ slot_iso: secondSlot, consent: true }),
});
assert(rescheduled.response.ok, `reschedule failed: ${rescheduled.text}`);
assert(rescheduled.json.status === "rescheduled", "status should be rescheduled");
assert(rescheduled.json.slot_iso === secondSlot, "rescheduled slot mismatch");

const listed = await request("/api/admin/bookings", {
  headers: { authorization: `Bearer ${secret}` },
});
assert(listed.response.ok, "admin bookings failed");
const row = listed.json.bookings.find((item) => item.token === token);
assert(row, "booked candidate missing from admin list");
assert(row.status === "rescheduled", "admin status mismatch");
assert(row.slot_iso === secondSlot, "admin slot mismatch");
assert(row.email === email, "admin email mismatch");
assert(row.consent_given_at, "consent_given_at missing");
assert(row.booked_at, "booked_at missing");

const room = await request(`/api/admin/bookings/${token}/room`, {
  method: "POST",
  headers: {
    authorization: `Bearer ${secret}`,
    "content-type": "application/json",
  },
  body: JSON.stringify({
    interview_url: "https://example.test/interview",
    tavus_conversation_id: "conv_e2e_sample",
    room_sent: true,
  }),
});
assert(room.response.ok, `room update failed: ${room.text}`);
assert(room.json.booking.room_sent === true, "room_sent not recorded");

const status = await request(`/api/admin/bookings/${token}/status`, {
  method: "POST",
  headers: {
    authorization: `Bearer ${secret}`,
    "content-type": "application/json",
  },
  body: JSON.stringify({ status: "completed" }),
});
assert(status.response.ok, `status update failed: ${status.text}`);
assert(status.json.booking.status === "completed", "completed status not saved");

const missing = await request("/api/booking/not-a-real-token");
assert(missing.response.status === 404, "invalid token should 404");

console.log("e2e passed");
console.log(JSON.stringify({ token, firstSlot, secondSlot }, null, 2));
