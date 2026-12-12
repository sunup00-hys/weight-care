create schema speech_private;
revoke all on schema speech_private from public,anon,authenticated;
alter table public.family_speech_lessons
 drop constraint family_speech_lessons_check,
 add column revision integer not null default 1,
 add column cancelled boolean not null default false,
 add column timing jsonb,
 add column display_minutes numeric check(display_minutes between 0 and 1440),
 add column eligible boolean not null default false,
 add column source text not null default 'manual',
 add constraint speech_envelope check (payload->>'schema_version' in ('1','2') and payload->>'learner'=learner and payload->>'lesson_id'=lesson_id and payload->>'date'=lesson_date::text and payload->>'status' in ('partial','complete'));
revoke insert,update,delete,truncate on public.family_speech_lessons from authenticated,anon,public;
create index speech_day on public.family_speech_lessons(user_id,learner,lesson_date);
create table speech_private.clock(
 uid uuid references auth.users on delete cascade, test boolean, kid text check(kid in ('seojun','chaewon')), lid text,
 started timestamptz not null, seen timestamptz not null, active interval default '0', state text default 'running', reason text,
 primary key(uid,test,lid));
create unique index speech_one_open on speech_private.clock(uid,test,kid) where state!='ended';
create table speech_private.inbox(
 id bigint generated always as identity primary key,uid uuid references auth.users on delete cascade,test boolean,kid text,lid text,
 raw jsonb not null,origin text,received timestamptz default now(), attempts int default 0,result text default 'pending',err text, final_test jsonb, processed timestamptz);
create index speech_queue on speech_private.inbox(uid,test,kid,lid,id);
create table speech_private.audit(uid uuid references auth.users on delete cascade,kid text,lid text,snapshot jsonb,edited timestamptz default now());
alter table speech_private.clock enable row level security;
alter table speech_private.inbox enable row level security;
alter table speech_private.audit enable row level security;
create function speech_private.tick(u uuid,t boolean,k text,l text,a text,r text) returns jsonb language plpgsql set search_path='' as $$
declare c speech_private.clock; n timestamptz; goal int:=case when k='seojun' then 1200 else 900 end; elapsed int; act int;
begin
 n:=clock_timestamp();
 update speech_private.clock set state='ended', reason='connection_lost' where uid=u and test=t and kid=k and state!='ended'
 and seen<n-case when state='paused' then interval '30 minutes' else interval '4 minutes' end;
 if a='open' then select lid into l from speech_private.clock where uid=u and test=t and kid=k and state!='ended'; end if;
 select * into c from speech_private.clock where uid=u and test=t and lid=l for update;
 if found then
  if c.kid<>k then raise exception 'learner mismatch'; end if;
 elsif a='start' then
  if exists(select from speech_private.clock where uid=u and test=t and kid=k and state!='ended') then raise exception 'use existing lesson_id'; end if;
  insert into speech_private.clock(uid,test,kid,lid,started,seen) values(u,t,k,l,n,n) returning * into c;
 else
  if a in ('open','read') then return null; end if;
  raise exception 'timer missing';
 end if;
 if c.state!='ended' and a not in ('open','read') then
  if c.state='running' then c.active:=c.active+(n-c.seen); end if;
  if a='pause' then c.state:='paused';
  elsif a='resume' then c.state:='running';
  elsif a='end' then
   if r is null or r not in ('target_reached','learner_stop','connection_lost') or (r='target_reached' and extract(epoch from c.active)<goal) then raise exception 'invalid end_reason or early end'; end if;
   c.state:='ended';c.reason:=r;
  end if;
  c.seen:=n;
  update speech_private.clock set seen=n,state=c.state,active=c.active,reason=c.reason where uid=u and test=t and lid=l;
 end if;
 elapsed:=floor(extract(epoch from c.seen-c.started));act:=floor(extract(epoch from c.active));
 return jsonb_build_object('learner',k,'lesson_id',l,'target_seconds',goal,'started_at',c.started,'server_now',n,'elapsed_seconds',elapsed,'active_seconds',act,'paused_seconds',elapsed-act,'remaining_seconds',greatest(0,goal-act),'timer_status',c.state,'target_reached',act>=goal,'ended_at',case when c.state='ended' then c.seen end,'end_reason',c.reason,'method','server_session','trusted',true);
end $$;

create function speech_private.grade(d jsonb) returns jsonb language plpgsql set search_path='' as $$
declare v int; cov numeric; points numeric; w numeric; dc numeric; ds numeric;
begin
 v:=(d->>'schema_version')::int;
 if v is null or v not in(1,2) or not extensions.jsonb_matches_schema(case when v=2 then $schema${"$schema":"https://json-schema.org/draft/2020-12/schema","title":"Family Speech v2","type":"object","required":["schema_version","learner","lesson_id","date","status","topic","target_minutes","actual_minutes","daily_score","overall_score","coverage","level","answers","skills","kpis","strengths","weaknesses","next_plan","daily_anchors","week","cycle","evaluation","week_complete","audio_observed","expressions","review","stages","practice"],"properties":{"schema_version":{"const":2},"learner":{"enum":["seojun","chaewon"]},"lesson_id":{"type":"string","minLength":6,"maxLength":120,"pattern":"^[A-Za-z0-9_-]+$"},"date":{"type":"string","format":"date","pattern":"^\\d{4}-\\d{2}-\\d{2}$"},"status":{"enum":["complete","partial"]},"topic":{"type":"string","minLength":1},"target_minutes":{"enum":[15,20]},"actual_minutes":{"type":["number","null"],"minimum":0},"daily_score":{"type":["number","null"],"minimum":0,"maximum":100},"overall_score":{"type":["number","null"],"minimum":0,"maximum":100},"coverage":{"type":["number","null"],"minimum":0,"maximum":100},"level":{"type":["integer","null"],"minimum":1,"maximum":7},"answers":{"type":"array","items":{"type":"object","required":["question","answer","assistance","phase"],"properties":{"question":{"type":"string","minLength":1},"answer":{"type":"string","minLength":1},"assistance":{"enum":["A","B","C","D","E"]},"phase":{"enum":["initial","retry","transfer"]},"feedback":{"type":"string"},"presentation":{"type":"boolean"}},"additionalProperties":false}},"skills":{"type":"object","properties":{"thinking":{"type":"object","properties":{"anchor":{"type":"integer","minimum":0,"maximum":4},"level":{"type":["integer","null"],"minimum":1,"maximum":7}},"additionalProperties":false,"required":["anchor","level"]},"logic":{"type":"object","properties":{"anchor":{"type":"integer","minimum":0,"maximum":4},"level":{"type":["integer","null"],"minimum":1,"maximum":7}},"additionalProperties":false,"required":["anchor","level"]},"point_first":{"type":"object","properties":{"anchor":{"type":"integer","minimum":0,"maximum":4},"level":{"type":["integer","null"],"minimum":1,"maximum":7}},"additionalProperties":false,"required":["anchor","level"]},"evidence":{"type":"object","properties":{"anchor":{"type":"integer","minimum":0,"maximum":4},"level":{"type":["integer","null"],"minimum":1,"maximum":7}},"additionalProperties":false,"required":["anchor","level"]},"question_response":{"type":"object","properties":{"anchor":{"type":"integer","minimum":0,"maximum":4},"level":{"type":["integer","null"],"minimum":1,"maximum":7}},"additionalProperties":false,"required":["anchor","level"]},"debate":{"type":"object","properties":{"anchor":{"type":"integer","minimum":0,"maximum":4},"level":{"type":["integer","null"],"minimum":1,"maximum":7}},"additionalProperties":false,"required":["anchor","level"]},"emotion":{"type":"object","properties":{"anchor":{"type":"integer","minimum":0,"maximum":4},"level":{"type":["integer","null"],"minimum":1,"maximum":7}},"additionalProperties":false,"required":["anchor","level"]},"vocabulary":{"type":"object","properties":{"anchor":{"type":"integer","minimum":0,"maximum":4},"level":{"type":["integer","null"],"minimum":1,"maximum":7}},"additionalProperties":false,"required":["anchor","level"]},"delivery":{"type":"object","properties":{"anchor":{"type":"integer","minimum":0,"maximum":4},"level":{"type":["integer","null"],"minimum":1,"maximum":7}},"additionalProperties":false,"required":["anchor","level"]},"summary":{"type":"object","properties":{"anchor":{"type":"integer","minimum":0,"maximum":4},"level":{"type":["integer","null"],"minimum":1,"maximum":7}},"additionalProperties":false,"required":["anchor","level"]}},"additionalProperties":false,"required":[]},"kpis":{"type":"object","properties":{"point_first":{"type":"object","required":["success","opportunities"],"properties":{"success":{"type":"integer","minimum":0,"maximum":10000},"opportunities":{"type":"integer","minimum":0,"maximum":10000}},"additionalProperties":false},"evidence":{"type":"object","required":["success","opportunities"],"properties":{"success":{"type":"integer","minimum":0,"maximum":10000},"opportunities":{"type":"integer","minimum":0,"maximum":10000}},"additionalProperties":false},"example":{"type":"object","required":["success","opportunities"],"properties":{"success":{"type":"integer","minimum":0,"maximum":10000},"opportunities":{"type":"integer","minimum":0,"maximum":10000}},"additionalProperties":false},"question_response":{"type":"object","required":["success","opportunities"],"properties":{"success":{"type":"integer","minimum":0,"maximum":10000},"opportunities":{"type":"integer","minimum":0,"maximum":10000}},"additionalProperties":false},"rebuttal":{"type":"object","required":["success","opportunities"],"properties":{"success":{"type":"integer","minimum":0,"maximum":10000},"opportunities":{"type":"integer","minimum":0,"maximum":10000}},"additionalProperties":false},"emotion_expression":{"type":"object","required":["success","opportunities"],"properties":{"success":{"type":"integer","minimum":0,"maximum":10000},"opportunities":{"type":"integer","minimum":0,"maximum":10000}},"additionalProperties":false},"new_expression":{"type":"object","required":["success","opportunities"],"properties":{"success":{"type":"integer","minimum":0,"maximum":10000},"opportunities":{"type":"integer","minimum":0,"maximum":10000}},"additionalProperties":false},"feedback_improvement":{"type":"object","required":["success","opportunities"],"properties":{"success":{"type":"integer","minimum":0,"maximum":10000},"opportunities":{"type":"integer","minimum":0,"maximum":10000}},"additionalProperties":false},"summary":{"type":"object","required":["success","opportunities"],"properties":{"success":{"type":"integer","minimum":0,"maximum":10000},"opportunities":{"type":"integer","minimum":0,"maximum":10000}},"additionalProperties":false}},"additionalProperties":false,"required":[]},"strengths":{"type":"array","items":{"type":"string"}},"weaknesses":{"type":"array","items":{"type":"string"}},"next_plan":{"type":"string"},"daily_anchors":{"type":"object","properties":{"thinking":{"type":"integer","minimum":0,"maximum":4},"logic":{"type":"integer","minimum":0,"maximum":4},"expression":{"type":"integer","minimum":0,"maximum":4},"application":{"type":"integer","minimum":0,"maximum":4}},"additionalProperties":false,"required":[]},"week":{"type":"integer","minimum":1,"maximum":12},"cycle":{"type":"integer","minimum":1,"maximum":999},"evaluation":{"enum":["diagnostic","daily","weekly","monthly","course"]},"week_complete":{"type":"boolean"},"audio_observed":{"type":"boolean"},"expressions":{"type":"array","items":{"type":"string"}},"review":{"type":"array","items":{"type":"string"}},"stages":{"type":"array","uniqueItems":true,"items":{"enum":["review","topic","background","opinion","evidence","challenge","presentation","feedback","retry"]}},"practice":{"type":"array","items":{"type":"object","properties":{"area":{"type":"string","minLength":1},"result":{"enum":["found","training","independent_transfer"]}},"additionalProperties":false,"required":["area","result"]}}},"additionalProperties":false,"allOf":[{"if":{"properties":{"learner":{"const":"seojun"}}},"then":{"properties":{"target_minutes":{"const":20}}}},{"if":{"properties":{"learner":{"const":"chaewon"}}},"then":{"properties":{"target_minutes":{"const":15}}}}]}$schema$::json else $schema${"$schema":"https://json-schema.org/draft/2020-12/schema","title":"Speech lesson v1 draft","type":"object","required":["schema_version","learner","lesson_id","date","status","topic","target_minutes","actual_minutes","daily_score","overall_score","coverage","level","answers","skills","kpis","strengths","weaknesses","next_plan"],"properties":{"schema_version":{"const":1},"learner":{"enum":["seojun","chaewon"]},"lesson_id":{"type":"string","minLength":6},"date":{"type":"string","format":"date"},"status":{"enum":["complete","partial"]},"topic":{"type":"string"},"target_minutes":{"enum":[15,20]},"actual_minutes":{"type":["number","null"],"minimum":0},"daily_score":{"type":["number","null"],"minimum":0,"maximum":100},"overall_score":{"type":["number","null"],"minimum":0,"maximum":100},"coverage":{"type":["number","null"],"minimum":0,"maximum":100},"level":{"type":["integer","null"],"minimum":1,"maximum":7},"answers":{"type":"array","items":{"type":"object","required":["question","answer","assistance","phase"],"properties":{"question":{"type":"string"},"answer":{"type":"string"},"assistance":{"enum":["A","B","C","D","E"]},"phase":{"enum":["initial","retry","transfer"]},"feedback":{"type":"string"}},"additionalProperties":false}},"skills":{"type":"object","additionalProperties":{"type":"object","properties":{"score":{"type":["number","null"],"minimum":0,"maximum":100},"level":{"type":["integer","null"],"minimum":1,"maximum":7}},"additionalProperties":false}},"kpis":{"type":"object","additionalProperties":{"type":"object","required":["success","opportunities"],"properties":{"success":{"type":"integer","minimum":0},"opportunities":{"type":"integer","minimum":0}},"additionalProperties":false}},"strengths":{"type":"array","items":{"type":"string"}},"weaknesses":{"type":"array","items":{"type":"string"}},"next_plan":{"type":"string"}},"additionalProperties":false}$schema$::json end,d) then raise exception 'schema invalid'; end if;
 if (d->>'date')::date>(now() at time zone 'Asia/Seoul')::date or trim(d->>'topic')='' or (d->>'target_minutes')::int<>(case when d->>'learner'='seojun' then 20 else 15 end) then raise exception 'date/topic/goal invalid'; end if;
 if exists(select from jsonb_each(d->'kpis') where (value->>'success')::numeric>(value->>'opportunities')::numeric) then raise exception 'KPI success > opportunities'; end if;
 if v=1 then return d; end if;
 if d->>'audio_observed'='false' and d->'skills'?'delivery' then raise exception 'delivery requires audio'; end if;
 select avg(case value->>'assistance' when 'A' then 100 when 'B' then 80 when 'C' then 50 when 'D' then 20 else 0 end) into w from jsonb_array_elements(d->'answers') where value->>'phase'='initial';
 if w is null and (d->'skills'<>'{}' or d->'daily_anchors'<>'{}' or d->>'level' is not null) then raise exception 'missing initial evidence'; end if;
 select sum(weight),sum(anchor*weight/4) into cov,points from (select (value->>'anchor')::numeric anchor,case when key in ('thinking','logic') then 15 when key in ('summary','delivery') then 5 else 10 end weight from jsonb_each(d->'skills')) x;
 select sum(weight),sum(anchor*weight/4) into dc,ds from (select value::numeric anchor,case key when 'thinking' then 20 when 'logic' then 25 else 15 end weight from jsonb_each_text(d->'daily_anchors')) x;
 if w is not null then dc:=coalesce(dc,0)+25;ds:=coalesce(ds,0)+w/4;end if;
 return d||jsonb_build_object('coverage',cov,'overall_score',round(points*100/cov,1),'daily_score',round(ds*100/dc,1));
end $$;
create function speech_private.eligible(d jsonb,tm jsonb) returns boolean language sql immutable set search_path='' as $$
 select coalesce(d->>'schema_version'='2' and d->>'status'='complete' and tm->>'end_reason'='target_reached' and tm->>'target_reached'='true'
 and d->'stages' @> '["review","topic","background","opinion","evidence","challenge","presentation","feedback","retry"]'
 and d->>'daily_score' is not null and length(trim(d->>'next_plan'))>0
 and (select count(*) from jsonb_array_elements(d->'answers') where value->>'phase'='initial')>=3
 and exists(select from jsonb_array_elements(d->'answers') where value->>'phase'='retry' and trim(value->>'answer')<>'')
 and exists(select from jsonb_array_elements(d->'answers') where value->>'presentation'='true' and value->>'phase' in ('initial','transfer') and value->>'assistance'='A')
 and exists(select from jsonb_array_elements(d->'answers') where trim(value->>'feedback')<>''),false)
$$;

create function speech_private.dispatch(u uuid,t boolean,op text,b jsonb) returns jsonb language plpgsql set search_path='' as $$
declare k text:=b->>'learner'; l text:=b->>'lesson_id'; a text:=b->>'action'; d jsonb:=b->'payload'; tm jsonb; rec public.family_speech_lessons; box speech_private.inbox; outp jsonb; keyid bigint; why text; mins numeric; dt text:=b->>'date'; changed int:=0; ok boolean; prev jsonb; 
begin
 if u is null or k is null or k not in ('seojun','chaewon') then raise exception 'auth/learner';end if;
 if op in ('timer','receive','manual','edit','history') and (l is null or length(l) not between 6 and 120) then raise exception 'lesson_id';end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text||t::text,0));
 if op='timer' then
  if a is null or a not in ('start','check','pause','resume','end') or l!~'^[A-Za-z0-9_-]+$' then raise exception 'action or id';end if;
  if a='start' and exists(select from public.family_speech_lessons where not t and user_id=u and lesson_id=l) and not exists(select from speech_private.clock where uid=u and test=t and lid=l) then raise exception 'lesson already saved'; end if;
  return speech_private.tick(u,t,k,l,a,b->>'reason');
 elsif op='context' then
  tm:=speech_private.tick(u,t,k,null,'open',null);
  select jsonb_agg(x) into prev from (
   select payload||jsonb_build_object('revision',revision,'timing',timing) x from public.family_speech_lessons where not t and user_id=u and learner=k and not cancelled order by lesson_date desc,created_at desc limit 7) s;
  if t then select jsonb_agg(x) into prev from (select final_test x from speech_private.inbox where uid=u and kid=k and test and final_test is not null order by id desc limit 7) s;end if;
  return jsonb_build_object('learner',k,'target_minutes',case when k='seojun' then 20 else 15 end,'today',(now() at time zone 'Asia/Seoul')::date,'timer',tm,'recent',coalesce(prev,'[]'),'sandbox',t);
 elsif op='history' then
  return coalesce((select jsonb_agg(jsonb_build_object('at',edited,'record',snapshot-'user_id') order by edited desc) from speech_private.audit where not t and uid=u and kid=k and lid=l),'[]');
 elsif op='edit' and not t then
  select * into strict rec from public.family_speech_lessons where user_id=u and learner=k and lesson_id=l for update;
  if rec.revision is distinct from (b->>'revision')::int then raise exception 'revision conflict';end if;
  if d->>'learner' is distinct from k or d->>'lesson_id' is distinct from l or d->'schema_version' is distinct from rec.payload->'schema_version' then raise exception 'identity';end if;
  d:=speech_private.grade(d)||jsonb_build_object('actual_minutes',rec.payload->'actual_minutes');
  insert into speech_private.audit values(u,k,l,to_jsonb(rec),now());
  update public.family_speech_lessons set payload=d,lesson_date=(d->>'date')::date,revision=revision+1,cancelled=coalesce((b->>'cancelled')::boolean,false),display_minutes=(b->>'display_minutes')::numeric,eligible=speech_private.eligible(d,rec.timing) where user_id=u and learner=k and lesson_id=l;
  return jsonb_build_object('revision',rec.revision+1);
 elsif op in ('receive','manual') then
  if d is null or length(d::text)>200000 or d->>'learner' is distinct from k or d->>'lesson_id' is distinct from l or (op='receive' and (l like 'test-%')<>t) then raise exception 'scope, size or environment';end if;
  if not t and l like 'test-%' then raise exception 'sandbox id';end if;
  if exists(select from speech_private.clock where uid=u and test=t and lid=l and kid<>k) then raise exception 'learner mismatch';end if;
  if exists(select from speech_private.inbox where uid=u and test=t and kid=k and lid=l and result='applied') or exists(select from public.family_speech_lessons where not t and user_id=u and learner=k and lesson_id=l) then
   return speech_private.dispatch(u,t,'status',jsonb_build_object('learner',k,'lesson_id',l))||'{"duplicate":true}'::jsonb;
  end if;
  insert into speech_private.inbox(uid,test,kid,lid,raw,origin) values(u,t,k,l,d,op) returning id into keyid;
 elsif op not in ('status','sync') then raise exception 'unknown operation';end if;
 if op<>'status' then
  for box in select * from speech_private.inbox i where i.uid=u and i.test=t and i.kid=k and (l is null or i.lid=l) and (dt is null or i.raw->>'date'=dt) and (keyid is null or i.id=keyid) and i.result in ('pending','failed')
  and not exists(select from speech_private.inbox j where j.uid=u and j.test=t and j.kid=k and j.lid=i.lid and j.id>i.id)
  order by i.attempts,i.id limit 50 for update loop
   begin
    d:=speech_private.grade(box.raw);tm:=null;why:=null;mins:=null;
    if box.origin='receive' then
     if d->>'schema_version'<>'2' then raise exception 'MCP requires v2';end if;
     tm:=speech_private.tick(u,t,k,box.lid,'read',null);
     if tm is not null then
      if tm->>'timer_status'<>'ended' then raise exception 'timer still open';end if;
      if ((tm->>'started_at')::timestamptz at time zone 'Asia/Seoul')::date<>(d->>'date')::date then raise exception 'timer date';end if;
      mins:=round((tm->>'active_seconds')::numeric/60,2);
     end if;
    end if;
    if d->>'actual_minutes' is not null and (d->>'actual_minutes')::numeric is distinct from mins then why:='reported time ignored';end if;
    d:=d||jsonb_build_object('actual_minutes',mins);
    if box.origin='receive' and tm->>'end_reason' in ('learner_stop','connection_lost') then d:=d||'{"status":"partial"}'::jsonb;end if;
    ok:=speech_private.eligible(d,tm);
    if not t then
     insert into public.family_speech_lessons(user_id,learner,lesson_id,lesson_date,payload,timing,source,eligible,display_minutes)
     values(u,k,box.lid,(d->>'date')::date,d,tm,box.origin,ok,case when box.origin='manual' then (box.raw->>'actual_minutes')::numeric end)
     on conflict do nothing;
     if not found then raise exception 'protected existing record';end if;
    end if;
    update speech_private.inbox set result='applied',err=why,attempts=attempts+1,processed=now(),final_test=case when t then d||jsonb_build_object('timing',tm,'eligible',ok) end where id=box.id;
    changed:=changed+1;
   exception when others then
    update speech_private.inbox set result='failed',err=left(sqlerrm,160),attempts=attempts+1,processed=now() where id=box.id;
   end;
  end loop;
 end if;
 select jsonb_agg(to_jsonb(s)) into outp from (
 select distinct on (i.lid) i.lid lesson_id,i.raw->>'date' lesson_date,i.result,i.err note,i.attempts,i.received,f.revision,f.cancelled,
 case when t then i.final_test is not null else f.lesson_id is not null and not f.cancelled end applied
 from speech_private.inbox i left join public.family_speech_lessons f on not t and f.user_id=u and f.learner=k and f.lesson_id=i.lid
 where i.uid=u and i.test=t and i.kid=k and (l is null or i.lid=l) and (dt is null or i.raw->>'date'=dt or f.lesson_date::text=dt)
 order by i.lid,i.id desc limit 1000) s;
 return jsonb_build_object('sandbox',t,'learner',k,'changed',changed,'received',outp is not null,'records',coalesce(outp,'[]'));
end $$;

create function public.family_speech(op text,b jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if op not in ('manual','edit','history','sync','status','context') or op is null then raise exception 'invalid operation'; end if;
 return speech_private.dispatch(auth.uid(),false,op,b);
end $$;
revoke all on function public.family_speech(text,jsonb) from public,anon;
grant execute on function public.family_speech(text,jsonb) to authenticated;
