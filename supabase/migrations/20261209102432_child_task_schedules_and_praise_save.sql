-- Revisions take effect on recorded_on; existing daily check records remain intact.
create table public.child_task_schedules (
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 child text not null check (child in ('seojun','chaewon')),
 task_id text not null check (task_id ~ '^[a-z][a-z0-9_-]{0,79}$'),
 recorded_on date not null check (recorded_on >= date '2026-12-01'),
 label text not null check (length(trim(label)) between 1 and 60),
 weekdays integer[] not null check (cardinality(weekdays) between 1 and 7 and weekdays <@ array[0,1,2,3,4,5,6] and array_position(weekdays,null) is null),
 active boolean not null default true,
 primary key (user_id,child,task_id,recorded_on)
);
alter table public.child_task_schedules enable row level security;
create policy owner_task_schedules on public.child_task_schedules for all to authenticated
 using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
revoke all on public.child_task_schedules from anon,authenticated;
grant select,insert,update on public.child_task_schedules to authenticated;
alter table public.child_daily_tasks drop constraint child_daily_tasks_task_id_check;
alter table public.child_daily_tasks add constraint child_daily_tasks_task_id_check check (task_id ~ '^[a-z][a-z0-9_-]{0,79}$');

-- Return the actual saved row and reject stale editors. RLS and existing audit,
-- daily cap, and chronological balance triggers remain in force.
create function public.edit_child_praise(p_id uuid,p_date date,p_delta integer,p_reason text,p_expected jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare old_row public.child_praise_ledger; saved public.child_praise_ledger; owner_id uuid=auth.uid();
begin
 if owner_id is null then raise exception '로그인이 필요합니다.'; end if;
 select * into old_row from public.child_praise_ledger where id=p_id and user_id=owner_id and deleted_at is null;
 if not found then raise exception '수정할 칭찬 기록을 찾지 못했습니다. 새로고침해 주세요.'; end if;
 perform pg_advisory_xact_lock(hashtext(owner_id::text),hashtext(old_row.child));
 select * into old_row from public.child_praise_ledger where id=p_id and user_id=owner_id and deleted_at is null for update;
 if not found or old_row.delta<0 then raise exception '수정할 칭찬 기록을 찾지 못했습니다.'; end if;
 if p_expected is distinct from jsonb_build_object('recorded_on',old_row.recorded_on,'delta',old_row.delta,'reason',old_row.reason,'corrections',old_row.corrections) then
  raise exception '다른 곳에서 이 기록이 변경되었습니다. 새로고침 후 다시 수정해 주세요.';
 end if;
 if p_delta is null or p_delta not in (0,1,2) or p_date is null or p_reason is null then raise exception '날짜, 점수, 칭찬 내용을 확인해 주세요.'; end if;
 update public.child_praise_ledger set recorded_on=p_date,delta=p_delta,reason=trim(p_reason)
 where id=p_id and user_id=owner_id and deleted_at is null returning * into saved;
 if not found then raise exception '수정 내용을 저장하지 못했습니다.'; end if;
 return to_jsonb(saved);
end $$;
revoke all on function public.edit_child_praise(uuid,date,integer,text,jsonb) from public,anon;
grant execute on function public.edit_child_praise(uuid,date,integer,text,jsonb) to authenticated;
