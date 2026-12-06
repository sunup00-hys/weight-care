import {blank,areas,today} from '../english-core.mjs';
import {writeFileSync} from 'node:fs';
const l=blank('lesson','seojun');l.id='qa-rollback-lesson';l.data.actual_topic='QA rollback';l.data.content='Rollback-only fixture';
const a=blank('assessment','seojun');a.id='qa-rollback-assess';a.data.difficulty='QA';a.data.evidence='Rollback only';a.data.scores=Object.fromEntries(Object.keys(areas).map(k=>[k,{score:70,questions:3,criterion:'QA-v1',difficulty:'QA',evidence:'Rollback'}]));
const lesson=JSON.stringify(l),assessment=JSON.stringify(a);
writeFileSync('/tmp/english-db-test.sql',`begin;
select set_config('request.jwt.claim.sub',(select id::text from auth.users limit 1),true);
set local role authenticated;
do $test$
declare l jsonb:=$j$${lesson}$j$; a jsonb:=$j$${assessment}$j$; result jsonb; caught boolean;
begin
 result:=public.save_child_english(jsonb_build_array(l,a));assert (result->>'saved')::int=2,'save';
 assert (select count(*) from public.child_english_records where id like 'qa-rollback-%')=2,'read';
 result:=public.save_child_english(jsonb_build_array(l));assert (result->>'duplicates')::int=1,'idempotent';
 caught:=false;begin perform public.save_child_english(jsonb_build_array(jsonb_set(l,'{data,content}','"changed"')));exception when others then caught:=true;end;assert caught,'conflicting duplicate';
 result:=public.save_child_english(jsonb_build_array(jsonb_set(l,'{data,content}','"updated"')||'{"expected_version":1}'));assert (result->>'saved')::int=1,'update';
 assert (select version from public.child_english_records where id='qa-rollback-lesson')=2,'version';
 caught:=false;begin perform public.save_child_english(jsonb_build_array(l||'{"expected_version":1}'));exception when others then caught:=true;end;assert caught,'stale update';
 caught:=false;begin perform public.save_child_english(jsonb_build_array(jsonb_set(l,'{id}','"qa-rollback-atomic"'),jsonb_set(a,'{data,scores,grammar,score}','999')));exception when others then caught:=true;end;assert caught,'invalid score rejected';
 assert not exists(select 1 from public.child_english_records where id='qa-rollback-atomic'),'atomic rollback';
 caught:=false;begin perform public.save_child_english(jsonb_build_array(l||'{"is_example":true}'));exception when others then caught:=true;end;assert caught,'example rejected';
 delete from public.child_english_records where id='qa-rollback-lesson';assert not exists(select 1 from public.child_english_records where id='qa-rollback-lesson'),'delete';
 assert (select count(*) from public.child_english_history where id='qa-rollback-lesson')=2,'audit';
 perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
 assert not exists(select 1 from public.child_english_records where id='qa-rollback-assess'),'other owner cannot read';
 update public.child_english_records set data=data where id='qa-rollback-assess';assert not found,'other owner cannot update';
 delete from public.child_english_records where id='qa-rollback-assess';assert not found,'other owner cannot delete';
 caught:=false;begin insert into public.child_english_records(user_id,child,kind,id,date,data) values('00000000-0000-0000-0000-000000000002','seojun','lesson','qa-rollback-steal',(l->>'date')::date,l->'data');exception when others then caught:=true;end;assert caught,'owner substitution rejected';
end $test$;
set local role anon;
do $test$ declare caught boolean:=false;begin begin perform count(*) from public.child_english_records;exception when insufficient_privilege then caught:=true;end;assert caught,'anon blocked';end $test$;
reset role;
rollback;
select 'PASS: CRUD, optimistic concurrency, atomic import, duplicates, example rejection, audit, RLS isolation and anonymous denial; fixtures rolled back' as result,
(select count(*) from public.child_english_records) as live_english_records;
`);
