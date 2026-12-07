-- Reject a renamed copy when the same owner's deletion audit proves identical
-- learner/date/full lesson content. Do not infer identity from vague similarity.
do $patch$
declare ns text;ddl text;needle text;replacement text;
begin
 foreach ns in array array['public','english_sandbox'] loop
  ddl:=pg_get_functiondef((ns||'.english_v2_guard()')::regprocedure);
  needle:='d:=new.data;';
  replacement:=format($clone$
 if tg_op='INSERT' and new.kind='lesson' and exists(
  select 1 from %I.child_english_history h
  where h.user_id=new.user_id and h.child=new.child and h.kind='lesson' and h.operation='DELETE'
   and h.snapshot->>'date'=new.date::text and h.snapshot->'data'=new.data
 ) then raise exception '삭제된 수업과 날짜·전체 내용이 같은 복제 기록입니다. 원래 ID와 삭제 이력을 확인하세요.';end if;
 d:=new.data;
$clone$,ns);
  if position(needle in ddl)=0 then raise exception 'Unexpected v2 guard definition';end if;
  execute replace(ddl,needle,replacement);
 end loop;
end $patch$;
