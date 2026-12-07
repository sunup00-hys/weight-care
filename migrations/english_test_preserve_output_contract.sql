-- Keep the strict contract when test markers are removed inside the sandbox.
do $patch$
declare ddl text;needle text;
begin
 ddl:=pg_get_functiondef('public.english_test_receive(uuid,jsonb)'::regprocedure);
 needle:='return english_sandbox.receive_child_english(b)';
 if position(needle in ddl)=0 then raise exception 'Unexpected test receiver definition';end if;
 execute replace(ddl,needle,E'if p_bundle ? ''output_contract'' then b:=b||jsonb_build_object(''output_contract'',p_bundle->''output_contract'');end if;\n return english_sandbox.receive_child_english(b)');
end $patch$;
