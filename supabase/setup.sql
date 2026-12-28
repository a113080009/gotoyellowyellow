-- 在全新的 Supabase 專案 SQL Editor 執行一次。所有表皆啟用 RLS。
begin;

create schema if not exists yellow_private;
revoke all on schema yellow_private from public, anon, authenticated;
grant usage on schema yellow_private to authenticated;

create table public.gallery_admins (
  user_id uuid primary key references auth.users(id)
);
alter table public.gallery_admins enable row level security;
revoke all on public.gallery_admins from anon, authenticated;
grant select on public.gallery_admins to authenticated;
create policy admin_reads_self on public.gallery_admins for select to authenticated
using (user_id = (select auth.uid()));

-- 權限清單不能由瀏覽器修改。此 helper 只供 RLS 和審核函式使用。
create function yellow_private.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.gallery_admins where user_id = auth.uid()); $$;
revoke all on function yellow_private.is_admin() from public, anon, authenticated;
grant execute on function yellow_private.is_admin() to authenticated;

create table public.gallery_submissions (
  id uuid primary key,
  nickname text not null check (char_length(btrim(nickname)) between 1 and 30),
  tag text not null check (tag in ('交通', '食物', '街景', '網路', '物品', '吉祥物')),
  quote text not null check (char_length(btrim(quote)) between 1 and 80),
  image_path text not null unique check (image_path = id::text || '.jpg'),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id)
);
create index gallery_submissions_pending on public.gallery_submissions (created_at) where status = 'pending';
alter table public.gallery_submissions enable row level security;
revoke all on public.gallery_submissions from anon, authenticated;
grant select on public.gallery_submissions to authenticated;
grant all on public.gallery_submissions to service_role;
create policy admins_read_submissions on public.gallery_submissions for select to authenticated
using ((select yellow_private.is_admin()));

-- 公開卡片不包含投稿人暱稱、IP 或管理員資料。
create table public.gallery_cards (
  id uuid primary key references public.gallery_submissions(id),
  tag text not null check (tag in ('交通', '食物', '街景', '網路', '物品', '吉祥物')),
  rarity text not null check (rarity in ('R', 'SR', 'SSR', 'UR')),
  quote text not null check (char_length(btrim(quote)) between 1 and 80),
  image_path text not null unique,
  color text check (color is null or color ~ '^#[0-9A-Fa-f]{6}$'),
  s numeric not null default 0 check (s between 0 and 100),
  l numeric not null default 0 check (l between 0 and 100),
  yellow_ratio numeric not null default 0 check (yellow_ratio between 0 and 100),
  published_at timestamptz not null default now()
);
create function public.set_yellow_color_analysis(
  card_id uuid, new_color text, new_s numeric, new_l numeric, new_yellow_ratio numeric
) returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not yellow_private.is_admin() then
    raise exception 'admin_required' using errcode = '42501';
  end if;
  if new_s is null or new_s < 0 or new_s > 100
     or new_l is null or new_l < 0 or new_l > 100
     or new_yellow_ratio is null or new_yellow_ratio < 0 or new_yellow_ratio > 100
     or (new_color is not null and new_color !~ '^#[0-9A-Fa-f]{6}$')
     or (new_color is null and (new_s <> 0 or new_l <> 0 or new_yellow_ratio <> 0)) then
    raise exception 'invalid_color_analysis';
  end if;
  update public.gallery_cards
    set color = new_color, s = new_s, l = new_l, yellow_ratio = new_yellow_ratio
    where id = card_id;
  if not found then raise exception 'card_missing'; end if;
end;
$$;
revoke all on function public.set_yellow_color_analysis(uuid, text, numeric, numeric, numeric) from public, anon, authenticated;
grant execute on function public.set_yellow_color_analysis(uuid, text, numeric, numeric, numeric) to authenticated;

alter table public.gallery_cards enable row level security;
revoke all on public.gallery_cards from anon, authenticated;
grant select on public.gallery_cards to anon, authenticated;
create policy everyone_reads_cards on public.gallery_cards for select to anon, authenticated using (true);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('yellow-images', 'yellow-images', false, 3145728, array['image/jpeg']);

-- 圖片一律先進 private bucket。只有已發布圖片可由訪客取得限時網址。
-- 沒有瀏覽器上傳/覆寫/刪除 policy；匿名上傳只能走受限的 Edge Function。
create policy visitors_read_published_yellow on storage.objects for select to anon, authenticated
using (bucket_id = 'yellow-images' and exists (
  select 1 from public.gallery_cards c where c.image_path = storage.objects.name
));
create policy admins_read_yellow on storage.objects for select to authenticated
using (bucket_id = 'yellow-images' and (select yellow_private.is_admin()));

-- 審核和正式卡片在同一個 transaction 完成，避免半發布或重複發布。
create function public.review_yellow_submission(
  submission_id uuid, approve boolean, new_tag text, new_quote text, new_rarity text
) returns void language plpgsql security definer set search_path = ''
as $$
declare item public.gallery_submissions;
begin
  if not yellow_private.is_admin() then
    raise exception 'admin_required' using errcode = '42501';
  end if;
  if approve is null then raise exception 'decision_required'; end if;
  select * into item from public.gallery_submissions where id = submission_id for update;
  if not found or item.status <> 'pending' then raise exception 'already_reviewed_or_missing'; end if;
  if approve then
    if not exists (select 1 from storage.objects where bucket_id = 'yellow-images' and name = item.image_path) then
      raise exception 'image_missing';
    end if;
    insert into public.gallery_cards(id, tag, rarity, quote, image_path)
    values(item.id, new_tag, new_rarity, btrim(new_quote), item.image_path);
  end if;
  update public.gallery_submissions set status = case when approve then 'approved' else 'rejected' end,
    reviewed_at = now(), reviewed_by = auth.uid() where id = item.id;
end;
$$;
revoke all on function public.review_yellow_submission(uuid, boolean, text, text, text) from public, anon, authenticated;
grant execute on function public.review_yellow_submission(uuid, boolean, text, text, text) to authenticated;

-- 匿名投稿的伺服器端額度。原始 IP 不入庫；只留 HMAC 指紋。
create table yellow_private.submission_attempts (
  id uuid primary key default gen_random_uuid(),
  fingerprint text not null,
  created_at timestamptz not null default now()
);
alter table yellow_private.submission_attempts enable row level security;
create index submission_attempts_recent on yellow_private.submission_attempts (created_at);
create index submission_attempts_fingerprint on yellow_private.submission_attempts (fingerprint, created_at);
revoke all on yellow_private.submission_attempts from public, anon, authenticated;

create function public.reserve_yellow_submission(client_fingerprint text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare submission_id uuid;
begin
  if client_fingerprint !~ '^[a-f0-9]{64}$' then raise exception 'invalid_fingerprint'; end if;
  -- 同時請求共用鎖，不能靠併發繞過額度。
  perform pg_catalog.pg_advisory_xact_lock(8142026);
  if (select count(*) from yellow_private.submission_attempts where created_at > now() - interval '1 day') >= 100
     or (select count(*) from yellow_private.submission_attempts where fingerprint = client_fingerprint
         and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'rate_limited';
  end if;
  insert into yellow_private.submission_attempts(fingerprint) values(client_fingerprint) returning id into submission_id;
  return submission_id;
end;
$$;
revoke all on function public.reserve_yellow_submission(text) from public, anon, authenticated;
grant execute on function public.reserve_yellow_submission(text) to service_role;

commit;
