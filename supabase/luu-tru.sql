-- Chạy 1 lần trong Supabase > SQL Editor (chạy lại không sao).
-- Dùng tên bảng/kho riêng (locket_moments, locket) để không đụng bảng "moments" cũ nếu có.
create table if not exists locket_moments(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  path text not null, thumb text not null, caption text not null default '',
  style smallint not null default 0,
  created_at timestamptz not null default now());
create index if not exists locket_moments_time on locket_moments(user_id, created_at desc);
alter table locket_moments enable row level security;
drop policy if exists own on locket_moments;
create policy own on locket_moments for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
insert into storage.buckets(id, name, public) values('locket','locket',false) on conflict do nothing;
drop policy if exists locket_own on storage.objects;
create policy locket_own on storage.objects for all to authenticated
  using (bucket_id = 'locket' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'locket' and (storage.foldername(name))[1] = auth.uid()::text);
notify pgrst, 'reload schema';
