-- Add license_id (شماره پروانه) alongside medical_id (شماره عضویت نظام روانشناسی)
-- in public.contracts, partner_terms_v2, save_contract_draft, and submit_invited_contract.

alter table public.contracts
  add column if not exists license_id text;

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
      'licenseId', coalesce(app_row.form->>'شماره پروانه', ''),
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
    'licenseId', case when jsonb_typeof(draft_input->'licenseId') = 'string' then left(trim(draft_input->>'licenseId'), 60) else null end,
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
  p_lic text;
  o_lic text;
  p_sheba text;
  o_sheba text;
begin
  select id into cid from contract_private.applications where invite = invitation for update;
  terms := public.partner_terms_v2(invitation);

  p_nat := regexp_replace(translate(trim(coalesce(payload->>'national_id', '')), '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'), '[\s-]', '', 'g');
  p_phone := regexp_replace(translate(trim(coalesce(payload->>'phone', '')), '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'), '[\s-]', '', 'g');
  p_med := regexp_replace(translate(trim(coalesce(payload->>'medical_id', '')), '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'), '[\s-]', '', 'g');
  p_lic := regexp_replace(translate(trim(coalesce(payload->>'license_id', '')), '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'), '[\s-]', '', 'g');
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
    o_lic := regexp_replace(translate(trim(coalesce(original->>'شماره پروانه', '')), '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'), '[\s-]', '', 'g');
    o_sheba := regexp_replace(upper(regexp_replace(translate(trim(coalesce(original->>'شماره شبا', '')), '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'), '[\s-]', '', 'g')), '^IR', '');
    if p_nat is distinct from o_nat
      or p_phone is distinct from o_phone
      or (original->>'مسیر' = 'md' and p_med = '')
      or (coalesce(original->>'مسیر', '') <> 'md' and p_med is distinct from o_med)
      or (coalesce(original->>'مسیر', '') <> 'md' and o_lic <> '' and p_lic is distinct from o_lic)
      or p_sheba is distinct from o_sheba
      or regexp_replace(translate(coalesce(payload->>'full_name', ''), 'يك', 'یک'), '[[:space:]‌]', '', 'g') is distinct from regexp_replace(translate(coalesce(original->>'نام و نام خانوادگی', ''), 'يك', 'یک'), '[[:space:]‌]', '', 'g') then
      raise exception 'نام، کد ملی، شماره نظام، شماره پروانه، موبایل و شبا باید با درخواست تأییدشده یکسان باشند.';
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

  insert into public.contracts(full_name, national_id, email, phone, father_name, medical_id, license_id, sheba, address, signature_data, pdf_data, is_approved)
  values (
    payload->>'full_name',
    p_nat,
    recipient,
    p_phone,
    payload->>'father_name',
    p_med,
    nullif(p_lic, ''),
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
    'license_id', p_lic,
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
