-- 已完成 upgrade-gallery-tools.sql 的專案，執行這份新增分類管理。
-- 不清除或重設既有稀有度；保留原本的稀有度 RPC，舊版後台仍可使用。
begin;

alter table public.gallery_rarity_overrides
  add column if not exists tag text
  check (tag in ('交通', '食物', '街景', '網路', '物品', '吉祥物', '黃黃'));

create or replace function public.set_yellow_card_details(card_id text, new_rarity text, new_tag text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not yellow_private.is_admin() then raise exception 'admin_required' using errcode = '42501'; end if;
  if new_rarity is null or new_rarity not in ('R', 'SR', 'SSR', 'UR') then raise exception 'invalid_rarity'; end if;
  if new_tag is null or new_tag not in ('交通', '食物', '街景', '網路', '物品', '吉祥物', '黃黃') then
    raise exception 'invalid_tag';
  end if;
  if card_id ~ '^y[0-9]{3,}$' then
    insert into public.gallery_rarity_overrides(card_id, rarity, tag)
    values(card_id, new_rarity, new_tag)
    on conflict on constraint gallery_rarity_overrides_pkey do update
      set rarity = excluded.rarity, tag = excluded.tag, updated_at = now();
  elsif card_id ~ '^cloud-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    if new_tag = '黃黃' then raise exception 'invalid_tag'; end if;
    update public.gallery_cards set rarity = new_rarity, tag = new_tag
      where id = substring(card_id from 7)::uuid;
    if not found then raise exception 'card_missing'; end if;
  else raise exception 'invalid_card';
  end if;
end;
$$;
revoke all on function public.set_yellow_card_details(text, text, text) from public, anon, authenticated;
grant execute on function public.set_yellow_card_details(text, text, text) to authenticated;

notify pgrst, 'reload schema';
commit;
