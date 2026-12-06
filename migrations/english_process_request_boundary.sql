-- Preserve owner RLS and SECURITY INVOKER. SELECT FOR UPDATE also checks the
-- UPDATE policy, so enable the transaction-local write guard before locking.
-- Receiving and processing normally happen in separate HTTP transactions.
do $fix$
declare ns text; definition text; target text;
begin
 foreach ns in array array['public','english_sandbox'] loop
  target:=format('%I.process_child_english(uuid,boolean)',ns);
  select pg_get_functiondef(target::regprocedure) into definition;
  if position('-- request-boundary write guard' in definition)=0 then
   definition:=replace(definition,
    'perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));',
    E'-- request-boundary write guard\n perform set_config(''english.sync_write'',''allowed'',true);\n perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));');
   if position('-- request-boundary write guard' in definition)=0 then raise exception 'Unexpected process function definition: %',ns;end if;
   execute definition;
  end if;
 end loop;
end $fix$;
