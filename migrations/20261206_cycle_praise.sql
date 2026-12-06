create function public.cycle_child_praise(p_child text,p_date date,p_expected integer) returns integer language plpgsql security invoker set search_path=public,pg_temp as $$
declare n integer; owner_id uuid=auth.uid();
begin
 if owner_id is null or p_child not in ('seojun','chaewon') or p_date is null or p_date<date '2026-12-01' or p_date>(now() at time zone 'Asia/Seoul')::date then raise exception '아이와 기록 날짜를 확인해 주세요.'; end if;
 perform pg_advisory_xact_lock(hashtext(owner_id::text),hashtext(p_child));
 select count(*) into n from public.child_praise_ledger where user_id=owner_id and child=p_child and recorded_on=p_date and delta>0;
 if p_expected is distinct from n then raise exception '다른 곳에서 점수가 변경되었습니다. 최신 점수를 확인하고 다시 눌러 주세요.'; end if;
 if n<2 then
  insert into public.child_praise_ledger(user_id,child,recorded_on,delta,reason) values(owner_id,p_child,p_date,1,'달력에서 칭찬 적립');return n+1;
 else
  update public.child_praise_ledger set delta=0 where user_id=owner_id and child=p_child and recorded_on=p_date and delta>0;return 0;
 end if;
end $$;
revoke all on function public.cycle_child_praise(text,date,integer) from public,anon;
grant execute on function public.cycle_child_praise(text,date,integer) to authenticated;
