-- Additive only. Existing child growth, daily tasks and praise tables are untouched.
create extension if not exists pg_jsonschema with schema extensions;
create table public.child_english_records (
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 child text not null check (child in ('seojun','chaewon')),
 kind text not null check (kind in ('lesson','assessment','curriculum','item','level','report','profile')),
 id text not null check (id ~ '^[A-Za-z0-9][A-Za-z0-9_.:-]{5,119}$'),
 date date not null,
 data jsonb not null check (jsonb_typeof(data)='object' and octet_length(data::text)<150000),
 version integer not null default 1,
 updated_at timestamptz not null default now(),
 primary key (user_id,child,kind,id)
);
create index child_english_date on public.child_english_records(user_id,child,date,kind);
create table public.child_english_history (
 audit_id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 child text not null, kind text not null, id text not null,
 operation text not null, snapshot jsonb not null,
 changed_at timestamptz not null default now()
);
create index child_english_history_owner on public.child_english_history(user_id,child,id);
alter table public.child_english_records enable row level security;
alter table public.child_english_history enable row level security;
create policy english_owner on public.child_english_records for all to authenticated
 using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy english_history_read on public.child_english_history for select to authenticated using ((select auth.uid())=user_id);
create policy english_history_append on public.child_english_history for insert to authenticated with check ((select auth.uid())=user_id and pg_trigger_depth()>0);
revoke all on public.child_english_records, public.child_english_history from anon;
grant select,insert,update,delete on public.child_english_records to authenticated;
grant select,insert on public.child_english_history to authenticated;
grant usage on sequence public.child_english_history_audit_id_seq to authenticated;

create function public.english_record_shape(r jsonb) returns boolean language sql immutable set search_path = '' as $fn$
 select extensions.jsonb_matches_schema($schema${"oneOf":[{"type":"object","properties":{"kind":{"const":"lesson"},"id":{"type":"string","pattern":"^[A-Za-z0-9][A-Za-z0-9_.:-]{5,119}$"},"child":{"enum":["seojun","chaewon"]},"date":{"type":"string","format":"date","pattern":"^\\d{4}-\\d{2}-\\d{2}$"},"data":{"type":"object","properties":{"minutes":{"type":"integer","minimum":1,"maximum":240},"planned_topic":{"type":"string","maxLength":5000},"actual_topic":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"},"topic_changed":{"type":"boolean"},"content":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"},"words":{"type":"array","items":{"type":"string","maxLength":1000},"maxItems":300},"expressions":{"type":"array","items":{"type":"string","maxLength":1000},"maxItems":300},"grammar":{"type":"string","maxLength":5000},"corrections":{"type":"array","items":{"type":"object","properties":{"wrong":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"},"correct":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"},"reason":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"}},"required":["wrong","correct","reason"],"additionalProperties":false},"maxItems":300},"sentences":{"type":"array","items":{"type":"object","properties":{"text":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"},"eligible":{"type":"boolean"},"outcome":{"enum":["independent","hint","explanation","repeat","incomplete"]},"reason":{"type":"string","maxLength":5000}},"required":["text","eligible","outcome","reason"],"additionalProperties":false},"maxItems":300},"achievement":{"anyOf":[{"type":"number","minimum":0,"maximum":100},{"type":"null"}]},"attitude":{"type":"string","maxLength":5000},"strengths":{"type":"string","maxLength":5000},"needs":{"type":"string","maxLength":5000},"parent_guidance":{"type":"string","maxLength":5000},"next_topic":{"type":"string","maxLength":5000},"review":{"type":"array","items":{"type":"string","maxLength":1000},"maxItems":300}},"required":["minutes","planned_topic","actual_topic","topic_changed","content","words","expressions","grammar","corrections","sentences","achievement","attitude","strengths","needs","parent_guidance","next_topic","review"],"additionalProperties":false},"is_example":{"const":false}},"required":["kind","id","child","date","data"],"additionalProperties":false},{"type":"object","properties":{"kind":{"const":"assessment"},"id":{"type":"string","pattern":"^[A-Za-z0-9][A-Za-z0-9_.:-]{5,119}$"},"child":{"enum":["seojun","chaewon"]},"date":{"type":"string","format":"date","pattern":"^\\d{4}-\\d{2}-\\d{2}$"},"data":{"type":"object","properties":{"type":{"enum":["initial","weekly","monthly"]},"rubric_id":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"},"difficulty":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"},"evidence":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"},"scores":{"type":"object","properties":{"vocabulary":{"type":"object","properties":{"score":{"type":"number","minimum":0,"maximum":100},"questions":{"type":"integer","minimum":1,"maximum":100},"criterion":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"},"difficulty":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"},"evidence":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"}},"required":["score","questions","criterion","difficulty","evidence"],"additionalProperties":false},"grammar":{"type":"object","properties":{"score":{"type":"number","minimum":0,"maximum":100},"questions":{"type":"integer","minimum":1,"maximum":100},"criterion":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"},"difficulty":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"},"evidence":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"}},"required":["score","questions","criterion","difficulty","evidence"],"additionalProperties":false},"construction":{"type":"object","properties":{"score":{"type":"number","minimum":0,"maximum":100},"questions":{"type":"integer","minimum":1,"maximum":100},"criterion":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"},"difficulty":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"},"evidence":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"}},"required":["score","questions","criterion","difficulty","evidence"],"additionalProperties":false},"listening":{"type":"object","properties":{"score":{"type":"number","minimum":0,"maximum":100},"questions":{"type":"integer","minimum":1,"maximum":100},"criterion":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"},"difficulty":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"},"evidence":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"}},"required":["score","questions","criterion","difficulty","evidence"],"additionalProperties":false},"fluency":{"type":"object","properties":{"score":{"type":"number","minimum":0,"maximum":100},"questions":{"type":"integer","minimum":1,"maximum":100},"criterion":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"},"difficulty":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"},"evidence":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"}},"required":["score","questions","criterion","difficulty","evidence"],"additionalProperties":false},"transfer":{"type":"object","properties":{"score":{"type":"number","minimum":0,"maximum":100},"questions":{"type":"integer","minimum":1,"maximum":100},"criterion":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"},"difficulty":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"},"evidence":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"}},"required":["score","questions","criterion","difficulty","evidence"],"additionalProperties":false}},"required":[],"additionalProperties":false}},"required":["type","rubric_id","difficulty","evidence","scores"],"additionalProperties":false},"is_example":{"const":false}},"required":["kind","id","child","date","data"],"additionalProperties":false},{"type":"object","properties":{"kind":{"const":"curriculum"},"id":{"type":"string","pattern":"^[A-Za-z0-9][A-Za-z0-9_.:-]{5,119}$"},"child":{"enum":["seojun","chaewon"]},"date":{"type":"string","format":"date","pattern":"^\\d{4}-\\d{2}-\\d{2}$"},"data":{"type":"object","properties":{"week":{"type":"integer","minimum":1,"maximum":12},"topic":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"},"goal":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"},"diagnosis_basis":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"},"status":{"enum":["planned","learning","review","mastered","deferred"]},"defer_reason":{"type":"string","maxLength":5000}},"required":["week","topic","goal","diagnosis_basis","status","defer_reason"],"additionalProperties":false},"is_example":{"const":false}},"required":["kind","id","child","date","data"],"additionalProperties":false},{"type":"object","properties":{"kind":{"const":"item"},"id":{"type":"string","pattern":"^[A-Za-z0-9][A-Za-z0-9_.:-]{5,119}$"},"child":{"enum":["seojun","chaewon"]},"date":{"type":"string","format":"date","pattern":"^\\d{4}-\\d{2}-\\d{2}$"},"data":{"type":"object","properties":{"type":{"enum":["expression","grammar"]},"text":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"},"first_date":{"type":"string","format":"date","pattern":"^\\d{4}-\\d{2}-\\d{2}$"},"status":{"enum":["planned","learning","review","mastered","deferred"]},"attempts":{"type":"array","items":{"type":"object","properties":{"date":{"type":"string","format":"date","pattern":"^\\d{4}-\\d{2}-\\d{2}$"},"correct":{"type":"boolean"},"hint":{"type":"boolean"},"novel":{"type":"boolean"},"repeated":{"type":"boolean"}},"required":["date","correct","hint","novel","repeated"],"additionalProperties":false},"maxItems":300}},"required":["type","text","first_date","status","attempts"],"additionalProperties":false},"is_example":{"const":false}},"required":["kind","id","child","date","data"],"additionalProperties":false},{"type":"object","properties":{"kind":{"const":"level"},"id":{"type":"string","pattern":"^[A-Za-z0-9][A-Za-z0-9_.:-]{5,119}$"},"child":{"enum":["seojun","chaewon"]},"date":{"type":"string","format":"date","pattern":"^\\d{4}-\\d{2}-\\d{2}$"},"data":{"type":"object","properties":{"level":{"type":"integer","minimum":1,"maximum":7},"reason":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"},"assessment_id":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"},"construction_evidence":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"},"grammar_evidence":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"},"conversation_evidence":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"}},"required":["level","reason","assessment_id","construction_evidence","grammar_evidence","conversation_evidence"],"additionalProperties":false},"is_example":{"const":false}},"required":["kind","id","child","date","data"],"additionalProperties":false},{"type":"object","properties":{"kind":{"const":"report"},"id":{"type":"string","pattern":"^[A-Za-z0-9][A-Za-z0-9_.:-]{5,119}$"},"child":{"enum":["seojun","chaewon"]},"date":{"type":"string","format":"date","pattern":"^\\d{4}-\\d{2}-\\d{2}$"},"data":{"type":"object","properties":{"period":{"enum":["weekly","monthly"]},"start":{"type":"string","format":"date","pattern":"^\\d{4}-\\d{2}-\\d{2}$"},"end":{"type":"string","format":"date","pattern":"^\\d{4}-\\d{2}-\\d{2}$"},"teacher_opinion":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"},"parent_guidance":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"},"strategy":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"},"observed_attitude":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"},"strengths":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"},"recurring_errors":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"}},"required":["period","start","end","teacher_opinion","parent_guidance","strategy","observed_attitude","strengths","recurring_errors"],"additionalProperties":false},"is_example":{"const":false}},"required":["kind","id","child","date","data"],"additionalProperties":false},{"type":"object","properties":{"kind":{"const":"profile"},"id":{"type":"string","pattern":"^[A-Za-z0-9][A-Za-z0-9_.:-]{5,119}$"},"child":{"enum":["seojun","chaewon"]},"date":{"type":"string","format":"date","pattern":"^\\d{4}-\\d{2}-\\d{2}$"},"data":{"type":"object","properties":{"display_name":{"type":"string","maxLength":5000,"minLength":1,"pattern":"\\S"},"grade":{"type":"integer","minimum":1,"maximum":6},"diagnosis":{"type":"string","maxLength":5000}},"required":["display_name","grade","diagnosis"],"additionalProperties":false},"is_example":{"const":false}},"required":["kind","id","child","date","data"],"additionalProperties":false}]}$schema$::json, r);
$fn$;
create function public.english_guard() returns trigger language plpgsql security invoker set search_path='' as $$
declare s jsonb; k text; d jsonb; local_day date := (now() at time zone 'Asia/Seoul')::date;
begin
 if tg_op='DELETE' then
  insert into public.child_english_history(user_id,child,kind,id,operation,snapshot) values(old.user_id,old.child,old.kind,old.id,'DELETE',to_jsonb(old));return old;
 end if;
 if not public.english_record_shape(jsonb_build_object('kind',new.kind,'id',new.id,'child',new.child,'date',new.date,'data',new.data)) then raise exception '영어 기록 형식 오류: %',new.kind;end if;
 d:=new.data;
 if new.kind in ('lesson','assessment','level','item','report') and new.date>local_day then raise exception '미래 수업·평가 기록은 저장할 수 없습니다.';end if;
 if new.kind='lesson' then
  for s in select value from jsonb_array_elements(d->'sentences') loop
   if (s->>'eligible')::boolean=false and length(trim(s->>'reason'))=0 then raise exception '평가 제외 사유가 필요합니다.';end if;
  end loop;
 end if;
 if new.kind='item' then
  if (d->>'first_date')::date>local_day then raise exception '최초 학습일 오류';end if;
  for s in select value from jsonb_array_elements(d->'attempts') loop
   if (s->>'date')::date<(d->>'first_date')::date or (s->>'date')::date>local_day then raise exception '복습일 오류';end if;
  end loop;
  if d->>'status'='mastered' and not exists(select 1 from jsonb_array_elements(d->'attempts') a where (a->>'date')::date>(d->>'first_date')::date and (a->>'correct')::boolean and not (a->>'hint')::boolean and (a->>'novel')::boolean and not (a->>'repeated')::boolean) then raise exception '지연 독립 응용 근거가 필요합니다.';end if;
 end if;
 if new.kind='report' and (d->>'start')::date>(d->>'end')::date then raise exception '리포트 기간 오류';end if;
 if new.kind='level' and not exists(select 1 from public.child_english_records a where a.user_id=new.user_id and a.child=new.child and a.kind='assessment' and a.id=d->>'assessment_id' and a.date<=new.date and (select count(*) from jsonb_object_keys(a.data->'scores'))=6) then raise exception '레벨 변경에는 같은 아이의 완료된 이전 실력 평가가 필요합니다.';end if;
 if tg_op='UPDATE' then
  if (new.user_id,new.child,new.kind,new.id) is distinct from (old.user_id,old.child,old.kind,old.id) then raise exception '기록 식별자는 수정할 수 없습니다.';end if;
  insert into public.child_english_history(user_id,child,kind,id,operation,snapshot) values(old.user_id,old.child,old.kind,old.id,'UPDATE',to_jsonb(old));new.version:=old.version+1;
 else new.version:=1;end if;
 new.updated_at:=now();return new;
end $$;
create trigger english_guard before insert or update or delete on public.child_english_records for each row execute function public.english_guard();
-- Atomic batch API; auth.uid(), RLS and triggers apply to every statement.
create function public.save_child_english(p_records jsonb) returns jsonb language plpgsql security invoker set search_path='' as $$
declare r jsonb; oldrow public.child_english_records; n integer:=0; skipped integer:=0; v integer; k text;
begin
 if auth.uid() is null then raise exception '로그인이 필요합니다.';end if;
 if jsonb_typeof(p_records)<>'array' or jsonb_array_length(p_records) not between 1 and 100 then raise exception '1~100개 기록이 필요합니다.';end if;
 if exists(select 1 from jsonb_array_elements(p_records) x group by x->>'child',x->>'kind',x->>'id' having count(*)>1) then raise exception '중복된 id입니다.';end if;
 -- Serialize imports and edits per account; handles concurrent identical imports.
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 for r in select value from jsonb_array_elements(p_records) order by case value->>'kind' when 'assessment' then 0 when 'level' then 2 else 1 end loop
  if not public.english_record_shape(r-'expected_version') then raise exception 'JSON 형식을 확인하세요.';end if;
  select * into oldrow from public.child_english_records where user_id=auth.uid() and child=r->>'child' and kind=r->>'kind' and id=r->>'id' for update;
  if found then
   if r ? 'expected_version' then
    if (r->>'expected_version')::integer<>oldrow.version then raise exception '다른 기기에서 변경되었습니다. 새로고침 후 수정하세요.';end if;
    update public.child_english_records set data=r->'data',date=(r->>'date')::date where user_id=auth.uid() and child=oldrow.child and kind=oldrow.kind and id=oldrow.id;
    n:=n+1;
   elsif oldrow.data=r->'data' and oldrow.date=(r->>'date')::date then skipped:=skipped+1;
   else raise exception '같은 id에 다른 내용이 있습니다. 기존 기록의 수정 버튼을 이용하세요: %',r->>'id';end if;
  else
   if r ? 'expected_version' then raise exception '기록이 삭제되었습니다. 새로고침하세요.';end if;
   insert into public.child_english_records(user_id,child,kind,id,date,data) values(auth.uid(),r->>'child',r->>'kind',r->>'id',(r->>'date')::date,r->'data');n:=n+1;
  end if;
 end loop;
 return jsonb_build_object('saved',n,'duplicates',skipped);
end $$;
revoke all on function public.save_child_english(jsonb),public.english_guard(),public.english_record_shape(jsonb) from public,anon;
grant execute on function public.save_child_english(jsonb),public.english_record_shape(jsonb) to authenticated;
