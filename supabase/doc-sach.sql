-- Chạy 1 lần trong Supabase > SQL Editor (chạy lại không sao)
create table if not exists book_folders(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  parent_id uuid references book_folders(id),
  name text not null, created_at timestamptz default now());
create table if not exists books(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  folder_id uuid references book_folders(id),
  title text not null, path text not null,
  pages int, last_page int not null default 1,
  mark_page int, mark_auto boolean not null default true,
  created_at timestamptz default now());
create table if not exists reading_days(
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  day date not null, book_id uuid not null,
  seconds int not null default 0, pages int[] not null default '{}',
  primary key(user_id, day, book_id));
do $$ declare t text; begin
  foreach t in array array['book_folders','books','reading_days'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists own on %I', t);
    execute format('create policy own on %I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;
insert into storage.buckets(id, name, public) values('books','books',false) on conflict do nothing;
drop policy if exists books_own on storage.objects;
create policy books_own on storage.objects for all to authenticated
  using (bucket_id = 'books' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'books' and (storage.foldername(name))[1] = auth.uid()::text);
