alter table public.child_english_records add column created_at timestamptz not null default clock_timestamp();
create function public.english_preserve_created() returns trigger language plpgsql security invoker set search_path='' as $$ begin new.created_at:=old.created_at;return new;end $$;
create trigger english_preserve_created before update on public.child_english_records for each row execute function public.english_preserve_created();
revoke all on function public.english_preserve_created() from public, anon, authenticated;
