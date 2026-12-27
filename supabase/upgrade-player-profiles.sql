-- 05_Google登入與個人設定。只新增玩家資料，不修改管理員與收藏。
begin;
create table if not exists public.player_profiles (
  user_id uuid primary key references auth.users(id),
  nickname text not null check (char_length(btrim(nickname)) between 1 and 30),
  avatar_kind text not null default 'default' check (avatar_kind in ('default', 'upload', 'card')),
  avatar_card_id text,
  avatar_path text,
  constraint player_avatar_choice check (
    (avatar_kind = 'default' and avatar_card_id is null and avatar_path is null)
    or (avatar_kind = 'card' and avatar_card_id is not null and avatar_path is null
      and avatar_card_id ~ '^(y[0-9]{3,}|cloud-[0-9a-f-]{36})$')
    or (avatar_kind = 'upload' and avatar_card_id is null and avatar_path is not null
      and avatar_path ~ ('^' || user_id::text || '/[0-9a-f-]{36}\.jpg$'))
  )
);
alter table public.player_profiles enable row level security;
revoke all on public.player_profiles from anon, authenticated;
grant select, insert, update on public.player_profiles to authenticated;
drop policy if exists players_read_own_profile on public.player_profiles;
create policy players_read_own_profile on public.player_profiles for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists players_insert_own_profile on public.player_profiles;
create policy players_insert_own_profile on public.player_profiles for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists players_update_own_profile on public.player_profiles;
create policy players_update_own_profile on public.player_profiles for update to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('player-avatars', 'player-avatars', false, 1048576, array['image/jpeg']) on conflict(id) do nothing;
drop policy if exists players_upload_own_avatar on storage.objects;
create policy players_upload_own_avatar on storage.objects for insert to authenticated
with check (bucket_id = 'player-avatars' and name ~ ('^' || (select auth.uid())::text || '/[0-9a-f-]{36}\.jpg$'));
drop policy if exists players_read_own_avatar on storage.objects;
create policy players_read_own_avatar on storage.objects for select to authenticated
using (bucket_id = 'player-avatars' and split_part(name, '/', 1) = (select auth.uid())::text);
notify pgrst, 'reload schema';
commit;
