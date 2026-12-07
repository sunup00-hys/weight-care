import json,pathlib
root=pathlib.Path(__file__).resolve().parents[1]
variants=[]
for f in ['english-gpt-output.schema.json','adult-english-gpt-output.schema.json']:
 variants+=json.loads((root/f).read_text())['properties']['records']['items']['oneOf']
record=json.dumps({'oneOf':variants},ensure_ascii=False,separators=(',',':'))
sql='-- New GPT contract is opt-in; historical imports keep their existing record schema.\n'
for ns in ['public','english_sandbox']:
 sql+=f"create function {ns}.english_gpt_record_shape(r jsonb) returns boolean language sql immutable security invoker set search_path='' as $fn$ select extensions.jsonb_matches_schema($schema${record}$schema$::json,r); $fn$;\n"
 sql+=f"revoke all on function {ns}.english_gpt_record_shape(jsonb) from public,anon;grant execute on function {ns}.english_gpt_record_shape(jsonb) to authenticated;\n"
sql+='''do $patch$
declare ns text;ddl text;needle text;replacement text;
begin
 foreach ns in array array['public','english_sandbox'] loop
  ddl:=pg_get_functiondef((ns||'.receive_child_english(jsonb)')::regprocedure);
  needle:='digest:=encode(sha256(convert_to(p_bundle::text,''UTF8'')),''hex'');';
  replacement:=format($new$
 if p_bundle ? 'output_contract' then
  if p_bundle->>'output_contract' is distinct from 'family-gpt-v1' or (l->>'child'<>'youngsun' and p_bundle->>'schema_version'<>'2') then raise exception '신규 GPT 출력 계약/버전 오류';end if;
  for r in select value from jsonb_array_elements(p_bundle->'records') loop
   if not %I.english_gpt_record_shape(r) then raise exception '신규 GPT 출력 필수 항목 또는 규격 오류';end if;
  end loop;
 end if;
 digest:=encode(sha256(convert_to(p_bundle::text,'UTF8')),'hex');
$new$,ns);
  if position(needle in ddl)=0 then raise exception 'Unexpected receive function definition';end if;
  execute replace(ddl,needle,replacement);
  ddl:=pg_get_functiondef((ns||'.english_adult_guard()')::regprocedure);
  needle:='c:=new.data->''confidence'';';
  replacement:=E'c:=new.data->''confidence'';\\n  if (c->>''self_reported''=''true'') is distinct from exists(select 1 from jsonb_each(c) e where e.key<>''self_reported'' and e.value<>''null''::jsonb) then raise exception ''자기평가 응답 수치와 self_reported가 일치해야 합니다.'';end if;';
  if position(needle in ddl)=0 then raise exception 'Unexpected confidence guard definition';end if;
  execute replace(ddl,needle,replacement);
 end loop;
end $patch$;
'''
(root/'migrations/english_gpt_output_contract.sql').write_text(sql)
