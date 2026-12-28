-- 06_黃黃評論：先執行本檔，再更新網站。不修改收藏或現有圖片。
begin;
create table if not exists public.yellow_card_comments (
  card_id text not null check (card_id ~ '^(y[0-9]{3,}|cloud-[0-9a-f-]{36})$'),
  user_id uuid not null references public.player_profiles(user_id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (card_id, user_id)
);
alter table public.yellow_card_comments enable row level security;
revoke all on public.yellow_card_comments from public, anon, authenticated;

-- 收藏目前只有 localStorage，資料庫只驗證登入與作者，不宣稱驗證抽卡紀錄。
create or replace function public.list_yellow_comments(p_card_id text)
returns table (user_id uuid, body text, updated_at timestamptz, nickname text,
  avatar_kind text, avatar_card_id text, avatar_path text)
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'login_required'; end if;
  return query select c.user_id, c.body, c.updated_at, p.nickname,
    p.avatar_kind, p.avatar_card_id, p.avatar_path
    from public.yellow_card_comments c join public.player_profiles p on p.user_id = c.user_id
    where c.card_id = p_card_id order by c.updated_at desc, c.user_id;
end;
$$;
create or replace function public.save_yellow_comment(p_card_id text, p_body text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'login_required'; end if;
  if not exists (select 1 from public.player_profiles p where p.user_id = auth.uid()) then
    raise exception 'profile_required';
  end if;
  if p_card_id is null or not (
    p_card_id ~ '^y0(0[0-9]|[1-3][0-9]|4[0-4])$'
    or (p_card_id ~ '^cloud-[0-9a-f-]{36}$' and exists (
      select 1 from public.gallery_cards g where 'cloud-' || g.id::text = p_card_id))
  ) then raise exception 'invalid_card'; end if;
  if p_body is null or char_length(btrim(p_body)) not between 1 and 80 then
    raise exception 'invalid_body';
  end if;
  insert into public.yellow_card_comments(card_id, user_id, body)
    values (p_card_id, auth.uid(), btrim(p_body))
    on conflict (card_id, user_id) do update set body = excluded.body, updated_at = now();
end;
$$;
create or replace function public.delete_yellow_comment(p_card_id text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'login_required'; end if;
  delete from public.yellow_card_comments where card_id = p_card_id and user_id = auth.uid();
end;
$$;
revoke all on function public.list_yellow_comments(text) from public, anon;
revoke all on function public.save_yellow_comment(text,text) from public, anon;
revoke all on function public.delete_yellow_comment(text) from public, anon;
grant execute on function public.list_yellow_comments(text) to authenticated;
grant execute on function public.save_yellow_comment(text,text) to authenticated;
grant execute on function public.delete_yellow_comment(text) to authenticated;

-- 僅讓登入者讀取曾發表評論者目前使用的照片頭像；不開放整份個人資料。
create or replace function yellow_private.is_comment_avatar(p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (
    select 1 from public.player_profiles p
    where p.avatar_kind = 'upload' and p.avatar_path = p_path
      and exists (select 1 from public.yellow_card_comments c where c.user_id = p.user_id)
  );
$$;
revoke all on function yellow_private.is_comment_avatar(text) from public, anon;
grant usage on schema yellow_private to authenticated;
grant execute on function yellow_private.is_comment_avatar(text) to authenticated;
drop policy if exists players_read_comment_avatar on storage.objects;
create policy players_read_comment_avatar on storage.objects for select to authenticated
using (bucket_id = 'player-avatars' and yellow_private.is_comment_avatar(name));
notify pgrst, 'reload schema';
commit;
