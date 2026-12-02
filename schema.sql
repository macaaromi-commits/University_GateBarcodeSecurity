begin;
create table if not exists public.users (id bigint generated always as identity primary key, barcode varchar(32) unique not null check (length(trim(barcode))>0), name varchar(120) not null check(length(trim(name))>0), course varchar(120) not null check(length(trim(course))>0), status text not null default 'Active' check(status in ('Active','Inactive','Suspended')));
create table if not exists public.user_contact (user_id bigint primary key references public.users on delete cascade, contact_number varchar(20) not null check(length(trim(contact_number))>0));
create table if not exists public.gate_checkpoint (id integer primary key, campus text not null, name text not null, status text not null check(status in ('Open','Closed')));
create table if not exists public.entry_log (id bigint generated always as identity primary key, user_id bigint references public.users on delete set null, gate_id integer not null references public.gate_checkpoint, barcode varchar(32) not null, name text, scan_time timestamptz not null default now(), status text not null check(status in ('Granted','Denied','Mismatch')), remarks text);
create index if not exists entry_log_time_idx on public.entry_log(scan_time desc);
insert into public.gate_checkpoint values (1,'Main Campus','Main Gate','Open'),(2,'Main Campus','Back Gate','Open'),(3,'North Campus','North Gate','Closed') on conflict do nothing;
-- DEMO ONLY: anyone with the public API key can read these records.
do $$ declare t text; begin foreach t in array array['users','user_contact','gate_checkpoint','entry_log'] loop execute format('alter table public.%I enable row level security',t); execute format('revoke all on public.%I from anon, authenticated',t); execute format('grant select on public.%I to anon, authenticated',t); execute format('drop policy if exists staff_read on public.%I',t); execute format('drop policy if exists demo_read on public.%I',t); execute format('create policy demo_read on public.%I for select to anon, authenticated using (true)',t); end loop; end $$;
create or replace function public.save_user(p_id bigint,p_barcode text,p_name text,p_course text,p_contact text,p_status text) returns bigint language plpgsql security definer set search_path='' as $$ declare v_id bigint; begin

if p_id is null then insert into public.users(barcode,name,course,status) values(trim(p_barcode),trim(p_name),trim(p_course),p_status) returning id into v_id; else update public.users set barcode=trim(p_barcode),name=trim(p_name),course=trim(p_course),status=p_status where id=p_id returning id into v_id; if v_id is null then raise exception 'User not found'; end if; end if;
insert into public.user_contact values(v_id,trim(p_contact)) on conflict(user_id) do update set contact_number=excluded.contact_number; return v_id; end $$;
create or replace function public.delete_user(p_id bigint) returns void language plpgsql security definer set search_path='' as $$ begin  delete from public.users where id=p_id; end $$;
create or replace function public.scan_barcode(p_barcode text,p_gate_id integer) returns jsonb language plpgsql security definer set search_path='' as $$ declare u public.users%rowtype; g public.gate_checkpoint%rowtype; s text; r text; begin

if p_barcode is null or length(trim(p_barcode)) not between 1 and 32 then raise exception 'Invalid barcode'; end if;
select * into g from public.gate_checkpoint where id=p_gate_id for share; if not found then raise exception 'Invalid gate'; end if;
select * into u from public.users where barcode=trim(p_barcode) for share;
if g.status='Closed' then s='Denied'; r='Gate is closed'; elsif u.id is null then s='Mismatch'; r='Barcode not registered'; elsif u.status<>'Active' then s='Denied'; r='Account is '||u.status; else s='Granted'; r='Active account'; end if;
insert into public.entry_log(user_id,gate_id,barcode,name,status,remarks) values(u.id,g.id,trim(p_barcode),u.name,s,r);
return jsonb_build_object('name',u.name,'course',u.course,'barcode',trim(p_barcode),'gate',g.name,'status',s,'remarks',r); end $$;
revoke all on function public.save_user(bigint,text,text,text,text,text),public.delete_user(bigint),public.scan_barcode(text,integer) from public, anon;
grant execute on function public.save_user(bigint,text,text,text,text,text),public.delete_user(bigint),public.scan_barcode(text,integer) to authenticated;
grant execute on function public.save_user(bigint,text,text,text,text,text), public.scan_barcode(text,integer) to anon;
notify pgrst, 'reload schema';
commit;

-- Prototype only: anonymous callers can permanently delete users.
-- Existing gate logs remain with user_id set to NULL.
create or replace function public.delete_user(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.users where id = p_id;
  if not found then raise exception 'User not found'; end if;
end;
$$;
revoke all on function public.delete_user(bigint) from public;
grant execute on function public.delete_user(bigint) to anon, authenticated;
