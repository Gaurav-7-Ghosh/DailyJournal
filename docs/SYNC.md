# Sync between devices (Supabase, free tier)

Sync is optional. Without it, everything stays on each device. With it, your phone and Mac share the same work items, team items, habits, journal, events, goals, lists, names and colours, and there is a copy outside the phone.

## If you already sync PersonalHealthTracker

Use the same Supabase project. There is nothing to set up: the journal uses the same `records` table, with its own names (`journal.items`, `journal.notes` and so on), so the two apps never touch each other's rows. Go straight to **Sign in on each device**, with the same URL, key, email and password.

## Set up a new project (once, about 10 minutes)

1. **Create the project.** Sign up at [supabase.com](https://supabase.com), then New project. Pick the Free plan, any name, a database password (the app never needs it) and the region nearest you.
2. **Create the table.** Open SQL Editor, paste the script below and press Run. It should say "Success. No rows returned".
3. **Create your login.** Open Authentication > Users > Add user > Create new user. Enter your email and a password, and tick **Auto Confirm User**.
4. **Turn off new sign-ups.** Open Authentication > Sign In / Providers and turn off **Allow new users to sign up**.
5. **Copy two values.** Click **Connect** at the top of the project. You need the **Project URL** and the **Publishable key** (the older `anon` key works too). Never put the secret or `service_role` key in the app; it refuses them.

### SQL

```sql
-- One row per record, per user. Safe to run again.
create table if not exists public.records (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  store text not null,
  id text not null,
  data jsonb,
  deleted boolean not null default false,
  modified bigint not null,       -- when the change was made on the device (ms)
  synced_at timestamptz not null default clock_timestamp(),
  primary key (user_id, store, id)
);
create index if not exists records_user_synced on public.records (user_id, synced_at);

alter table public.records enable row level security;
grant select, insert, update, delete on public.records to authenticated;

drop policy if exists "Own rows only" on public.records;
create policy "Own rows only" on public.records for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Keep the newest change, and stamp the server time used by pulls.
create or replace function public.records_keep_newest() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.modified < old.modified then
    return old;
  end if;
  new.synced_at := clock_timestamp();
  return new;
end $$;

drop trigger if exists records_keep_newest on public.records;
create trigger records_keep_newest before insert or update on public.records
  for each row execute function public.records_keep_newest();
```

## Sign in on each device

In the app, open Settings > Sync. Enter the Project URL, publishable key, email and password, then press **Sign in and sync**. Start with the device that has your entries. On the iPhone, do this in the Home Screen app, not in Safari, as they keep separate data.

## Good to know

- **It works offline.** Every change is saved on the device first and sent when there is signal: two seconds after a change, when the app opens or comes back, and every minute while it is open.
- **The newest change wins**, one record at a time. Each habit tick is its own record. If you write in the same journal day on two devices before they sync, both texts are kept, one after the other.
- **Deleting syncs too**, and so does restoring a backup.
- **Signing out** stops sync on that device and leaves its entries there.
- **Free projects pause** after about a week without use. Your entries stay on your devices; resume the project from the Supabase dashboard and sync carries on.
- **Who can read it:** your entries are readable in your Supabase project by you and anyone with access to that project. They are not end-to-end encrypted. If they include confidential work details, check that your employer allows this.

## Code

- `src/records.ts`: splits the data into records, tracks changes and merges other devices' rows. No network, and unit tested.
- `src/sync.ts`: sign-in, token renewal, pull and push with `fetch`.
- `src/store.tsx`: saves changes together with the note of what to send, and decides when to sync.
- `scripts/fake-supabase.mjs`: an in-memory stand-in used by the smoke test.
