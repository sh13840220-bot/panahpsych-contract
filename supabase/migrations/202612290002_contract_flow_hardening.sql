-- Contract flow hardening (prepared for review & explicit approval before production apply):
-- 1. contract_kyc_prepare & contract_kyc_lookup: handle legacy/manual kyc_reviews verified rows cleanly.
-- 2. submit_invited_contract: normalize Persian/Arabic digits, spaces, hyphens & case-insensitive IR on both sides,
--    and coalesce abroad phone between 'واتساپ' and 'شماره موبایل'.
-- 3. partner_action_v2: block selecting internal system metadata fields ('مسیر', 'منبع', 'نوع متقاضی', 'گزارش بررسی', 'زمان استعلام')
--    in correction/offline flows so applicants can never overwrite their intake path or bypass KYC.
-- 4. Enable RLS on remaining contract_private tables for uniform defense-in-depth.

alter table contract_private.invites enable row level security;
alter table contract_private.kyc_sms_requests enable row level security;
alter table contract_private.intake_acceptances enable row level security;
alter table contract_private.signed_terms enable row level security;
alter table contract_private.nowruz enable row level security;
alter table contract_private.terms enable row level security;

revoke all on
  contract_private.invites,
  contract_private.kyc_sms_requests,
  contract_private.intake_acceptances,
  contract_private.signed_terms,
  contract_private.nowruz,
  contract_private.terms
from public, anon, authenticated;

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
  rev_row contract_private.kyc_reviews;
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
    select * into rev_row from contract_private.kyc_reviews
    where invitation = p_ticket and confirmed_at is not null
    limit 1;
    return jsonb_build_object(
      'already_verified', true,
      'reference', coalesce(latest_session.reference, rev_row.reference),
      'verified_at', coalesce(latest_session.verified_at, rev_row.confirmed_at)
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

  nat := regexp_replace(translate(trim(coalesce(app_row.form->>'کد ملی', '')), '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'), '[\s-]', '', 'g');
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

create or replace function public.contract_kyc_lookup(p_ticket uuid default null, p_jwt_token text default null)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  s contract_private.kyc_sessions;
  rev_row contract_private.kyc_reviews;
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

    if s.id is null then
      select kr.* into rev_row
      from contract_private.kyc_reviews kr
      join contract_private.invites i on i.token = kr.invitation
      where kr.invitation = p_ticket and i.expires_at > now() and kr.confirmed_at is not null
      limit 1;
      if rev_row.invitation is not null then
        return jsonb_build_object(
          'id', rev_row.invitation,
          'candidate', rev_row.candidate,
          'invitation', rev_row.invitation,
          'status', 'verified',
          'reference', rev_row.reference,
          'verified_at', rev_row.confirmed_at
        );
      end if;
    end if;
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
  p_nat text;
  o_nat text;
  p_phone text;
  o_phone text;
  p_med text;
  o_med text;
  p_sheba text;
  o_sheba text;
begin
  select id into cid from contract_private.applications where invite = invitation for update;
  terms := public.partner_terms_v2(invitation);

  p_nat := regexp_replace(translate(trim(coalesce(payload->>'national_id', '')), '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'), '[\s-]', '', 'g');
  p_phone := regexp_replace(translate(trim(coalesce(payload->>'phone', '')), '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'), '[\s-]', '', 'g');
  p_med := regexp_replace(translate(trim(coalesce(payload->>'medical_id', '')), '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'), '[\s-]', '', 'g');
  p_sheba := regexp_replace(upper(regexp_replace(translate(trim(coalesce(payload->>'sheba', '')), '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'), '[\s-]', '', 'g')), '^IR', '');

  if terms->>'role' = 'abroad' then
    select form into strict original from contract_private.applications where id = cid;
    if terms->>'gateway' is not null or payload->'accepted' is distinct from 'true'::jsonb then
      raise exception 'پذیرش قرارداد لازم است';
    end if;
    o_phone := regexp_replace(translate(trim(coalesce(nullif(original->>'واتساپ', ''), original->>'شماره موبایل', '')), '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'), '[\s-]', '', 'g');
    if p_phone is distinct from o_phone
      or regexp_replace(translate(coalesce(payload->>'full_name', ''), 'يك', 'یک'), '[[:space:]‌]', '', 'g') is distinct from regexp_replace(translate(coalesce(original->>'نام و نام خانوادگی', ''), 'يك', 'یک'), '[[:space:]‌]', '', 'g') then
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
    o_nat := regexp_replace(translate(trim(coalesce(original->>'کد ملی', '')), '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'), '[\s-]', '', 'g');
    o_phone := regexp_replace(translate(trim(coalesce(original->>'شماره موبایل', '')), '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'), '[\s-]', '', 'g');
    o_med := regexp_replace(translate(trim(coalesce(original->>'شماره نظام روانشناسی', '')), '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'), '[\s-]', '', 'g');
    o_sheba := regexp_replace(upper(regexp_replace(translate(trim(coalesce(original->>'شماره شبا', '')), '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'), '[\s-]', '', 'g')), '^IR', '');
    if p_nat is distinct from o_nat
      or p_phone is distinct from o_phone
      or (original->>'مسیر' = 'md' and p_med = '')
      or (coalesce(original->>'مسیر', '') <> 'md' and p_med is distinct from o_med)
      or p_sheba is distinct from o_sheba
      or regexp_replace(translate(coalesce(payload->>'full_name', ''), 'يك', 'یک'), '[[:space:]‌]', '', 'g') is distinct from regexp_replace(translate(coalesce(original->>'نام و نام خانوادگی', ''), 'يك', 'یک'), '[[:space:]‌]', '', 'g') then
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
    p_nat,
    recipient,
    p_phone,
    payload->>'father_name',
    p_med,
    p_sheba,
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
    'national_id', p_nat,
    'medical_id', p_med,
    'phone', p_phone,
    'email', recipient,
    'sheba', p_sheba,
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

create or replace function public.partner_action_v2(
  candidate_id uuid,
  expected_rev integer,
  operation text,
  note text default ''::text,
  selected text[] default '{}'::text[],
  recipient text default ''::text
)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
#variable_conflict use_variable
declare
  who uuid := therapist_private.actor(true);
  a contract_private.applications;
  dest text;
  token_id uuid;
  eid uuid;
  dispatch boolean;
begin
  select * into strict a from contract_private.applications where id = candidate_id for update;
  if a.revision is distinct from expected_rev
     or operation is null
     or operation not in ('invite', 'resend', 'cancel', 'message', 'correction', 'reject', 'email', 'reopen', 'offline')
     or length(note) > 3000 then
    raise exception 'stale';
  end if;
  if a.phase = 'rejected' and operation <> 'reopen' or operation = 'reopen' and a.phase <> 'rejected' then
    raise exception 'closed';
  end if;
  if operation = 'resend' and a.phase <> 'invited'
     or operation = 'invite' and a.phase not in ('pending', 'revised')
     or operation = 'cancel' and a.phase not in ('invited', 'correction') then
    raise exception 'invalid';
  end if;
  dest := lower(trim(a.form->>'ایمیل'));
  if a.invite is not null then
    perform 1 from contract_private.invites where token = a.invite for update;
  end if;
  if a.phase = 'signed' or exists(
    select from public.contracts c
    where lower(trim(c.email)) = dest
      and (
        c.is_approved is not true
        or (a.approved_at is not null and c.created_at >= a.approved_at)
      )
  ) then
    raise exception 'signed';
  end if;
  if exists(select from contract_private.trail where candidate = a.id and status = 'sending' and at_time > now() - interval '90 seconds') then
    raise exception 'busy';
  end if;

  if operation = 'email' then
    if lower(trim(recipient)) = dest then raise exception 'same'; end if;
    dest := lower(trim(recipient));
    if exists(select from contract_private.applications b where b.id <> a.id and lower(trim(b.form->>'ایمیل')) = dest)
       or exists(select from public.contracts where lower(trim(email)) = dest) then
      raise exception 'duplicate';
    end if;
    a.form := jsonb_set(a.form, '{ایمیل}', to_jsonb(dest));
  end if;

  dispatch := operation in ('invite', 'resend', 'message', 'correction') or (operation = 'reject' and length(trim(note)) > 0);
  if (dispatch or operation = 'email') and (dest is null or length(dest) > 254 or dest !~ '^[a-z0-9._%+-]+@[a-z0-9.-]+[.][a-z]{2,}$') then
    raise exception 'email';
  end if;
  if dispatch and exists(select from contract_private.trail x where lower(trim(x.dest)) = dest and status in ('bounced', 'complained', 'suppressed')) then
    raise exception 'blocked';
  end if;
  if operation in ('message', 'correction', 'offline') and coalesce(trim(note), '') = '' then
    raise exception 'empty';
  end if;
  if operation in ('correction', 'offline') and (
    coalesce(cardinality(selected), 0) = 0
    or exists(
      select from unnest(selected) k
      where k is null
         or k in ('Timestamp', 'منبع', 'مسیر', 'نوع متقاضی', 'گزارش بررسی', 'زمان استعلام')
         or (k = 'ایمیل' and operation <> 'offline')
         or not (a.form ? k)
    )
  ) then
    raise exception 'fields';
  end if;

  if operation <> 'message' then
    delete from contract_private.invites where token = a.invite;
    a.invite := null;
    a.fix := null;
    a.deadline := null;
    a.instructions := null;
    a.wanted := null;
    a.sent_at := null;
    a.approved_at := null;
    a.approved_by := null;
    a.phase := 'pending';
    if operation in ('invite', 'resend') then
      insert into contract_private.invites(email) values (dest) returning token into token_id;
      a.invite := token_id;
      a.approved_at := now();
      a.approved_by := who;
      a.phase := 'invited';
    elsif operation in ('correction', 'offline') then
      token_id := gen_random_uuid();
      a.fix := token_id;
      a.deadline := now() + interval '7 days';
      a.instructions := note;
      a.wanted := selected;
      a.phase := 'correction';
    elsif operation = 'reject' then
      a.phase := 'rejected';
    end if;
  end if;

  update contract_private.applications
  set revision = revision + 1,
      form = a.form,
      phase = a.phase,
      invite = a.invite,
      fix = a.fix,
      deadline = a.deadline,
      wanted = a.wanted,
      instructions = a.instructions,
      approved_at = a.approved_at,
      approved_by = a.approved_by,
      sent_at = a.sent_at
  where id = a.id;

  insert into contract_private.trail(candidate, actor, kind, dest, body, fields, status)
  values (a.id, who, operation, dest, note, selected, case when dispatch then 'sending' end)
  returning id into eid;

  return jsonb_build_object('dispatch', dispatch, 'email', dest, 'token', token_id, 'id', eid, 'name', a.form->>'نام و نام خانوادگی');
end
$function$;
revoke all on function public.partner_action_v2(uuid, integer, text, text, text[], text) from public, anon;
grant execute on function public.partner_action_v2(uuid, integer, text, text, text[], text) to authenticated;
