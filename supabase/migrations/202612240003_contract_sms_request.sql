create table contract_private.kyc_sms_requests(
 invitation uuid primary key references contract_private.invites(token) on delete cascade,
 requested_at timestamptz not null default now()
);
revoke all on contract_private.kyc_sms_requests from public, anon, authenticated;
CREATE OR REPLACE FUNCTION contract_private.gateway_state(candidate_id uuid, invitation_id uuid)
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select case when exists(select from contract_private.applications a where a.id=candidate_id and a.form->>'مسیر'='abroad') then null when not exists(select from contract_private.applications a where a.id=candidate_id and a.form->>'مسیر' in ('ir','md'))
 and not exists(select from contract_private.site_checks where candidate=candidate_id)
 and not exists(select from contract_private.guest_checks where candidate=candidate_id) then null
 when k.confirmed_at is not null then 'verified'
 when exists(select from contract_private.kyc_sms_requests req where req.invitation=invitation_id and (k.sent_at is null or req.requested_at>k.sent_at)) then 'requested'
 when k.sent_at is null then 'waiting'
 when k.sent_at+interval '1 hour'<=now() then 'expired'
 else 'sent' end from (values(1)) dummy(n) left join contract_private.kyc_reviews k on k.invitation=invitation_id and k.candidate=candidate_id
$function$
;
CREATE OR REPLACE FUNCTION public.panah_gateway_review(candidate_id uuid, expected_rev integer, operation text, tracking text DEFAULT ''::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare who uuid:=therapist_private.actor(true); a contract_private.applications; state text;
begin
 select * into strict a from contract_private.applications where id=candidate_id for update;
 if a.phase<>'invited' or a.revision is distinct from expected_rev or not exists(select from contract_private.invites where token=a.invite and expires_at>now()) then raise exception 'stale'; end if;
 state:=contract_private.gateway_state(a.id,a.invite);
 if operation='sent' and state in ('waiting','expired','requested') then
 insert into contract_private.kyc_reviews(candidate,invitation,actor) values(a.id,a.invite,who)
 on conflict(invitation) do update set sent_at=now(),actor=who where contract_private.kyc_reviews.confirmed_at is null;
 elsif operation='verify' and (state in ('sent','expired') or (state='requested' and exists(select from contract_private.kyc_reviews k where k.invitation=a.invite and k.sent_at is not null))) and tracking ~ '^[A-Za-z0-9_-]{4,80}$' then
 update contract_private.kyc_reviews set confirmed_at=now(),confirmed_by=who,reference=tracking where invitation=a.invite and candidate=a.id and confirmed_at is null;
 else raise exception 'invalid';end if;
 update contract_private.applications set revision=revision+1 where id=a.id;
 return 'ok';
end $function$
;
create function public.request_contract_sms(ticket uuid) returns text language plpgsql security definer set search_path='' as $$
declare cid uuid; st text;
begin
 select a.id into strict cid from contract_private.applications a join contract_private.invites i on i.token=a.invite
 where a.invite=ticket and a.phase='invited' and i.expires_at>now() for update of a;
 st:=contract_private.gateway_state(cid,ticket);
 if st in ('waiting','expired') then
 insert into contract_private.kyc_sms_requests(invitation) values(ticket) on conflict(invitation) do update set requested_at=now();
 return 'requested';
 end if;
 return st;
end $$;
revoke all on function public.request_contract_sms(uuid) from public;
grant execute on function public.request_contract_sms(uuid) to anon,authenticated;
create function public.contract_whatsapp_invite(candidate_id uuid,expected_rev integer) returns uuid language plpgsql security definer set search_path='' as $$
declare token_id uuid;
begin
 perform therapist_private.actor(true);
 select i.token into strict token_id from contract_private.applications a join contract_private.invites i on i.token=a.invite
 where a.id=candidate_id and a.revision=expected_rev and a.phase='invited' and i.expires_at>now()
 and not exists(select from public.contracts c where lower(trim(c.email))=lower(trim(i.email)) and c.created_at>=a.approved_at);
 return token_id;
end $$;
revoke all on function public.contract_whatsapp_invite(uuid,integer) from public,anon;
grant execute on function public.contract_whatsapp_invite(uuid,integer) to authenticated;