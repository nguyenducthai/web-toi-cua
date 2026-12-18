-- Chạy 1 lần trong Supabase > SQL Editor (chạy lại không sao)
create table if not exists moments(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  path text not null, thumb text not null, caption text not null default '',
  created_at timestamptz not null default now());
create index if not exists moments_time on moments(user_id, created_at desc);
alter table moments enable row level security;
drop policy if exists own on moments;
create policy own on moments for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
insert into storage.buckets(id, name, public) values('moments','moments',false) on conflict do nothing;
drop policy if exists moments_own on storage.objects;
create policy moments_own on storage.objects for all to authenticated
  using (bucket_id = 'moments' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'moments' and (storage.foldername(name))[1] = auth.uid()::text);
