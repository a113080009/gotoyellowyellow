-- 已完成 setup.sql 的專案執行一次，新增代表色資料並開放管理員安全回填。
begin;

alter table public.gallery_cards
  add column if not exists color text check (color is null or color ~ '^#[0-9A-Fa-f]{6}$'),
  add column if not exists s numeric not null default 0 check (s between 0 and 100),
  add column if not exists l numeric not null default 0 check (l between 0 and 100),
  add column if not exists yellow_ratio numeric not null default 0 check (yellow_ratio between 0 and 100);

create or replace function public.set_yellow_color_analysis(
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

notify pgrst, 'reload schema';
commit;
