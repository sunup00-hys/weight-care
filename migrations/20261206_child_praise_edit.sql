alter table public.child_praise_ledger drop constraint child_praise_ledger_delta_check;
alter table public.child_praise_ledger add constraint child_praise_ledger_delta_check check(delta in (0,1) or delta<0);
alter table public.child_praise_ledger add column corrections jsonb not null default '[]'::jsonb;
create policy owner_praise_update on public.child_praise_ledger for update to authenticated using ((select auth.uid())=user_id and delta>=0) with check ((select auth.uid())=user_id and delta>=0);
grant update(recorded_on,delta,reason) on public.child_praise_ledger to authenticated;
create or replace function public.guard_child_praise() returns trigger language plpgsql security invoker set search_path=public,pg_temp as $$
begin
 if new.user_id is distinct from auth.uid() then raise exception '본인 기록만 입력할 수 있습니다.'; end if;
 perform pg_advisory_xact_lock(hashtext(new.user_id::text),hashtext(new.child));
 if tg_op='UPDATE' then
  if old.delta<0 or new.delta not in (0,1) or new.child<>old.child or new.id<>old.id or new.user_id<>old.user_id or new.created_at<>old.created_at then raise exception '적립 기록의 날짜, 점수, 내용만 수정할 수 있습니다.'; end if;
  new.corrections=old.corrections || jsonb_build_array(jsonb_build_object('recorded_on',old.recorded_on,'delta',old.delta,'reason',old.reason,'changed_at',now()));
 elsif new.delta=0 then raise exception '신규 칭찬은 1점으로 적립해 주세요.';
 end if;
 if new.recorded_on > (now() at time zone 'Asia/Seoul')::date then raise exception '미래 날짜는 입력할 수 없습니다.'; end if;
 if new.delta=1 and (select count(*) from public.child_praise_ledger where user_id=new.user_id and child=new.child and recorded_on=new.recorded_on and delta>0 and id<>new.id)>=2 then raise exception '하루 칭찬은 최대 2회입니다.'; end if;
 if exists(select 1 from (select sum(sum(delta)) over(order by recorded_on) as balance from (select recorded_on,delta from public.child_praise_ledger where user_id=new.user_id and child=new.child and id<>new.id union all select new.recorded_on,new.delta) q group by recorded_on) s where balance<0) then raise exception '이미 사용한 포인트가 있어 해당 수정은 잔액이 부족합니다.'; end if;
 return new;
end $$;
create trigger child_praise_update_guard before update on public.child_praise_ledger for each row execute function public.guard_child_praise();
