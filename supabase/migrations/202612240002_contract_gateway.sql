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
 when k.sent_at is null then 'waiting'
 when k.sent_at+interval '1 hour'<=now() then 'expired'
 else 'sent' end from (values(1)) dummy(n) left join contract_private.kyc_reviews k on k.invitation=invitation_id and k.candidate=candidate_id
$function$
;
