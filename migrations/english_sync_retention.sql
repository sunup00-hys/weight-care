create or replace function public.english_v2_guard() returns trigger language plpgsql security invoker set search_path='' as $$
declare d jsonb; s jsonb; n int; late boolean; total numeric:=0; weights jsonb:='{"understanding":0.30,"independence":0.30,"usage":0.25,"transfer":0.15}';k text;
begin
 perform pg_advisory_xact_lock(hashtextextended(coalesce(new.user_id,old.user_id)::text,0));
 if tg_op='DELETE' then
  insert into public.child_english_tombstones(user_id,child,kind,id) values(old.user_id,old.child,old.kind,old.id) on conflict do nothing;
  perform set_config('english.sync_write','allowed',true);
  if old.kind='lesson' then update public.child_english_inbox set status='deleted',payload=null,error=null where user_id=old.user_id and child=old.child and lesson_id=old.id;end if;return old;
 end if;
 if tg_op='INSERT' and exists(select 1 from public.child_english_tombstones where user_id=new.user_id and child=new.child and kind=new.kind and id=new.id) then raise exception '학부모가 삭제한 기록입니다. 같은 ID로 다시 생성할 수 없습니다.';end if;
 d:=new.data;
 if new.kind='item' and d->>'status'='mastered' then
  select count(*),coalesce(bool_or(day>=(d->>'first_date')::date+7),false) into n,late from
  (select coalesce(a->>'attempt_id',a->>'date') as attempt,min((a->>'date')::date) as day from jsonb_array_elements(d->'attempts') a where (a->>'correct')::boolean and not(a->>'hint')::boolean and (a->>'novel')::boolean and not(a->>'repeated')::boolean group by 1) q;
  if n<3 or not late then raise exception '습득 완료: 독립 성공 3회와 최초 학습 7일 이후 성공이 필요합니다.';end if;
 end if;
 if new.kind='lesson' and d ? 'achievement_scores' then
  select count(*) into n from jsonb_object_keys(d->'achievement_scores');
  if n=4 then
   for k in select jsonb_object_keys(weights) loop total:=total+(d->'achievement_scores'->k->>'score')::numeric*(weights->>k)::numeric;end loop;
   if d->>'achievement' is not null and (d->>'achievement')::numeric<>round(total,1) then raise exception '일일 수업 성취도 가중평균 오류';end if;
  elsif d->>'achievement' is not null then raise exception '일일 필수 영역 미평가: 성취도는 null이어야 합니다.';end if;
 end if;
 return new;
end $$;
create or replace function public.sync_child_english(p_child text default null,p_date date default null,p_retry boolean default false) returns jsonb language plpgsql security invoker set search_path='' as $$
declare inbox record;r jsonb;checked int:=0;saved int:=0;duplicates int:=0;failed int:=0;remaining int;errors jsonb:='[]';
begin
 if auth.uid() is null then raise exception '로그인이 필요합니다.';end if;
 if p_child is not null and p_child not in ('seojun','chaewon') then raise exception '학습자 오류';end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 for inbox in select id from public.child_english_inbox where user_id=auth.uid() and (p_child is null or child=p_child) and (p_date is null or lesson_date=p_date) and (status='received' or p_retry and status in ('failed','conflict','resend_required')) and attempts<5 order by received_at limit 100 loop
  checked:=checked+1;r:=public.process_child_english(inbox.id,p_retry);
  if r->>'status'='applied' then
   if (r->>'new_lesson')::boolean then saved:=saved+1;end if;
  elsif r->>'status'<>'deleted' then failed:=failed+1;errors:=errors||jsonb_build_array(r);end if;
 end loop;
 select count(*) into duplicates from public.child_english_records where user_id=auth.uid() and kind='lesson' and (p_child is null or child=p_child) and (p_date is null or date=p_date);duplicates:=greatest(0,duplicates-saved);
 select count(*) into checked from(select child,lesson_id from public.child_english_inbox where user_id=auth.uid() and (p_child is null or child=p_child) and (p_date is null or lesson_date=p_date) union select child,id from public.child_english_records where user_id=auth.uid() and kind='lesson' and (p_child is null or child=p_child) and (p_date is null or date=p_date)) q;
 select count(*) into remaining from public.child_english_inbox where user_id=auth.uid() and (p_child is null or child=p_child) and status in ('received','validating','failed','conflict','resend_required');
 perform set_config('english.sync_write','allowed',true);
 update public.child_english_inbox set payload=null where user_id=auth.uid() and status='applied' and processed_at<now()-interval '30 days' and payload is not null;
 update public.child_english_inbox set payload=null,status='resend_required',error='수신 원본 보관 90일 경과: 프로젝트에서 재전송 필요' where user_id=auth.uid() and status in ('failed','conflict') and received_at<now()-interval '90 days' and payload is not null;
 delete from public.child_english_sync_log where user_id=auth.uid() and synced_at<now()-interval '90 days';
 insert into public.child_english_sync_log(user_id,child,checked,saved,duplicates,failed,remaining,errors) values(auth.uid(),p_child,checked,saved,duplicates,failed,remaining,errors);
 return jsonb_build_object('checked',checked,'saved',saved,'duplicates',duplicates,'failed',failed,'remaining',remaining,'errors',errors,'synced_at',now());
end $$;
