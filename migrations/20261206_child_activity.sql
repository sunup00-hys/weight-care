create table public.child_daily_tasks (
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 child text not null check(child in ('seojun','chaewon')), recorded_on date not null,
 task_id text not null check(task_id in ('speak','elihigh','reading','writing','diary','book','korean')),
 status text not null check(status in ('pending','done','skip')), updated_at timestamptz not null default now(),
 primary key(user_id,child,recorded_on,task_id)
);
alter table public.child_daily_tasks enable row level security;
create policy owner_tasks on public.child_daily_tasks for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
grant select,insert,update,delete on public.child_daily_tasks to authenticated;
create table public.child_praise_ledger (
 id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 child text not null check(child in ('seojun','chaewon')), recorded_on date not null check(recorded_on >= date '2026-12-01'),
 delta integer not null check(delta=1 or delta<0), reason text not null check(length(trim(reason)) between 1 and 300),
 created_at timestamptz not null default now()
);
create index child_praise_owner on public.child_praise_ledger(user_id,child,recorded_on);
alter table public.child_praise_ledger enable row level security;
create policy owner_praise_read on public.child_praise_ledger for select to authenticated using ((select auth.uid())=user_id);
create policy owner_praise_insert on public.child_praise_ledger for insert to authenticated with check ((select auth.uid())=user_id);
revoke all on public.child_praise_ledger from anon,authenticated;
grant select,insert on public.child_praise_ledger to authenticated;
create function public.guard_child_praise() returns trigger language plpgsql security invoker set search_path=public,pg_temp as $$
begin
 if new.user_id is distinct from auth.uid() then raise exception '본인 기록만 입력할 수 있습니다.'; end if;
 perform pg_advisory_xact_lock(hashtext(new.user_id::text),hashtext(new.child));
 if new.recorded_on > (now() at time zone 'Asia/Seoul')::date then raise exception '미래 날짜는 입력할 수 없습니다.'; end if;
 if new.delta=1 and (select count(*) from public.child_praise_ledger where user_id=new.user_id and child=new.child and recorded_on=new.recorded_on and delta>0)>=2 then raise exception '하루 칭찬은 최대 2회입니다.'; end if;
 if exists(select 1 from (select sum(sum(delta)) over(order by recorded_on) as balance from (select recorded_on,delta from public.child_praise_ledger where user_id=new.user_id and child=new.child union all select new.recorded_on,new.delta) q group by recorded_on) s where balance<0) then raise exception '해당 날짜의 포인트 잔액이 부족합니다.'; end if;
 return new;
end $$;
create trigger child_praise_guard before insert on public.child_praise_ledger for each row execute function public.guard_child_praise();
