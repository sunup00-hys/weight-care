import {dummyBundle} from '../english-test-core.mjs';
import {writeFileSync} from 'node:fs';
const placeholder='00000000-0000-0000-0000-000000000000',bundle=dummyBundle(placeholder);
writeFileSync('/tmp/english-sandbox-test.sql',`begin;
create temporary table prod_baseline as select 'records' as t,count(*) n,md5(coalesce(string_agg(to_jsonb(r)::text,'' order by to_jsonb(r)::text),'')) digest from public.child_english_records r union all select 'inbox',count(*),md5(coalesce(string_agg(to_jsonb(r)::text,'' order by to_jsonb(r)::text),'')) from public.child_english_inbox r union all select 'history',count(*),md5(coalesce(string_agg(to_jsonb(r)::text,'' order by to_jsonb(r)::text),'')) from public.child_english_history r union all select 'tombstones',count(*),md5(coalesce(string_agg(to_jsonb(r)::text,'' order by to_jsonb(r)::text),'')) from public.child_english_tombstones r union all select 'sync_log',count(*),md5(coalesce(string_agg(to_jsonb(r)::text,'' order by to_jsonb(r)::text),'')) from public.child_english_sync_log r;
do $setup$ begin perform set_config('request.jwt.claim.sub',(select id::text from auth.users limit 1),true);end $setup$;
set local role authenticated;
do $test$
declare run uuid;b jsonb:=$json$${JSON.stringify(bundle)}$json$;receipt jsonb;r jsonb;state jsonb;v int;caught boolean:=false;
begin
 run:=(public.english_test_start()->>'run_id')::uuid;
 b:=replace(b::text,'${placeholder}',run::text)::jsonb;
 state:=public.english_test_read(run,'seojun');assert jsonb_array_length(state->'records')=0,'context empty';
 receipt:=public.english_test_receive(run,b);assert receipt->>'status'='received','received';
 perform set_config('english.sync_write','',true); -- simulate fresh HTTP transaction
 r:=public.english_test_process(run,(receipt->>'receipt_id')::uuid);assert r->>'status'='applied','applied';
 state:=public.english_test_read(run,'seojun');assert (select count(*) from jsonb_array_elements(state->'records') x where x->>'kind'='lesson')=1,'status lesson 1';
 assert (select sum((x->'data'->>'minutes')::int) from jsonb_array_elements(state->'records') x where x->>'kind'='lesson')=12,'status time 12';
 r:=public.english_test_receive(run,b);assert r->>'receipt_id'=receipt->>'receipt_id','idempotent receipt';
 perform set_config('english.sync_write','',true); -- simulate fresh HTTP transaction
 r:=public.english_test_process(run,(receipt->>'receipt_id')::uuid);assert (r->>'saved')::int=0,'repeat saved zero';
 state:=public.english_test_read(run,'seojun');assert jsonb_array_length(state->'records')=2,'no duplicate rows';
 assert jsonb_array_length(public.english_test_read(run,'chaewon')->'records')=0,'child separation';
 r:=jsonb_build_object('kind','lesson','id',b->'records'->0->>'id','child','seojun','date',b->'records'->0->>'date','data',jsonb_set(b->'records'->0->'data','{content}','"TEST ONLY parent edit"'),'expected_version',1,'is_example',true);
 perform public.english_test_edit(run,r);
 r:=public.english_test_receive(run,jsonb_set(b,'{records,0,data,content}','"TEST ONLY stale remote edit"'));
 perform set_config('english.sync_write','',true); -- simulate fresh HTTP transaction
 r:=public.english_test_process(run,(r->>'receipt_id')::uuid);assert r->>'status'='conflict','parent edits protected';
 select version into v from english_sandbox.child_english_records where user_id=auth.uid() and id=b->'records'->0->>'id';
 perform public.english_test_delete(run,b->'records'->0->>'id','seojun',v);
 r:=public.english_test_receive(run,jsonb_set(b,'{records,0,data,content}','"TEST ONLY resurrection"'));
 perform set_config('english.sync_write','',true); -- simulate fresh HTTP transaction
 r:=public.english_test_process(run,(r->>'receipt_id')::uuid);assert r->>'status'='deleted','tombstone protection';
 begin perform public.english_test_receive(run,jsonb_set(b,'{is_example}','false'));exception when others then caught:=true;end;assert caught,'test marker required';
 perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
 caught:=false;begin perform public.english_test_read(run,'seojun');exception when others then caught:=true;end;assert caught,'other owner denied';
 assert not has_function_privilege('anon','public.english_test_start()','execute'),'anonymous denied';
 assert not has_schema_privilege('anon','english_sandbox','usage'),'anonymous schema denied';
end $test$;
reset role;
do $isolation$
declare row record;now_digest text;now_count bigint;
begin
 for row in select * from prod_baseline loop
  execute format($q$select count(*),md5(coalesce(string_agg(to_jsonb(r)::text,'' order by to_jsonb(r)::text),'')) from public.child_english_%I r$q$,case row.t when 'records' then 'records' when 'inbox' then 'inbox' when 'history' then 'history' when 'tombstones' then 'tombstones' else 'sync_log' end) into now_count,now_digest;
  assert now_count=row.n,'production count changed';assert now_digest=row.digest,'production contents changed';
 end loop;
end $isolation$;
rollback;
select 'PASS: isolated context/receive/status, 1 lesson/12min, repeat ID, parent edit, tombstone, markers, other-owner/anonymous denial; production counts unchanged; test fixtures rolled back' as result;
`);
