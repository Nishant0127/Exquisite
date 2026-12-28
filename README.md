# ExQuisite Living

Private scheduling for preliminary conversations with Maya, ExQuisite Living's AI assistant.

Candidates open `/book/:token` to choose a 30-minute time in India Standard Time. After confirming, they receive a permanent joining link at `/join/:token`. Invitations are created at runtime through the admin API.

## Local development

```bash
npm install
npm run dev
```

Set `ADMIN_API_SECRET` in the process environment before calling `/api/admin/*`. Do not commit secrets or candidate details.

## Admin API

All `/api/admin/*` routes require `Authorization: Bearer <ADMIN_API_SECRET>`.

- `POST /api/admin/candidates` — upsert `[{ token, first_name, email, group_label }]`
- `GET /api/admin/bookings` — list candidates and booking state, including `room_url`, `room_slot_iso`, and `join_url`
- `POST /api/admin/bookings/:token/room` — record `{ room_url, slot_iso }` for the candidate's joining page
- `POST /api/admin/bookings/:token/status` — update `status`
- `GET /join/:token` — candidate joining page
- `GET /api/join/:token/status` — joining status `{ status, first_name, slot_iso, ready, room_url }`
- `GET /health` — service check
