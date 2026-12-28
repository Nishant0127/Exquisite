create table if not exists candidates (
  token text primary key,
  first_name text not null,
  email text not null,
  group_label text,
  status text not null default 'invited',
  slot_iso timestamptz,
  booked_at timestamptz,
  consent_given_at timestamptz,
  room_sent boolean not null default false,
  interview_url text,
  tavus_conversation_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint candidates_status_check check (
    status in ('invited', 'booked', 'rescheduled', 'completed', 'declined')
  )
);

create index if not exists candidates_status_idx on candidates (status);
create index if not exists candidates_slot_idx on candidates (slot_iso);
