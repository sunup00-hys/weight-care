create table speech_private.grants(
 uid uuid references auth.users on delete cascade, test boolean not null, client text not null, challenge text not null,
 code_hash text primary key, issued timestamptz default now(), bearer text unique, expires timestamptz, renewal text unique, renewable_until timestamptz);
alter table speech_private.grants enable row level security;
create function public.speech_consent(challenge text,client text,sandbox boolean) returns text language plpgsql security definer set search_path='' as $$
declare c text:=encode(extensions.gen_random_bytes(32),'hex');
begin
 if auth.uid() is null then raise exception 'login'; end if;
 if client='revoke' then delete from speech_private.grants where uid=auth.uid(); return 'revoked';end if;
 if client not in ('speech-chatgpt','https://chatgpt.com/oauth/client.json') or challenge!~'^[A-Za-z0-9_-]{43}$' then raise exception 'invalid authorization'; end if;
 delete from speech_private.grants where uid=auth.uid() and coalesce(renewable_until,issued+interval '2 min')<now();
 insert into speech_private.grants(uid,test,client,challenge,code_hash) values(auth.uid(),sandbox,client,challenge,encode(sha256(c::bytea),'hex'));
 return c;
end $$;
revoke all on function public.speech_consent(text,text,boolean) from public,anon;
grant execute on function public.speech_consent(text,text,boolean) to authenticated;
create function public.speech_gateway(op text,h text,b jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare g speech_private.grants; a text; r text;
begin
 if op in ('exchange','renew') then
  a:=encode(extensions.gen_random_bytes(32),'hex');r:=encode(extensions.gen_random_bytes(32),'hex');
  update speech_private.grants set bearer=encode(sha256(a::bytea),'hex'),expires=now()+interval '1 hour',renewal=encode(sha256(r::bytea),'hex'),renewable_until=now()+interval '30 days'
   where client=b->>'client_id' and ((op='exchange' and code_hash=h and challenge=b->>'challenge' and issued>now()-interval '2 min' and bearer is null)
    or (op='renew' and renewal=h and renewable_until>now())) returning * into g;
  if not found then return null;end if;
  return jsonb_build_object('access_token',a,'refresh_token',r,'expires_in',3600,'token_type','Bearer','scope','speech');
 end if;
 select * into g from speech_private.grants where bearer=h and expires>now();
 if not found then return null;end if;
 if op='verify' then return jsonb_build_object('sandbox',g.test);end if;
 if op not in ('context','timer','receive','status','sync') then raise exception 'operation';end if;
 if (b->'sandbox') is distinct from to_jsonb(g.test) or (op='timer' and ((b->>'lesson_id' like 'test-%')<>g.test)) then raise exception 'environment mismatch';end if;
 return speech_private.dispatch(g.uid,g.test,op,b)||jsonb_build_object('sandbox',g.test);
end $$;
revoke all on function public.speech_gateway(text,text,jsonb) from public,anon,authenticated;
grant execute on function public.speech_gateway(text,text,jsonb) to service_role;
