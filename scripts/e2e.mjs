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

const firstRoom = await request(`/api/admin/bookings/${token}/room`, {
  method: "POST",
  headers: {
    authorization: `Bearer ${secret}`,
    "content-type": "application/json",
  },
  body: JSON.stringify({
    room_url: "https://example.test/first-room",
    slot_iso: firstSlot,
  }),
});
assert(firstRoom.response.ok, `first room update failed: ${firstRoom.text}`);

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
assert(row.join_url === `https://exquisite-interview.apps.grok.bot/join/${token}`, "join_url missing");
assert(row.room_url == null, "reschedule should clear room_url");
assert(row.room_slot_iso == null, "reschedule should clear room_slot_iso");

const joinPage = await request(`/join/${token}`);
assert(joinPage.response.ok, "join page failed to load");
assert(typeof joinPage.text === "string" && joinPage.text.includes("ExQuisite Living"), "join page missing brand");

const joinWaiting = await request(`/api/join/${token}/status`);
assert(joinWaiting.response.ok, "join status failed");
assert(joinWaiting.json.first_name === firstName, "join first name mismatch");
assert(joinWaiting.json.slot_iso === secondSlot, "join slot mismatch");
assert(joinWaiting.json.ready === false, "join should wait until a room is recorded");
assert(joinWaiting.json.room_url == null, "join status leaked a room before it was ready");
assert(!("email" in joinWaiting.json), "candidate email leaked to public join API");

const room = await request(`/api/admin/bookings/${token}/room`, {
  method: "POST",
  headers: {
    authorization: `Bearer ${secret}`,
    "content-type": "application/json",
  },
  body: JSON.stringify({
    room_url: "https://example.test/interview",
    slot_iso: secondSlot,
  }),
});
assert(room.response.ok, `room update failed: ${room.text}`);
assert(room.json.ok === true, "room update should return ok");
assert(room.json.token === token, "room update token mismatch");
assert(room.json.room_url === "https://example.test/interview", "room_url not recorded");
assert(room.json.room_slot_iso === secondSlot, "room_slot_iso not recorded");

const joinReady = await request(`/api/join/${token}/status`);
assert(joinReady.response.ok, "ready join status failed");
assert(joinReady.json.ready === true, "join should be ready after room is recorded");
assert(joinReady.json.room_url === "https://example.test/interview", "ready join room_url mismatch");

const listedAfterRoom = await request("/api/admin/bookings", {
  headers: { authorization: `Bearer ${secret}` },
});
const rowAfterRoom = listedAfterRoom.json.bookings.find((item) => item.token === token);
assert(rowAfterRoom?.room_url === "https://example.test/interview", "admin list missing room_url");
assert(rowAfterRoom?.room_slot_iso === secondSlot, "admin list missing room_slot_iso");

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
