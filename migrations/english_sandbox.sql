-- Test-only objects. Never copy production rows or alter production tables/functions.
create schema english_sandbox;
revoke all on schema english_sandbox from public,anon;
grant usage on schema english_sandbox to authenticated;
do $clone$
declare t text;p record;f record;tr record;g record;ddl text;
begin
 foreach t in array array['child_english_records','child_english_history','child_english_inbox','child_english_sync_log','child_english_tombstones'] loop
  execute format('create table english_sandbox.%I (like public.%I including all)',t,t);
  execute format('alter table english_sandbox.%I enable row level security',t);
  execute format('alter table english_sandbox.%I add constraint sandbox_owner_fk foreign key(user_id) references auth.users(id) on delete cascade',t);
  execute format('revoke all on english_sandbox.%I from public,anon,authenticated',t);
  for p in select * from pg_policies where schemaname='public' and tablename=t loop
   ddl:=format('create policy %I on english_sandbox.%I for %s to authenticated',p.policyname,t,p.cmd);
   if p.qual is not null then ddl:=ddl||' using ('||p.qual||')';end if;
   if p.with_check is not null then ddl:=ddl||' with check ('||p.with_check||')';end if;
   execute ddl;
  end loop;
  for g in select privilege_type from information_schema.role_table_grants where table_schema='public' and table_name=t and grantee='authenticated' loop
   execute format('grant %s on english_sandbox.%I to authenticated',g.privilege_type,t);
  end loop;
 end loop;
 for f in select pgp.oid,pg_get_functiondef(pgp.oid) as definition from pg_proc pgp join pg_namespace n on pgp.pronamespace=n.oid where n.nspname='public' and pgp.proname in ('english_record_shape','english_guard','english_v2_guard','english_preserve_created','save_child_english','receive_child_english','process_child_english','sync_child_english') loop
  execute replace(f.definition,'public.','english_sandbox.');
 end loop;
 for tr in select pg_get_triggerdef(pgt.oid) as definition,fp.proname as function_name from pg_trigger pgt join pg_proc fp on fp.oid=pgt.tgfoid join pg_class c on c.oid=pgt.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname='child_english_records' and not pgt.tgisinternal loop
  execute regexp_replace(replace(tr.definition,'public.','english_sandbox.'),'EXECUTE FUNCTION [^(]+','EXECUTE FUNCTION english_sandbox.'||quote_ident(tr.function_name));
 end loop;
end $clone$;
revoke all on all functions in schema english_sandbox from public,anon;
grant execute on all functions in schema english_sandbox to authenticated;
grant usage on all sequences in schema english_sandbox to authenticated;
create table english_sandbox.test_runs (
 id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),source_revision text not null default '3f8fa2591d359075368116668514a4ba065065e1',
 label text not null default 'TEST ONLY · 운영 통계와 분리'
);
alter table english_sandbox.test_runs enable row level security;
create policy sandbox_run_owner on english_sandbox.test_runs for all to authenticated using((select auth.uid())=user_id) with check((select auth.uid())=user_id);
grant select,insert,delete on english_sandbox.test_runs to authenticated;
revoke all on english_sandbox.test_runs from public,anon;
create function public.english_test_start() returns jsonb language plpgsql security invoker set search_path='' as $$
declare r english_sandbox.test_runs;
begin
 if auth.uid() is null then raise exception '로그인이 필요합니다.';end if;
 if (select count(*) from english_sandbox.test_runs where user_id=auth.uid())>=20 then raise exception '테스트 실행 20개 제한: 기존 실행을 정리한 뒤 다시 시작하세요.';end if;
 insert into english_sandbox.test_runs(user_id) values(auth.uid()) returning * into r;
 return jsonb_build_object('test_only',true,'run_id',r.id,'created_at',r.created_at,'source_revision',r.source_revision);
end $$;
create function english_sandbox.assert_run(p_run uuid) returns void language plpgsql security invoker set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from english_sandbox.test_runs where id=p_run and user_id=auth.uid()) then raise exception '테스트 실행 접근 권한이 없습니다.';end if;
end $$;
create function public.english_test_read(p_run uuid,p_child text default null) returns jsonb language plpgsql security invoker set search_path='' as $$
declare rows jsonb;inbox jsonb;
begin
 perform english_sandbox.assert_run(p_run);
 if p_child is not null and p_child not in ('seojun','chaewon') then raise exception '테스트 학습자 오류';end if;
 select coalesce(jsonb_agg(to_jsonb(r) order by date,id),'[]') into rows from english_sandbox.child_english_records r where user_id=auth.uid() and id like 'test:'||p_run::text||':%' and (p_child is null or child=p_child);
 select coalesce(jsonb_agg(to_jsonb(i)-'payload' order by received_at,id),'[]') into inbox from english_sandbox.child_english_inbox i where user_id=auth.uid() and lesson_id like 'test:'||p_run::text||':%' and (p_child is null or child=p_child);
 return jsonb_build_object('test_only',true,'run_id',p_run,'records',rows,'inbox',inbox,'project_history_access',false);
end $$;
create function public.english_test_receive(p_run uuid,p_bundle jsonb) returns jsonb language plpgsql security invoker set search_path='' as $$
declare r jsonb;records jsonb:='[]';b jsonb;
begin
 perform english_sandbox.assert_run(p_run);
 if p_bundle->'is_example' is distinct from 'true'::jsonb or p_bundle->'test_only' is distinct from 'true'::jsonb then raise exception 'TEST ONLY / is_example=true 표시가 필요합니다.';end if;
 if jsonb_typeof(p_bundle->'records')<>'array' then raise exception 'records 배열이 필요합니다.';end if;
 for r in select value from jsonb_array_elements(p_bundle->'records') loop
  if r->'is_example' is distinct from 'true'::jsonb or left(r->>'id',length('test:'||p_run::text||':'))<>'test:'||p_run::text||':' then raise exception '테스트 ID 접두사와 예시 표시가 필요합니다.';end if;
  records:=records||jsonb_build_array(r-'is_example');
 end loop;
 -- Example markers are removed only inside the isolated schema. Production still rejects them.
 b:=jsonb_build_object('schema_version',p_bundle->'schema_version','records',records);
 return english_sandbox.receive_child_english(b)||jsonb_build_object('test_only',true,'run_id',p_run);
end $$;
create function public.english_test_process(p_run uuid,p_receipt uuid,p_retry boolean default false) returns jsonb language plpgsql security invoker set search_path='' as $$
begin
 perform english_sandbox.assert_run(p_run);
 if not exists(select 1 from english_sandbox.child_english_inbox where user_id=auth.uid() and id=p_receipt and lesson_id like 'test:'||p_run::text||':%') then raise exception '이 테스트 실행의 수신 기록이 아닙니다.';end if;
 return english_sandbox.process_child_english(p_receipt,p_retry)||jsonb_build_object('test_only',true,'run_id',p_run);
end $$;
create function public.english_test_edit(p_run uuid,p_record jsonb) returns jsonb language plpgsql security invoker set search_path='' as $$
begin
 perform english_sandbox.assert_run(p_run);
 if p_record->'is_example' is distinct from 'true'::jsonb or left(p_record->>'id',length('test:'||p_run::text||':'))<>'test:'||p_run::text||':' or not(p_record ? 'expected_version') then raise exception '테스트 수정 규격 오류';end if;
 return english_sandbox.save_child_english(jsonb_build_array(p_record-'is_example'))||jsonb_build_object('test_only',true);
end $$;
create function public.english_test_delete(p_run uuid,p_id text,p_child text,p_version int) returns jsonb language plpgsql security invoker set search_path='' as $$
declare n int;
begin
 perform english_sandbox.assert_run(p_run);
 if left(p_id,length('test:'||p_run::text||':'))<>'test:'||p_run::text||':' then raise exception '테스트 ID 오류';end if;
 delete from english_sandbox.child_english_records where user_id=auth.uid() and id=p_id and child=p_child and kind='lesson' and version=p_version;
 get diagnostics n=ROW_COUNT;
 if n<>1 then raise exception '기록 없음 또는 버전 충돌';end if;
 return jsonb_build_object('test_only',true,'deleted',n);
end $$;
create function public.english_test_sync(p_run uuid,p_child text default null,p_retry boolean default false) returns jsonb language plpgsql security invoker set search_path='' as $$
declare i record;r jsonb;results jsonb:='[]';
begin
 perform english_sandbox.assert_run(p_run);
 for i in select id from english_sandbox.child_english_inbox where user_id=auth.uid() and lesson_id like 'test:'||p_run::text||':%' and (p_child is null or child=p_child) and (status='received' or p_retry and status in ('failed','conflict')) and attempts<5 order by received_at,id loop
  r:=public.english_test_process(p_run,i.id,p_retry);results:=results||jsonb_build_array(r);
 end loop;
 return jsonb_build_object('test_only',true,'run_id',p_run,'results',results,'synced_at',now());
end $$;
revoke all on function english_sandbox.assert_run(uuid),public.english_test_start(),public.english_test_read(uuid,text),public.english_test_receive(uuid,jsonb),public.english_test_process(uuid,uuid,boolean),public.english_test_edit(uuid,jsonb),public.english_test_delete(uuid,text,text,int),public.english_test_sync(uuid,text,boolean) from public,anon;
grant execute on function english_sandbox.assert_run(uuid),public.english_test_start(),public.english_test_read(uuid,text),public.english_test_receive(uuid,jsonb),public.english_test_process(uuid,uuid,boolean),public.english_test_edit(uuid,jsonb),public.english_test_delete(uuid,text,text,int),public.english_test_sync(uuid,text,boolean) to authenticated;
