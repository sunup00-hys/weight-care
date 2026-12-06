-- pg_get_triggerdef can omit function schemas. Bind every test trigger explicitly.
do $repair$ declare tr record;ddl text;begin
for tr in select t.tgname,pg_get_triggerdef(t.oid) definition,p.proname function_name from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace join pg_proc p on p.oid=t.tgfoid where n.nspname='english_sandbox' and c.relname='child_english_records' and not t.tgisinternal loop
 ddl:=regexp_replace(tr.definition,'EXECUTE FUNCTION [^(]+','EXECUTE FUNCTION english_sandbox.'||quote_ident(tr.function_name));
 execute format('drop trigger %I on english_sandbox.child_english_records',tr.tgname);
 execute ddl;
end loop;end $repair$;
