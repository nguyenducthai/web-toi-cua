-- Chạy 1 lần trong Supabase > SQL Editor (sau luu-tru.sql và luu-tru-ban-be.sql). Chạy lại không sao.
-- Tab "Tin": bài đăng kiểu Facebook (chữ, có thể kèm ảnh), bạn bè thấy, thả cảm xúc, bình luận.

create table if not exists locket_posts(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  author text not null default '',
  body text not null default '' check (char_length(body) <= 2000),
  moment_id uuid references locket_moments(id) on delete cascade,   -- bài có ảnh: ảnh nằm trong mục "Của tôi"
  created_at timestamptz not null default now(),
  check (char_length(trim(body)) > 0 or moment_id is not null));
create index if not exists locket_posts_time on locket_posts(created_at desc);
alter table locket_posts enable row level security;
drop policy if exists p_own on locket_posts; drop policy if exists p_friends on locket_posts;
create policy p_own on locket_posts for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy p_friends on locket_posts for select to authenticated using (
  exists(select 1 from locket_friends f where f.user_id = auth.uid() and f.friend_id = locket_posts.user_id));

-- Bình luận và cảm xúc có thể gắn vào ảnh (moment_id) hoặc bài chỉ có chữ (post_id)
alter table locket_comments add column if not exists post_id uuid references locket_posts(id) on delete cascade;
alter table locket_comments alter column moment_id drop not null;
alter table locket_comments drop constraint if exists locket_comments_target;
alter table locket_comments add constraint locket_comments_target check ((moment_id is not null) <> (post_id is not null));
create index if not exists locket_comments_p on locket_comments(post_id, created_at);
alter table locket_reacts add column if not exists post_id uuid references locket_posts(id) on delete cascade;
alter table locket_reacts alter column moment_id drop not null;
alter table locket_reacts drop constraint if exists locket_reacts_target;
alter table locket_reacts add constraint locket_reacts_target check ((moment_id is not null) <> (post_id is not null));
create index if not exists locket_reacts_p on locket_reacts(post_id);

drop policy if exists c_read on locket_comments; drop policy if exists c_add on locket_comments; drop policy if exists c_del on locket_comments;
create policy c_read on locket_comments for select to authenticated using (
  exists(select 1 from locket_moments m where m.id = moment_id) or exists(select 1 from locket_posts p where p.id = post_id));
create policy c_add on locket_comments for insert to authenticated with check (user_id = auth.uid() and (
  exists(select 1 from locket_moments m where m.id = moment_id) or exists(select 1 from locket_posts p where p.id = post_id)));
create policy c_del on locket_comments for delete to authenticated using (user_id = auth.uid()
  or exists(select 1 from locket_moments m where m.id = moment_id and m.user_id = auth.uid())
  or exists(select 1 from locket_posts p where p.id = post_id and p.user_id = auth.uid()));

drop policy if exists r_read on locket_reacts; drop policy if exists r_add on locket_reacts;
create policy r_read on locket_reacts for select to authenticated using (
  exists(select 1 from locket_moments m where m.id = moment_id) or exists(select 1 from locket_posts p where p.id = post_id));
create policy r_add on locket_reacts for insert to authenticated with check (user_id = auth.uid() and (
  exists(select 1 from locket_moments m where m.id = moment_id) or exists(select 1 from locket_posts p where p.id = post_id)));
notify pgrst, 'reload schema';
