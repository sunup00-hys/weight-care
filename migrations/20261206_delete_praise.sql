alter table public.child_praise_ledger add column deleted_at timestamptz;
grant update(deleted_at) on public.child_praise_ledger to authenticated;
create policy owner_praise_soft_delete on public.child_praise_ledger for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id and deleted_at is not null);
create or replace function public.guard_child_praise() returns trigger language plpgsql security invoker set search_path=public,pg_temp as $$
begin
 if new.user_id is distinct from auth.uid() then raise exception '본인 기록만 입력할 수 있습니다.'; end if;
 perform pg_advisory_xact_lock(hashtext(new.user_id::text),hashtext(new.child));
 if tg_op='UPDATE' then
  if old.deleted_at is not null then raise exception '삭제된 기록은 수정할 수 없습니다.'; end if;
  if new.deleted_at is not null then
   if (to_jsonb(new)-'deleted_at'-'corrections') is distinct from (to_jsonb(old)-'deleted_at'-'corrections') then raise exception '삭제와 다른 수정을 동시에 할 수 없습니다.'; end if;
  else
  if old.delta<0 or new.delta not in (0,1) or new.child<>old.child or new.id<>old.id or new.user_id<>old.user_id or new.created_at<>old.created_at then raise exception '적립 기록의 날짜, 점수, 내용만 수정할 수 있습니다.'; end if;
  end if;
  new.corrections=old.corrections || jsonb_build_array(jsonb_build_object('recorded_on',old.recorded_on,'delta',old.delta,'reason',old.reason,'deleted_at',old.deleted_at,'changed_at',now()));
 elsif new.deleted_at is not null then raise exception '삭제 상태로 새 기록을 만들 수 없습니다.';
 elsif new.delta=0 then raise exception '신규 칭찬은 1점으로 적립해 주세요.';
 end if;
 if new.recorded_on > (now() at time zone 'Asia/Seoul')::date then raise exception '미래 날짜는 입력할 수 없습니다.'; end if;
 if new.deleted_at is null and new.delta=1 and (select count(*) from public.child_praise_ledger where user_id=new.user_id and child=new.child and recorded_on=new.recorded_on and delta>0 and deleted_at is null and id<>new.id)>=2 then raise exception '하루 칭찬은 최대 2회입니다.'; end if;
 if exists(select 1 from (select sum(sum(delta)) over(order by recorded_on) as balance from (select recorded_on,delta from public.child_praise_ledger where user_id=new.user_id and child=new.child and deleted_at is null and id<>new.id union all select new.recorded_on,new.delta where new.deleted_at is null) q group by recorded_on) s where balance<0) then raise exception '이미 사용한 포인트가 있어 해당 수정은 잔액이 부족합니다.'; end if;
 return new;
end $$;
create or replace function public.cycle_child_praise(p_child text,p_date date,p_expected integer) returns integer language plpgsql security invoker set search_path=public,pg_temp as $$
declare n integer; owner_id uuid=auth.uid();
begin
 if owner_id is null or p_child not in ('seojun','chaewon') or p_date is null or p_date<date '2026-12-01' or p_date>(now() at time zone 'Asia/Seoul')::date then raise exception '아이와 기록 날짜를 확인해 주세요.'; end if;
 perform pg_advisory_xact_lock(hashtext(owner_id::text),hashtext(p_child));
 select count(*) into n from public.child_praise_ledger where user_id=owner_id and child=p_child and recorded_on=p_date and deleted_at is null and delta>0;
 if p_expected is distinct from n then raise exception '다른 곳에서 점수가 변경되었습니다. 최신 점수를 확인하고 다시 눌러 주세요.'; end if;
 if n<2 then
  insert into public.child_praise_ledger(user_id,child,recorded_on,delta,reason) values(owner_id,p_child,p_date,1,'달력에서 칭찬 적립');return n+1;
 else
  update public.child_praise_ledger set delta=0 where user_id=owner_id and child=p_child and recorded_on=p_date and deleted_at is null and delta>0;return 0;
 end if;
end $$;
revoke all on function public.cycle_child_praise(text,date,integer) from public,anon;
grant execute on function public.cycle_child_praise(text,date,integer) to authenticated;
