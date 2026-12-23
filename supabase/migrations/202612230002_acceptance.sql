CREATE OR REPLACE FUNCTION contract_private.gateway_state(candidate_id uuid, invitation_id uuid)
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select case when exists(select from contract_private.applications a where a.id=candidate_id and a.form->>'مسیر'='abroad') then null when not exists(select from contract_private.site_checks where candidate=candidate_id) then null
 when k.confirmed_at is not null then 'verified'
 when k.sent_at is null then 'waiting'
 when k.sent_at+interval '1 hour'<=now() then 'expired'
 else 'sent' end from (values(1)) dummy(n) left join contract_private.kyc_reviews k on k.invitation=invitation_id and k.candidate=candidate_id
$function$
;
create table contract_private.intake_acceptances (
 candidate uuid not null, invitation uuid primary key, contract_id text not null unique,
 accepted_at timestamptz not null default now(), version text not null, verified_at timestamptz not null, verification_reference text not null, verified_by uuid,
 constraint intake_reference_present check (length(verification_reference)>0)
);
revoke all on contract_private.intake_acceptances from public, anon, authenticated;
CREATE OR REPLACE FUNCTION public.partner_terms_v2(ticket uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare today date:=(now() at time zone 'Asia/Tehran')::date; first_day date; next_day date; following date; year_no int; idx int; mm int; dd int; final_day date; prefix text;
begin
 if not exists(select from contract_private.invites where token=ticket and expires_at>now()) then raise exception 'invalid';end if;
 select y,d into strict year_no,first_day from contract_private.nowruz where d<=today order by d desc limit 1;
 select d into strict next_day from contract_private.nowruz where y=year_no+1;
 select d into strict following from contract_private.nowruz where y=year_no+2;
 idx:=today-first_day;
 mm:=case when idx<186 then idx/31+1 else (idx-186)/30+7 end;
 dd:=case when idx<186 then idx%31+1 else (idx-186)%30+1 end;
 final_day:=least(next_day+idx,following-1);
 prefix:='/'||lpad(mm::text,2,'0')||'/';
 return jsonb_build_object('role',(select form->>'مسیر' from contract_private.applications where invite=ticket),'gateway',(select contract_private.gateway_state(a.id,a.invite) from contract_private.applications a where a.invite=ticket),'postal',(select postal from contract_private.terms where version='2.0'),'version','2.0','starts',today,'ends',final_day,'start',year_no::text||prefix||lpad(dd::text,2,'0'),'end',(year_no+1)::text||prefix||lpad((dd-(next_day+idx-final_day))::text,2,'0'));
end $function$
;
CREATE OR REPLACE FUNCTION public.submit_invited_contract(invitation uuid, payload jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare recipient text; terms jsonb; cid uuid; signed_id text; original jsonb;
begin
select id into cid from contract_private.applications where invite=invitation for update;
terms:=public.partner_terms_v2(invitation);
if terms->>'role'='abroad' then
 select form into strict original from contract_private.applications where id=cid;
 if terms->>'gateway' is not null or payload->'accepted' is distinct from 'true'::jsonb then raise exception 'پذیرش قرارداد لازم است';end if;
 if trim(payload->>'phone') is distinct from original->>'واتساپ'
 or regexp_replace(translate(payload->>'full_name','يك','یک'),'[[:space:]‌]','','g') is distinct from regexp_replace(translate(original->>'نام و نام خانوادگی','يك','یک'),'[[:space:]‌]','','g')
 then raise exception 'نام و شماره واتساپ باید با درخواست یکسان باشند'; end if;
 if coalesce(payload->>'signature_data','') !~ '^data:image/(jpeg;base64,/9j/|png;base64,iVBORw0KGgo)[A-Za-z0-9+/]+={0,2}$'
 or length(payload->>'signature_data') not between 100 and 6990540 then raise exception 'عکس امضا و تاریخ با فرمت JPG یا PNG تا پنج مگابایت الزامی است';end if;
elsif terms->>'gateway' is not null then
 if terms->>'gateway'<>'verified' then raise exception 'نتیجه موفق احراز هویت جیبیت هنوز ثبت نشده است.';end if;
 select form into strict original from contract_private.applications where id=cid;
 if trim(payload->>'national_id') is distinct from original->>'کد ملی'
 or trim(payload->>'phone') is distinct from original->>'شماره موبایل'
 or (original->>'مسیر'='md' and coalesce(trim(payload->>'medical_id'),'')='')
 or (coalesce(original->>'مسیر','')<>'md' and translate(trim(payload->>'medical_id'),'۰۱۲۳۴۵۶۷۸۹','0123456789') is distinct from original->>'شماره نظام روانشناسی')
 or regexp_replace(upper(payload->>'sheba'),'^(IR)','') is distinct from replace(original->>'شماره شبا','IR','')
 or regexp_replace(translate(payload->>'full_name','يك','یک'),'[[:space:]‌]','','g') is distinct from regexp_replace(translate(original->>'نام و نام خانوادگی','يك','یک'),'[[:space:]‌]','','g')
 then raise exception 'نام، کد ملی، شماره نظام، موبایل و شبا باید با درخواست تأییدشده یکسان باشند.';end if;
end if;
if payload->>'version' is distinct from terms->>'version' or payload->>'starts' is distinct from terms->>'starts' then raise exception 'تاریخ یا نسخه قرارداد تغییر کرده است. صفحه را تازه‌سازی و متن را دوباره بررسی کنید.';end if;
if coalesce(trim(payload->>'address'),'')='' then raise exception 'نشانی درمانگر الزامی است';end if;
delete from contract_private.invites where token=invitation and expires_at>now() and lower(email)=lower(trim(payload->>'email')) returning email into recipient;
if recipient is null then raise exception 'دعوت‌نامه نامعتبر، استفاده‌شده یا منقضی است'; end if;
if terms->>'gateway'='verified' then

 if payload->'accepted' is distinct from 'true'::jsonb then raise exception 'پذیرش قرارداد لازم است';end if;
 payload:=payload-'signature_data';
end if;
if (terms->>'gateway' is null and coalesce(payload->>'signature_data','') not like 'data:image/%') or octet_length(payload::text)>32000000 then raise exception 'تصویر امضا یا اندازه فایل معتبر نیست'; end if;
insert into public.contracts(full_name,national_id,email,phone,father_name,medical_id,sheba,address,signature_data,pdf_data,is_approved) values(payload->>'full_name',payload->>'national_id',recipient,payload->>'phone',payload->>'father_name',payload->>'medical_id',payload->>'sheba',payload->>'address',payload->>'signature_data',payload->>'pdf_data',false) returning id::text into signed_id;
if terms->>'gateway'='verified' then
 insert into contract_private.intake_acceptances(candidate,invitation,contract_id,version,verified_at,verification_reference,verified_by)
 select cid,$1,signed_id,terms->>'version',k.confirmed_at,k.reference,k.confirmed_by from contract_private.kyc_reviews k where k.candidate=cid and k.invitation=$1 and k.confirmed_at is not null;
 if not found then raise exception 'نتیجه احراز هویت موجود نیست'; end if;
end if;
insert into contract_private.signed_terms(candidate,contract_id,version,starts,ends,legal_address) values(cid,signed_id,terms->>'version',(terms->>'starts')::date,(terms->>'ends')::date,terms->>'postal');
if cid is not null then
 update contract_private.applications set revision=revision+1,phase='signed' where id=cid;
 insert into contract_private.trail(candidate,kind,body) values(cid,'signed',case when terms->>'role'='abroad' then 'عکس متقاضی با برگه امضا و تاریخ، نیازمند بررسی دستی · ' else '' end ||'قرارداد نسخه ۲ · '||(terms->>'start')||' تا '||(terms->>'end'));
end if;
end $function$
;