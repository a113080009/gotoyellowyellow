-- 已完成 setup.sql 的專案，只需執行這份升級，不要重跑初始化。
begin;

create table if not exists public.gallery_rarity_overrides (
  card_id text primary key check (card_id ~ '^y[0-9]{3,}$'),
  rarity text not null check (rarity in ('R', 'SR', 'SSR', 'UR')),
  updated_at timestamptz not null default now()
);
alter table public.gallery_rarity_overrides enable row level security;
revoke all on public.gallery_rarity_overrides from anon, authenticated;
grant select on public.gallery_rarity_overrides to anon, authenticated;
drop policy if exists everyone_reads_rarity_overrides on public.gallery_rarity_overrides;
create policy everyone_reads_rarity_overrides on public.gallery_rarity_overrides
for select to anon, authenticated using (true);

create or replace function public.set_yellow_rarity(card_id text, new_rarity text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not yellow_private.is_admin() then raise exception 'admin_required' using errcode = '42501'; end if;
  if new_rarity is null or new_rarity not in ('R', 'SR', 'SSR', 'UR') then raise exception 'invalid_rarity'; end if;
  if card_id ~ '^y[0-9]{3,}$' then
    insert into public.gallery_rarity_overrides(card_id, rarity)
    values(card_id, new_rarity)
    on conflict on constraint gallery_rarity_overrides_pkey do update
      set rarity = excluded.rarity, updated_at = now();
  elsif card_id ~ '^cloud-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    update public.gallery_cards set rarity = new_rarity where id = substring(card_id from 7)::uuid;
    if not found then raise exception 'card_missing'; end if;
  else raise exception 'invalid_card';
  end if;
end;
$$;
revoke all on function public.set_yellow_rarity(text, text) from public, anon, authenticated;
grant execute on function public.set_yellow_rarity(text, text) to authenticated;

-- 管理員只能新增獨立裁切檔，不能覆寫原圖；沒有 UPDATE / DELETE policy。
drop policy if exists admins_upload_yellow_crops on storage.objects;
create policy admins_upload_yellow_crops on storage.objects for insert to authenticated
with check (
  bucket_id = 'yellow-images' and (select yellow_private.is_admin())
  and name ~ '^reviewed/[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'
  and exists (select 1 from public.gallery_submissions s
    where s.id::text = split_part(name, '/', 2) and s.status = 'pending')
);

-- 保留原五參數 RPC。新 RPC 先驗證裁切檔，再於同一 transaction 呼叫原審核流程。
create or replace function public.review_yellow_submission_with_image(
  submission_id uuid, approve boolean, new_tag text, new_quote text, new_rarity text,
  reviewed_image_path text
) returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not yellow_private.is_admin() then raise exception 'admin_required' using errcode = '42501'; end if;
  if reviewed_image_path is not null then
    if approve is distinct from true or reviewed_image_path !~ (
      '^reviewed/' || submission_id::text || '/[0-9a-f-]{36}\.jpg$'
    ) then raise exception 'invalid_crop_path'; end if;
    if not exists (select 1 from storage.objects where bucket_id = 'yellow-images' and name = reviewed_image_path) then
      raise exception 'crop_missing';
    end if;
  end if;
  perform public.review_yellow_submission(submission_id, approve, new_tag, new_quote, new_rarity);
  if reviewed_image_path is not null then
    update public.gallery_cards set image_path = reviewed_image_path where id = submission_id;
  end if;
end;
$$;
revoke all on function public.review_yellow_submission_with_image(uuid, boolean, text, text, text, text) from public, anon, authenticated;
grant execute on function public.review_yellow_submission_with_image(uuid, boolean, text, text, text, text) to authenticated;

notify pgrst, 'reload schema';
commit;
