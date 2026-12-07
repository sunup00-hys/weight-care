import pathlib,subprocess,sys
root=pathlib.Path(__file__).resolve().parents[1]
subprocess.run([sys.executable,str(root/'scripts/build-english-schema.py'),'--record-schema'],check=True)
schema=(root/'scripts/english-family-record-schema.tmp.json').read_text()
for name in ['english-family-record-schema.tmp.json','english-record-schema.tmp.json']:(root/'scripts'/name).unlink(missing_ok=True)
sql="""-- Add youngsun to existing English storage only; children v1/v2 remain valid.
-- No operational learning rows are inserted. Owner RLS and grants are unchanged.
do $extend$
declare ns text; t text; f text; ddl text;
begin
 foreach ns in array array['public','english_sandbox'] loop
  foreach t in array array['child_english_records','child_english_inbox'] loop
   execute format('alter table %I.%I drop constraint %I',ns,t,t||'_child_check');
   execute format('alter table %I.%I add constraint %I check(child in (''seojun'',''chaewon'',''youngsun''))',ns,t,t||'_child_check');
  end loop;
  execute format('alter table %I.child_english_inbox drop constraint child_english_inbox_schema_version_check',ns);
  execute format('alter table %I.child_english_inbox add constraint child_english_inbox_schema_version_check check(schema_version in (1,2,3))',ns);
  foreach f in array array['receive_child_english(jsonb)','sync_child_english(text,date,boolean)'] loop
   ddl:=pg_get_functiondef((ns||'.'||f)::regprocedure);
   ddl:=replace(ddl,'''seojun'',''chaewon''','''seojun'',''chaewon'',''youngsun''');
   if f='receive_child_english(jsonb)' then
    ddl:=replace(ddl,'''1'',''2''','''1'',''2'',''3''');
    ddl:=replace(ddl,'for r in select value from jsonb_array_elements(p_bundle->''records'') loop',
    E'if (l->>''child''=''youngsun'') is distinct from (p_bundle->>''schema_version''=''3'') then raise exception ''성인은 규격 3, 아이들은 규격 1/2를 사용하세요.'';end if;\n for r in select value from jsonb_array_elements(p_bundle->''records'') loop');
   end if;
   execute ddl;
  end loop;
 end loop;
 ddl:=pg_get_functiondef('public.english_test_read(uuid,text)'::regprocedure);
 execute replace(ddl,'''seojun'',''chaewon''','''seojun'',''chaewon'',''youngsun''');
end $extend$;
"""
for ns in ['public','english_sandbox']:
 sql+=f"create or replace function {ns}.english_record_shape(r jsonb) returns boolean language sql immutable set search_path='' as $fn$ select extensions.jsonb_matches_schema($schema${schema}$schema$::json,r); $fn$;\n"
 sql+=f"""
create function {ns}.english_adult_guard() returns trigger language plpgsql security invoker set search_path='' as $guard$
declare c jsonb;
begin
 if new.child<>'youngsun' then return new;end if;
 if new.kind='lesson' then
  c:=new.data->'confidence';
  if c->>'self_reported'<>'true' and exists(select 1 from jsonb_each(c) e where e.key<>'self_reported' and e.value<>'null'::jsonb) then raise exception '자신감·부담감은 본인 자기평가만 저장합니다.';end if;
 end if;
 return new;
end $guard$;
revoke all on function {ns}.english_adult_guard() from public,anon,authenticated;
create trigger english_adult_evidence before insert or update on {ns}.child_english_records for each row execute function {ns}.english_adult_guard();
"""
(root/'migrations/english_family_adult_v3.sql').write_text(sql)
