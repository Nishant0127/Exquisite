# ExQuisite Living

Private scheduling for preliminary conversations with Maya, ExQuisite Living's AI assistant.

Candidates open `/book/:token` to choose a 30-minute time in India Standard Time. Invitations are created at runtime through the admin API.

## Local development

```bash
npm install
npm run dev
```

Set `ADMIN_API_SECRET` in the process environment before calling `/api/admin/*`. Do not commit secrets or candidate details.

## Admin API

All `/api/admin/*` routes require `Authorization: Bearer <ADMIN_API_SECRET>`.

- `POST /api/admin/candidates` — upsert `[{ token, first_name, email, group_label }]`
- `GET /api/admin/bookings` — list candidates and booking state
- `POST /api/admin/bookings/:token/room` — record `{ interview_url, tavus_conversation_id }`
- `POST /api/admin/bookings/:token/status` — update `status`
- `GET /health` — service check
