-- Chạy 1 lần trong Supabase > SQL Editor (sau doc-sach.sql)
create table if not exists book_highlights(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  book_id uuid not null references books(id) on delete cascade,
  page int not null, color text not null, rects jsonb not null, text text,
  created_at timestamptz default now());
alter table book_highlights enable row level security;
drop policy if exists own on book_highlights;
create policy own on book_highlights for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
