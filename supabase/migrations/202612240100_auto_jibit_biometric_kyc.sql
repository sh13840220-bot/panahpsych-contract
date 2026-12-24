-- Automated Jibit Biometric KYC Gateway + Draft Persistence + Legal Contract Archival

alter table contract_private.kyc_reviews alter column actor drop not null;

create table if not exists contract_private.invite_drafts (
  invitation uuid primary key references contract_private.invites(token) on delete cascade,
  fields jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table contract_private.invite_drafts enable row level security;
revoke all on contract_private.invite_drafts from public, anon, authenticated;

create table if not exists contract_private.kyc_sessions (
  id uuid primary key default gen_random_uuid(),
  candidate uuid not null references contract_private.applications(id) on delete cascade,
  invitation uuid not null references contract_private.invites(token) on delete cascade,
  jwt_token text not null unique,
  gateway_link text not null,
  payment_url text,
  status text not null default 'pending' check (status in ('pending','payment_pending','verified','failed','expired')),
  reference text not null unique,
  failure_reason text,
  result_summary jsonb,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '20 minutes'),
  checked_at timestamptz,
  verified_at timestamptz
);
create index if not exists kyc_sessions_invitation_created_idx
  on contract_private.kyc_sessions(invitation, created_at desc);
alter table contract_private.kyc_sessions enable row level security;
revoke all on contract_private.kyc_sessions from public, anon, authenticated;

create table if not exists contract_private.legal_archives (
  contract_id uuid primary key references public.contracts(id) on delete restrict,
  candidate_id uuid,
  invitation_token uuid,
  verification_method text not null,
  verification_reference text,
  verified_at timestamptz,
  verification_summary jsonb,
  contract_snapshot jsonb not null,
  document_sha256 text not null,
  archived_at timestamptz not null default now()
);
alter table contract_private.legal_archives enable row level security;
revoke all on contract_private.legal_archives from public, anon, authenticated;

create or replace function contract_private.gateway_state(candidate_id uuid, invitation_id uuid)
 returns text
 language sql
 stable
 set search_path to ''
as $function$
  select case
    when exists(select from contract_private.applications a where a.id = candidate_id and a.form->>'مسیر' = 'abroad') then null
    when not exists(select from contract_private.applications a where a.id = candidate_id and a.form->>'مسیر' in ('ir', 'md'))
      and not exists(select from contract_private.site_checks where candidate = candidate_id)
      and not exists(select from contract_private.guest_checks where candidate = candidate_id) then null
    when k.confirmed_at is not null
      or exists(select from contract_private.kyc_sessions s where s.invitation = invitation_id and s.status = 'verified') then 'verified'
    when s.id is not null then
      case
        when s.status = 'payment_pending' and s.expires_at > now() then 'payment_pending'
        when s.status = 'pending' and s.expires_at > now() then 'pending'
        when s.status = 'failed' then 'failed'
        when s.status in ('pending', 'payment_pending', 'expired') and s.expires_at <= now() then 'expired'
        else 'waiting'
      end
    when k.sent_at is null then 'waiting'
    when k.sent_at + interval '1 hour' <= now() then 'expired'
    else 'pending'
  end
  from (values(1)) dummy(n)
  left join contract_private.kyc_reviews k on k.invitation = invitation_id and k.candidate = candidate_id
  left join lateral (
    select * from contract_private.kyc_sessions ks
    where ks.invitation = invitation_id and ks.candidate = candidate_id
    order by ks.created_at desc
    limit 1
  ) s on true
$function$;

create or replace function public.save_contract_draft(ticket uuid, draft_input jsonb)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  clean_fields jsonb;
  bd text;
begin
  if not exists(
    select from contract_private.invites i
    join contract_private.applications a on a.invite = i.token
    where i.token = ticket and i.expires_at > now() and a.phase = 'invited'
  ) then
    raise exception 'invalid';
  end if;

  if jsonb_typeof(draft_input) is distinct from 'object' or octet_length(draft_input::text) > 4096 then
    raise exception 'invalid';
  end if;

  bd := left(coalesce(nullif(trim(draft_input->>'birthDate'), ''), ''), 10);
  clean_fields := jsonb_strip_nulls(jsonb_build_object(
    'gender', case when draft_input->>'gender' in ('خانم/آقای', 'خانم', 'آقا') then draft_input->>'gender' else null end,
    'fatherName', case when jsonb_typeof(draft_input->'fatherName') = 'string' then left(trim(draft_input->>'fatherName'), 120) else null end,
    'address', case when jsonb_typeof(draft_input->'address') = 'string' then left(trim(draft_input->>'address'), 600) else null end,
    'systemId', case when jsonb_typeof(draft_input->'systemId') = 'string' then left(trim(draft_input->>'systemId'), 60) else null end,
    'birthDate', case when bd ~ '^\d{4}/\d{2}/\d{2}$' then bd else null end,
    'acceptedDiscipline', case when jsonb_typeof(draft_input->'acceptedDiscipline') = 'boolean' then (draft_input->'acceptedDiscipline')::boolean else null end
  ));

  insert into contract_private.invite_drafts(invitation, fields, updated_at)
  values (ticket, clean_fields, now())
  on conflict (invitation) do update
    set fields = excluded.fields,
        updated_at = now();

  return jsonb_build_object('ok', true);
end
$function$;
revoke all on function public.save_contract_draft(uuid, jsonb) from public;
grant execute on function public.save_contract_draft(uuid, jsonb) to anon, authenticated;

create or replace function public.partner_terms_v2(ticket uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  today date := (now() at time zone 'Asia/Tehran')::date;
  first_day date;
  next_day date;
  following date;
  year_no int;
  idx int;
  mm int;
  dd int;
  final_day date;
  prefix text;
  app_row contract_private.applications;
  inv_email text;
  gw text;
  latest_session contract_private.kyc_sessions;
  rev_row contract_private.kyc_reviews;
  draft_fields jsonb;
  raw_sheba text;
begin
  select email into inv_email from contract_private.invites where token = ticket and expires_at > now();
  if inv_email is null then raise exception 'invalid'; end if;

  select * into app_row from contract_private.applications where invite = ticket;
  select y, d into strict year_no, first_day from contract_private.nowruz where d <= today order by d desc limit 1;
  select d into strict next_day from contract_private.nowruz where y = year_no + 1;
  select d into strict following from contract_private.nowruz where y = year_no + 2;
  idx := today - first_day;
  mm := case when idx < 186 then idx / 31 + 1 else (idx - 186) / 30 + 7 end;
  dd := case when idx < 186 then idx % 31 + 1 else (idx - 186) % 30 + 1 end;
  final_day := least(next_day + idx, following - 1);
  prefix := '/' || lpad(mm::text, 2, '0') || '/';

  gw := case when app_row.id is not null then contract_private.gateway_state(app_row.id, app_row.invite) else null end;

  select * into latest_session from contract_private.kyc_sessions
  where invitation = ticket
  order by created_at desc
  limit 1;

  select * into rev_row from contract_private.kyc_reviews
  where invitation = ticket
  limit 1;

  select fields into draft_fields from contract_private.invite_drafts where invitation = ticket;

  raw_sheba := regexp_replace(upper(coalesce(app_row.form->>'شماره شبا', '')), '^IR', '');

  return jsonb_build_object(
    'role', app_row.form->>'مسیر',
    'gateway', gw,
    'postal', (select postal from contract_private.terms where version = '2.0'),
    'version', '2.0',
    'starts', today,
    'ends', final_day,
    'start', year_no::text || prefix || lpad(dd::text, 2, '0'),
    'end', (year_no + 1)::text || prefix || lpad((dd - (next_day + idx - final_day))::text, 2, '0'),
    'prefill', case when app_row.id is null then null else jsonb_build_object(
      'name', coalesce(app_row.form->>'نام و نام خانوادگی', ''),
      'nationalId', coalesce(app_row.form->>'کد ملی', ''),
      'systemId', coalesce(app_row.form->>'شماره نظام روانشناسی', ''),
      'phone', coalesce(nullif(app_row.form->>'شماره موبایل', ''), nullif(app_row.form->>'واتساپ', ''), ''),
      'email', coalesce(nullif(trim(app_row.form->>'ایمیل'), ''), inv_email),
      'sheba', raw_sheba,
      'hasBirthDate', coalesce(trim(app_row.form->>'تاریخ تولد شمسی'), '') ~ '^13\d{2}/(0[1-9]|1[012])/(0[1-9]|[12]\d|3[01])$'
    ) end,
    'draft', coalesce(draft_fields, '{}'::jsonb),
    'kyc', case when gw is null then null else jsonb_build_object(
      'state', gw,
      'reference', coalesce(latest_session.reference, rev_row.reference),
      'verifiedAt', coalesce(latest_session.verified_at, rev_row.confirmed_at),
      'reason', latest_session.failure_reason,
      'paymentUrl', case when gw = 'payment_pending' then latest_session.payment_url else null end,
      'gatewayLink', case when gw in ('pending', 'payment_pending') then latest_session.gateway_link else null end,
      'expiresAt', latest_session.expires_at
    ) end
  );
end
$function$;

create or replace function public.contract_kyc_prepare(p_ticket uuid, p_birth_date text default null)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  app_row contract_private.applications;
  gw text;
  latest_session contract_private.kyc_sessions;
  attempts_24h int;
  nat text;
  bd text;
begin
  select a.* into strict app_row
  from contract_private.applications a
  join contract_private.invites i on i.token = a.invite
  where a.invite = p_ticket and a.phase = 'invited' and i.expires_at > now()
  for update of a;

  gw := contract_private.gateway_state(app_row.id, app_row.invite);
  if gw is null then
    raise exception 'not_applicable';
  end if;

  if gw = 'verified' then
    select * into latest_session from contract_private.kyc_sessions
    where invitation = p_ticket and status = 'verified'
    order by verified_at desc nulls last, created_at desc limit 1;
    return jsonb_build_object(
      'already_verified', true,
      'reference', latest_session.reference,
      'verified_at', latest_session.verified_at
    );
  end if;

  select * into latest_session from contract_private.kyc_sessions
  where invitation = p_ticket
  order by created_at desc limit 1;

  if latest_session.id is not null
     and latest_session.status in ('pending', 'payment_pending')
     and latest_session.expires_at > now()
     and latest_session.created_at > now() - interval '120 seconds' then
    return jsonb_build_object(
      'active_link', latest_session.gateway_link,
      'payment_url', latest_session.payment_url,
      'active_reference', latest_session.reference,
      'active_expires_at', latest_session.expires_at,
      'cooldown_seconds', greatest(1, ceil(extract(epoch from (latest_session.created_at + interval '120 seconds' - now())))::int)
    );
  end if;

  select count(*) into attempts_24h
  from contract_private.kyc_sessions
  where invitation = p_ticket and created_at > now() - interval '24 hours';

  if attempts_24h >= 5 then
    return jsonb_build_object('rate_limited', true);
  end if;

  nat := translate(trim(coalesce(app_row.form->>'کد ملی', '')), '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789');
  bd := translate(trim(coalesce(nullif(app_row.form->>'تاریخ تولد شمسی', ''), p_birth_date, '')), '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789');

  if nat !~ '^\d{10}$' then
    return jsonb_build_object('invalid', 'national_id');
  end if;
  if bd !~ '^13\d{2}/(0[1-9]|1[012])/(0[1-9]|[12]\d|3[01])$' then
    return jsonb_build_object('invalid', 'birth_date');
  end if;

  return jsonb_build_object(
    'candidate_id', app_row.id,
    'national_id', nat,
    'birth_date', bd
  );
end
$function$;
revoke all on function public.contract_kyc_prepare(uuid, text) from public, anon, authenticated;
grant execute on function public.contract_kyc_prepare(uuid, text) to service_role;

create or replace function public.contract_kyc_store_session(p_ticket uuid, p_jwt_token text, p_gateway_link text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  app_row contract_private.applications;
  ref_code text;
  exp_at timestamptz := now() + interval '20 minutes';
begin
  select a.* into strict app_row
  from contract_private.applications a
  join contract_private.invites i on i.token = a.invite
  where a.invite = p_ticket and a.phase = 'invited' and i.expires_at > now()
  for update of a;

  ref_code := 'JIBIT-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));

  insert into contract_private.kyc_sessions(candidate, invitation, jwt_token, gateway_link, status, reference, expires_at)
  values (app_row.id, p_ticket, p_jwt_token, p_gateway_link, 'pending', ref_code, exp_at);

  insert into contract_private.kyc_reviews(candidate, invitation, actor, sent_at)
  values (app_row.id, p_ticket, null, now())
  on conflict (invitation) do update
    set sent_at = now()
    where contract_private.kyc_reviews.confirmed_at is null;

  insert into contract_private.trail(candidate, kind, body)
  values (app_row.id, 'kyc_started', 'شروع احراز هویت بایومتریک جیبیت · ' || ref_code);

  return jsonb_build_object('reference', ref_code, 'expires_at', exp_at);
end
$function$;
revoke all on function public.contract_kyc_store_session(uuid, text, text) from public, anon, authenticated;
grant execute on function public.contract_kyc_store_session(uuid, text, text) to service_role;

create or replace function public.contract_kyc_lookup(p_ticket uuid default null, p_jwt_token text default null)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  s contract_private.kyc_sessions;
begin
  if p_jwt_token is not null and trim(p_jwt_token) <> '' then
    select * into s from contract_private.kyc_sessions where jwt_token = p_jwt_token limit 1;
  elsif p_ticket is not null then
    select ks.* into s
    from contract_private.kyc_sessions ks
    join contract_private.invites i on i.token = ks.invitation
    where ks.invitation = p_ticket and i.expires_at > now()
    order by ks.created_at desc
    limit 1;
  end if;

  if s.id is null then
    return null;
  end if;

  return jsonb_build_object(
    'id', s.id,
    'candidate', s.candidate,
    'invitation', s.invitation,
    'jwt_token', s.jwt_token,
    'gateway_link', s.gateway_link,
    'payment_url', s.payment_url,
    'status', s.status,
    'reference', s.reference,
    'failure_reason', s.failure_reason,
    'expires_at', s.expires_at,
    'verified_at', s.verified_at
  );
end
$function$;
revoke all on function public.contract_kyc_lookup(uuid, text) from public, anon, authenticated;
grant execute on function public.contract_kyc_lookup(uuid, text) to service_role;

create or replace function public.contract_kyc_finalize(
  p_session_id uuid,
  p_status text,
  p_reason text default null,
  p_payment_url text default null,
  p_summary jsonb default null
)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  s contract_private.kyc_sessions;
  now_ts timestamptz := now();
begin
  if p_status not in ('pending', 'payment_pending', 'verified', 'failed', 'expired') then
    raise exception 'invalid_status';
  end if;

  select * into strict s from contract_private.kyc_sessions where id = p_session_id for update;

  if s.status = 'verified' then
    return jsonb_build_object('status', 'verified', 'reference', s.reference, 'verified_at', s.verified_at);
  end if;

  update contract_private.kyc_sessions
  set status = p_status,
      failure_reason = case when p_status = 'failed' then left(coalesce(p_reason, ''), 400) else null end,
      payment_url = case when p_status = 'payment_pending' then p_payment_url else null end,
      result_summary = coalesce(p_summary, result_summary),
      checked_at = now_ts,
      verified_at = case when p_status = 'verified' then coalesce(verified_at, now_ts) else verified_at end
  where id = p_session_id
  returning * into s;

  if p_status = 'verified' then
    insert into contract_private.kyc_reviews(candidate, invitation, actor, sent_at, confirmed_at, confirmed_by, reference)
    values (s.candidate, s.invitation, null, s.created_at, s.verified_at, null, s.reference)
    on conflict (invitation) do update
      set confirmed_at = coalesce(contract_private.kyc_reviews.confirmed_at, excluded.confirmed_at),
          reference = coalesce(contract_private.kyc_reviews.reference, excluded.reference);

    insert into contract_private.trail(candidate, kind, body)
    values (s.candidate, 'kyc_verified', 'احراز هویت بایومتریک جیبیت تأیید شد · ' || s.reference);
  elsif p_status = 'failed' then
    insert into contract_private.trail(candidate, kind, body)
    values (s.candidate, 'kyc_failed', 'احراز هویت بایومتریک جیبیت رد شد · ' || coalesce(p_reason, 'نامشخص'));
  end if;

  return jsonb_build_object(
    'status', s.status,
    'reference', s.reference,
    'verified_at', s.verified_at,
    'reason', s.failure_reason,
    'payment_url', s.payment_url
  );
end
$function$;
revoke all on function public.contract_kyc_finalize(uuid, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.contract_kyc_finalize(uuid, text, text, text, jsonb) to service_role;

create or replace function public.submit_invited_contract(invitation uuid, payload jsonb)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  recipient text;
  terms jsonb;
  cid uuid;
  signed_id text;
  original jsonb;
  v_method text;
  v_ref text;
  v_at timestamptz;
  v_summary jsonb;
  v_snapshot jsonb;
  v_sha text;
  signed_ts timestamptz := now();
begin
  select id into cid from contract_private.applications where invite = invitation for update;
  terms := public.partner_terms_v2(invitation);

  if terms->>'role' = 'abroad' then
    select form into strict original from contract_private.applications where id = cid;
    if terms->>'gateway' is not null or payload->'accepted' is distinct from 'true'::jsonb then
      raise exception 'پذیرش قرارداد لازم است';
    end if;
    if trim(payload->>'phone') is distinct from original->>'واتساپ'
      or regexp_replace(translate(payload->>'full_name', 'يك', 'یک'), '[[:space:]‌]', '', 'g') is distinct from regexp_replace(translate(original->>'نام و نام خانوادگی', 'يك', 'یک'), '[[:space:]‌]', '', 'g') then
      raise exception 'نام و شماره واتساپ باید با درخواست یکسان باشند';
    end if;
    if coalesce(payload->>'signature_data', '') !~ '^data:image/(jpeg;base64,/9j/|png;base64,iVBORw0KGgo)[A-Za-z0-9+/]+={0,2}$'
      or length(payload->>'signature_data') not between 100 and 6990540 then
      raise exception 'عکس امضا و تاریخ با فرمت JPG یا PNG تا پنج مگابایت الزامی است';
    end if;
  elsif terms->>'gateway' is not null then
    if terms->>'gateway' <> 'verified' then
      raise exception 'نتیجه موفق احراز هویت جیبیت هنوز ثبت نشده است.';
    end if;
    select form into strict original from contract_private.applications where id = cid;
    if trim(payload->>'national_id') is distinct from original->>'کد ملی'
      or trim(payload->>'phone') is distinct from original->>'شماره موبایل'
      or (original->>'مسیر' = 'md' and coalesce(trim(payload->>'medical_id'), '') = '')
      or (coalesce(original->>'مسیر', '') <> 'md' and translate(trim(payload->>'medical_id'), '۰۱۲۳۴۵۶۷۸۹', '0123456789') is distinct from original->>'شماره نظام روانشناسی')
      or regexp_replace(upper(payload->>'sheba'), '^(IR)', '') is distinct from replace(original->>'شماره شبا', 'IR', '')
      or regexp_replace(translate(payload->>'full_name', 'يك', 'یک'), '[[:space:]‌]', '', 'g') is distinct from regexp_replace(translate(original->>'نام و نام خانوادگی', 'يك', 'یک'), '[[:space:]‌]', '', 'g') then
      raise exception 'نام، کد ملی، شماره نظام، موبایل و شبا باید با درخواست تأییدشده یکسان باشند.';
    end if;
  end if;

  if payload->>'version' is distinct from terms->>'version' or payload->>'starts' is distinct from terms->>'starts' then
    raise exception 'تاریخ یا نسخه قرارداد تغییر کرده است. صفحه را تازه‌سازی و متن را دوباره بررسی کنید.';
  end if;
  if coalesce(trim(payload->>'address'), '') = '' then
    raise exception 'نشانی درمانگر الزامی است';
  end if;

  delete from contract_private.invites
  where token = invitation and expires_at > now() and lower(email) = lower(trim(payload->>'email'))
  returning email into recipient;
  if recipient is null then
    raise exception 'دعوت‌نامه نامعتبر، استفاده‌شده یا منقضی است';
  end if;

  if terms->>'gateway' = 'verified' then
    if payload->'accepted' is distinct from 'true'::jsonb then
      raise exception 'پذیرش قرارداد لازم است';
    end if;
    payload := payload - 'signature_data';
  end if;

  if (terms->>'gateway' is null and coalesce(payload->>'signature_data', '') not like 'data:image/%')
     or octet_length(payload::text) > 32000000 then
    raise exception 'تصویر امضا یا اندازه فایل معتبر نیست';
  end if;

  insert into public.contracts(full_name, national_id, email, phone, father_name, medical_id, sheba, address, signature_data, pdf_data, is_approved)
  values (
    payload->>'full_name',
    payload->>'national_id',
    recipient,
    payload->>'phone',
    payload->>'father_name',
    payload->>'medical_id',
    payload->>'sheba',
    payload->>'address',
    payload->>'signature_data',
    payload->>'pdf_data',
    false
  )
  returning id::text into signed_id;

  if terms->>'gateway' = 'verified' then
    insert into contract_private.intake_acceptances(candidate, invitation, contract_id, version, verified_at, verification_reference, verified_by)
    select cid, $1, signed_id, terms->>'version', k.confirmed_at, k.reference, k.confirmed_by
    from contract_private.kyc_reviews k
    where k.candidate = cid and k.invitation = $1 and k.confirmed_at is not null;
    if not found then
      raise exception 'نتیجه احراز هویت موجود نیست';
    end if;

    select k.reference, k.confirmed_at, s.result_summary
    into v_ref, v_at, v_summary
    from contract_private.kyc_reviews k
    left join lateral (
      select result_summary from contract_private.kyc_sessions
      where invitation = $1 and status = 'verified'
      order by verified_at desc nulls last limit 1
    ) s on true
    where k.candidate = cid and k.invitation = $1 and k.confirmed_at is not null;

    v_method := 'jibit_biometric';
  elsif terms->>'role' = 'abroad' then
    v_method := 'abroad_photo';
    v_at := signed_ts;
  else
    v_method := 'signature_image';
    v_at := signed_ts;
  end if;

  insert into contract_private.signed_terms(candidate, contract_id, version, starts, ends, legal_address)
  values (cid, signed_id, terms->>'version', (terms->>'starts')::date, (terms->>'ends')::date, terms->>'postal');

  v_snapshot := jsonb_build_object(
    'contract_id', signed_id,
    'version', terms->>'version',
    'starts', terms->>'starts',
    'ends', terms->>'ends',
    'start_jalali', terms->>'start',
    'end_jalali', terms->>'end',
    'legal_address', terms->>'postal',
    'role', terms->>'role',
    'gender', coalesce(payload->>'gender', ''),
    'full_name', payload->>'full_name',
    'father_name', coalesce(payload->>'father_name', ''),
    'national_id', payload->>'national_id',
    'medical_id', coalesce(payload->>'medical_id', ''),
    'phone', payload->>'phone',
    'email', recipient,
    'sheba', coalesce(payload->>'sheba', ''),
    'address', payload->>'address',
    'accepted_discipline', true,
    'verification_method', v_method,
    'verification_reference', v_ref,
    'verified_at', v_at,
    'signed_at', signed_ts
  );

  v_sha := encode(sha256(convert_to(v_snapshot::text || '|' || coalesce(md5(payload->>'pdf_data'), ''), 'UTF8')), 'hex');

  insert into contract_private.legal_archives(
    contract_id, candidate_id, invitation_token,
    verification_method, verification_reference, verified_at, verification_summary,
    contract_snapshot, document_sha256, archived_at
  ) values (
    signed_id::uuid, cid, invitation,
    v_method, v_ref, v_at, v_summary,
    v_snapshot, v_sha, signed_ts
  );

  delete from contract_private.invite_drafts where invitation = $1;

  if cid is not null then
    update contract_private.applications set revision = revision + 1, phase = 'signed' where id = cid;
    insert into contract_private.trail(candidate, kind, body)
    values (
      cid,
      'signed',
      case when terms->>'role' = 'abroad' then 'عکس متقاضی با برگه امضا و تاریخ، نیازمند بررسی دستی · ' else '' end
      || 'قرارداد نسخه ۲ · ' || (terms->>'start') || ' تا ' || (terms->>'end')
      || coalesce(' · گواهی جیبیت: ' || v_ref, '')
    );
  end if;
end
$function$;

create or replace view therapist_private.ops_rows as
select 'payments'::text as section,
  b.id::text as id,
  b.created_at as stamp,
  b.client_name as title,
  b.therapist as detail,
  case when b.status = 'waiting' and b.expires_at <= now() then 'expired' else b.status end as state,
  b.fee_toman::bigint as amount,
  b.tracking_code as ref,
  b.starts_at as visit
from public.booking_payments b
union all
select 'gateways', b.id::text, z.created_at, b.client_name, 'زیبال',
  coalesce(z.outcome, 'unverified'), z.amount / 10, z.track, b.starts_at
from public.zibal_attempts z join public.booking_payments b on b.id = z.payment_id
union all
select 'gateways', d.provider_id::text, b.created_at, b.client_name, 'دیجی‌پی',
  case when d.verified_at is null then 'unverified' when b.status = 'confirmed' and b.tracking_code = d.tracking then 'confirmed' else 'manual' end,
  d.amount / 10, d.tracking, b.starts_at
from public.digipay_attempts d join public.booking_payments b on b.id = d.payment_id
union all
select 'clients', p.id::text, p.created_at, coalesce(nullif(p.full_name, ''), 'بدون نام'), p.email,
  case when exists(select from therapist_private.booking_pauses where user_id = p.id) then 'paused' when x.n > 0 then 'booked' else 'registered' end,
  x.total, x.n::text, x.last_visit
from public.profiles p
cross join lateral (select count(*) n, sum(fee_toman) total, max(starts_at) last_visit from public.booking_payments where client_id = p.id and status = 'confirmed') x
where not exists(select from public.psychologists where id = p.id)
  and not exists(select from public.admin_users where user_id = p.id)
union all
select 'team', p.id::text, p.created_at, p.full_name, p.specialty, p.status, null,
  case when p.must_change_password then 'تعیین رمز' when d.completed_at is null then 'پروفایل ناقص' else 'پروفایل کامل' end, null
from public.psychologists p left join therapist_private.details d on d.owner_id = p.id
union all
select 'visits', s.id::text, s.starts_at, p.full_name, concat_ws(' · ', s.kind, s.duration_minutes, s.client_name),
  case when s.client_id is not null then 'booked'
       when exists(select from public.booking_payments b where b.slot_id = s.id and (b.status = 'review' or (b.status = 'waiting' and b.expires_at > now()))) then 'held'
       when s.starts_at <= now() then 'expired'
       when s.is_open then 'open' else 'closed' end,
  null, o.name, null
from public.appointment_slots s join public.psychologists p on s.psychologist_id = p.id left join public.visit_offices o on o.id = s.office_id
union all
select 'rates', concat_ws('/', p.id, r.kind, r.duration_minutes), null, p.full_name, r.kind, p.status, r.fee_toman, r.duration_minutes::text, null
from public.visit_rates r join public.psychologists p on p.id = r.psychologist_id
union all
select 'offices', o.id::text, null, p.full_name, o.name, p.status, null, concat_ws('، ', o.city, o.address), null
from public.visit_offices o join public.psychologists p on o.psychologist_id = p.id
union all
select 'contracts', c.id::text, c.created_at, c.full_name,
  concat_ws(' · ',
    case
      when ia.contract_id is not null or la.verification_method = 'jibit_biometric' then '✓ تأیید بایومتریک جیبیت'
      when la.verification_method = 'abroad_photo' then 'عکس امضادار (خارج از کشور)'
      else 'امضای تصویری'
    end,
    case when coalesce(c.national_id, '') <> '' then 'کد ملی ' || c.national_id else null end,
    nullif(c.phone, '')
  ),
  case when c.is_approved then 'approved' else 'pending' end,
  null::bigint,
  coalesce(la.verification_reference, ia.verification_reference),
  null::timestamptz
from public.contracts c
left join contract_private.intake_acceptances ia on ia.contract_id = c.id::text
left join contract_private.legal_archives la on la.contract_id = c.id
union all
select 'tickets', t.id::text, t.updated_at, t.subject,
  concat_ws(' · ', coalesce(nullif(p.full_name, ''), p.email, 'کاربر'), t.category),
  t.status, null, p.email, null
from therapist_private.support_tickets t left join profiles p on p.id = t.user_id
union all
select 'bugs', b.id::text, b.created_at, b.category,
  concat_ws(' · ', b.description, nullif(b.contact, ''), nullif(b.page_url, '')),
  b.status, null, b.source, null
from therapist_private.bug_reports b
union all
select 'log', id::text, created_at, event, note, 'logged', null, target, null
from therapist_private.ops_log;
revoke all on therapist_private.ops_rows from public, anon, authenticated;

create or replace function public.panah_contract_document(p_contract_id uuid)
 returns jsonb
 language plpgsql
 stable
 security definer
 set search_path to ''
as $function$
declare
  c public.contracts;
  st contract_private.signed_terms;
  ia contract_private.intake_acceptances;
  la contract_private.legal_archives;
begin
  perform therapist_private.actor(true);

  select * into strict c from public.contracts where id = p_contract_id;
  select * into st from contract_private.signed_terms where contract_id = p_contract_id::text limit 1;
  select * into ia from contract_private.intake_acceptances where contract_id = p_contract_id::text limit 1;
  select * into la from contract_private.legal_archives where contract_id = p_contract_id limit 1;

  return jsonb_build_object(
    'id', c.id,
    'full_name', c.full_name,
    'father_name', c.father_name,
    'national_id', c.national_id,
    'medical_id', c.medical_id,
    'phone', c.phone,
    'email', c.email,
    'sheba', c.sheba,
    'address', c.address,
    'is_approved', c.is_approved,
    'created_at', c.created_at,
    'has_pdf', coalesce(c.pdf_data, '') <> '',
    'pdf_data', c.pdf_data,
    'signature_data', c.signature_data,
    'signed_terms', case when st.receipt is null then null else jsonb_build_object(
      'receipt', st.receipt,
      'version', st.version,
      'starts', st.starts,
      'ends', st.ends,
      'legal_address', st.legal_address
    ) end,
    'acceptance', case when ia.invitation is null then null else jsonb_build_object(
      'accepted_at', ia.accepted_at,
      'verified_at', ia.verified_at,
      'verification_reference', ia.verification_reference,
      'version', ia.version
    ) end,
    'archive', case when la.contract_id is null then null else jsonb_build_object(
      'verification_method', la.verification_method,
      'verification_reference', la.verification_reference,
      'verified_at', la.verified_at,
      'verification_summary', la.verification_summary,
      'contract_snapshot', la.contract_snapshot,
      'document_sha256', la.document_sha256,
      'archived_at', la.archived_at
    ) end
  );
end
$function$;
revoke all on function public.panah_contract_document(uuid) from public, anon;
grant execute on function public.panah_contract_document(uuid) to authenticated;
