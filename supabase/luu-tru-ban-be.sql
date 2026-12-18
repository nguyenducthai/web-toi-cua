-- Chạy 1 lần trong Supabase > SQL Editor (sau luu-tru.sql). Chạy lại không sao.
-- Bạn bè bằng mã (key), xem ảnh của nhau, bình luận, trả lời, thả cảm xúc.

create table if not exists locket_profiles(
  user_id uuid primary key references auth.users on delete cascade,
  key text not null unique, name text not null default '');
alter table locket_profiles enable row level security;   -- không có policy: chỉ truy cập qua hàm bên dưới

create table if not exists locket_friends(
  user_id uuid not null references auth.users on delete cascade,
  friend_id uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id, friend_id));
alter table locket_friends enable row level security;
drop policy if exists f_read on locket_friends;
create policy f_read on locket_friends for select to authenticated using (user_id = auth.uid());

alter table locket_moments add column if not exists only_me boolean not null default false;
drop policy if exists own on locket_moments;
drop policy if exists m_own on locket_moments;
drop policy if exists m_friends on locket_moments;
create policy m_own on locket_moments for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy m_friends on locket_moments for select to authenticated using (
  not only_me and exists(select 1 from locket_friends f where f.user_id = auth.uid() and f.friend_id = locket_moments.user_id));

drop policy if exists locket_friends_read on storage.objects;
create policy locket_friends_read on storage.objects for select to authenticated using (
  bucket_id = 'locket' and exists(select 1 from locket_friends f
    where f.user_id = auth.uid() and f.friend_id::text = (storage.foldername(name))[1]));

create table if not exists locket_comments(
  id uuid primary key default gen_random_uuid(),
  moment_id uuid not null references locket_moments(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  author text not null default '',
  parent_id uuid references locket_comments(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now());
create index if not exists locket_comments_m on locket_comments(moment_id, created_at);
alter table locket_comments enable row level security;
drop policy if exists c_read on locket_comments; drop policy if exists c_add on locket_comments; drop policy if exists c_del on locket_comments;
create policy c_read on locket_comments for select to authenticated using (exists(select 1 from locket_moments m where m.id = moment_id));
create policy c_add on locket_comments for insert to authenticated with check (user_id = auth.uid() and exists(select 1 from locket_moments m where m.id = moment_id));
create policy c_del on locket_comments for delete to authenticated using (
  user_id = auth.uid() or exists(select 1 from locket_moments m where m.id = moment_id and m.user_id = auth.uid()));

create table if not exists locket_reacts(
  id uuid primary key default gen_random_uuid(),
  moment_id uuid not null references locket_moments(id) on delete cascade,
  comment_id uuid references locket_comments(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  author text not null default '',
  emoji text not null check (char_length(emoji) <= 8),
  created_at timestamptz not null default now());
create index if not exists locket_reacts_m on locket_reacts(moment_id);
alter table locket_reacts enable row level security;
drop policy if exists r_read on locket_reacts; drop policy if exists r_add on locket_reacts; drop policy if exists r_del on locket_reacts;
create policy r_read on locket_reacts for select to authenticated using (exists(select 1 from locket_moments m where m.id = moment_id));
create policy r_add on locket_reacts for insert to authenticated with check (user_id = auth.uid() and exists(select 1 from locket_moments m where m.id = moment_id));
create policy r_del on locket_reacts for delete to authenticated using (user_id = auth.uid());

-- Mã của tôi (tự tạo lần đầu) và cập nhật tên hiển thị
create or replace function locket_me(p_name text) returns table(my_key text, my_name text)
language plpgsql security definer set search_path = public as $$
declare k text; h text; nm text := left(coalesce(nullif(trim(p_name), ''), 'Bạn'), 40);
begin
  if auth.uid() is null then raise exception 'Chưa đăng nhập'; end if;
  select p.key into k from locket_profiles p where p.user_id = auth.uid();
  if k is null then
    loop
      h := md5(random()::text || clock_timestamp()::text || auth.uid()::text);
      k := upper(substr(h, 1, 4) || '-' || substr(h, 5, 4));
      exit when not exists(select 1 from locket_profiles p where p.key = k);
    end loop;
    insert into locket_profiles(user_id, key, name) values (auth.uid(), k, nm);
  else
    update locket_profiles p set name = nm where p.user_id = auth.uid();
  end if;
  return query select p.key, p.name from locket_profiles p where p.user_id = auth.uid();
end $$;

-- Kết bạn bằng mã: hai bên thành bạn ngay
create or replace function locket_add_friend(p_key text) returns text
language plpgsql security definer set search_path = public as $$
declare fid uuid; fname text;
begin
  if auth.uid() is null then raise exception 'Chưa đăng nhập'; end if;
  select p.user_id, p.name into fid, fname from locket_profiles p where p.key = upper(trim(p_key));
  if fid is null then raise exception 'Không tìm thấy mã này'; end if;
  if fid = auth.uid() then raise exception 'Đây là mã của chính bạn'; end if;
  insert into locket_friends(user_id, friend_id) values (auth.uid(), fid), (fid, auth.uid()) on conflict do nothing;
  return fname;
end $$;

create or replace function locket_friend_list() returns table(fid uuid, fname text)
language sql security definer set search_path = public as $$
  select f.friend_id, p.name from locket_friends f join locket_profiles p on p.user_id = f.friend_id
  where f.user_id = auth.uid() order by f.created_at;
$$;

create or replace function locket_unfriend(p_id uuid) returns void
language sql security definer set search_path = public as $$
  delete from locket_friends where (user_id = auth.uid() and friend_id = p_id) or (user_id = p_id and friend_id = auth.uid());
$$;

grant execute on function locket_me(text), locket_add_friend(text), locket_friend_list(), locket_unfriend(uuid) to authenticated;
notify pgrst, 'reload schema';
