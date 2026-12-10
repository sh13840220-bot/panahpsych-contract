-- Apply only with the guarded Edge Function and an approved deploy plan.
begin;
create table public.contract_invitations (
  id uuid primary key default gen_random_uuid(),
  source_ref text not null unique,
  email text not null,
  full_name text not null,
  token_digest text not null unique check (token_digest ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null default (now() + interval '48 hours'),
  invite_accepted_at timestamptz,
  otp_digest text,
  otp_expires_at timestamptz,
  otp_requested_at timestamptz,
  otp_requests integer not null default 0,
  otp_attempts integer not null default 0,
  session_digest text,
  session_expires_at timestamptz,
  used_at timestamptz,
  contract_id uuid references public.contracts(id),
  constraint contract_invitation_use_pair check ((used_at is null) = (contract_id is null))
);
alter table public.contract_invitations enable row level security;
revoke all on table public.contract_invitations from public, anon, authenticated;
grant select, insert, update on table public.contract_invitations to service_role;
alter table public.contracts add column if not exists document_version text,
  add column if not exists signature_context jsonb;
create unique index contract_invitations_session_digest_key on public.contract_invitations(session_digest)
  where session_digest is not null;

create function public.request_contract_code(p_token text, p_digest text)
returns text language plpgsql security invoker set search_path = '' as $$
declare dest text;
begin
  update public.contract_invitations
     set otp_digest = p_digest, otp_expires_at = now() + interval '10 minutes',
         otp_requested_at = now(), otp_requests = otp_requests + 1,
         session_digest = null, session_expires_at = null
   where token_digest = p_token and used_at is null and expires_at > now()
     and otp_requests < 5 and otp_attempts < 10
     and (otp_requested_at is null or otp_requested_at <= now() - interval '60 seconds')
   returning email into dest;
  return dest;
end; $$;

create function public.verify_contract_code(p_token text, p_digest text, p_session text)
returns table (invite_name text, invite_email text)
language plpgsql security invoker set search_path = '' as $$
declare inv public.contract_invitations%rowtype;
begin
  update public.contract_invitations
     set otp_attempts = otp_attempts + 1
   where token_digest = p_token and used_at is null and expires_at > now()
     and otp_expires_at > now() and otp_attempts < 10
   returning * into inv;
  if not found or inv.otp_digest is distinct from p_digest then return; end if;
  update public.contract_invitations set otp_digest = null, otp_expires_at = null,
    session_digest = p_session, session_expires_at = least(expires_at, now() + interval '30 minutes')
    where id = inv.id;
  return query select inv.full_name, inv.email;
end; $$;

create function public.record_invited_contract(p_session text, p_fields jsonb, p_version text)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare inv public.contract_invitations%rowtype;
declare recorded uuid;
begin
  select * into inv from public.contract_invitations
   where session_digest = p_session and session_expires_at > now()
     and expires_at > now() and used_at is null for update;
  if not found then return null; end if;
  insert into public.contracts(full_name,email,national_id,phone,father_name,medical_id,sheba,
     address,signature_data,is_approved,document_version,signature_context)
   values (inv.full_name,inv.email,p_fields->>'national_id',p_fields->>'phone',p_fields->>'father_name',
     p_fields->>'medical_id',p_fields->>'sheba',p_fields->>'address',p_fields->>'signature_data',false,p_version,
     jsonb_build_object('gender',p_fields->>'gender','sign_date',p_fields->>'sign_date','consent',true))
   returning id into recorded;
  update public.contract_invitations set used_at = now(), contract_id = recorded,
    session_digest = null, session_expires_at = null, otp_digest = null where id = inv.id;
  return recorded;
end; $$;

revoke all on function public.request_contract_code(text,text), public.verify_contract_code(text,text,text),
  public.record_invited_contract(text,jsonb,text) from public, anon, authenticated;
grant execute on function public.request_contract_code(text,text), public.verify_contract_code(text,text,text),
  public.record_invited_contract(text,jsonb,text) to service_role;
commit;
