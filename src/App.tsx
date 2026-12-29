import {readDraft,saveDraft,saveFiles,loadFiles,clearDraft} from './draft'
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Printer, 
  Info, 
  Check, 
  ChevronDown, 
  ChevronUp, 
  User, 
  FileText,
  AlertCircle,
  Clock,
  Shield,
  HelpCircle,
  Upload,
  X,
  FileCheck
} from 'lucide-react';

// تابع کمکی برای تبدیل ارقام فارسی و عربی به انگلیسی و فیلتر کردن تمامی کاراکترهای غیرعددی
const sanitizeNumberInput = (value: string): string => {
  return value
    .replace(/[۰-۹]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 1776 + 48))
    .replace(/[٠-٩]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 1632 + 48))
    .replace(/[^0-9]/g, '');
};

// تابع برای تبدیل اعداد فارسی/عربی به انگلیسی
const toEnglishDigits = (str: string): string => {
  return str
    .replace(/[۰-۹]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 1776 + 48))
    .replace(/[٠-٩]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 1632 + 48));
};

// تابع برای تبدیل اعداد انگلیسی به فارسی
const toPersianDigits = (str: string | number): string => {
  const farsiDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return str.toString().replace(/\d/g, (x) => farsiDigits[parseInt(x)]);
};

type Prefill={name?:string,nationalId?:string,systemId?:string,licenseId?:string,phone?:string,email?:string,sheba?:string,hasBirthDate?:boolean}
type DraftFields={gender?:string,fatherName?:string,address?:string,systemId?:string,licenseId?:string,birthDate?:string,acceptedDiscipline?:boolean}
type KycInfo={state?:string|null,reference?:string|null,verifiedAt?:string|null,reason?:string|null,paymentUrl?:string|null,gatewayLink?:string|null,expiresAt?:string|null}
type Terms={role?:string,gateway?:string|null,postal:string,version:string,starts:string,start:string,end:string,prefill?:Prefill|null,draft?:DraftFields|null,kyc?:KycInfo|null}
async function rpc(name:string,args:object){
 const api=(window as any).panahContractRpc
 if(!api)throw Error('offline')
 const {data,error}=await api(name,args)
 if(error||!data)throw Error('invalid')
 return data
}
async function kycApi(body:object){
 const api=(window as any).panahContractKyc
 if(!api)throw Error('offline')
 return await api(body)
}
function Correction({ticket}:{ticket:string}){
 const [form,set]=useState<{fields:string[],note:string}|null>(null)
 const [status,show]=useState('در حال بررسی لینک…')
 const [busy,lock]=useState(false)
 React.useEffect(()=>{rpc('partner_fix_v2',{ticket}).then(data=>{set(data);show('')}).catch(()=>show('این لینک نامعتبر، استفاده‌شده یا منقضی است.'))},[ticket])
 const fileField=(k:string)=>['تصویر کارت ملی','آپلود پروانه فعالیت','آپلود رزومه','تصویر امضای قرارداد'].includes(k)
 async function save(e:React.FormEvent<HTMLFormElement>){
 e.preventDefault();e.stopPropagation()
 if(!form||busy)return
 const values=new FormData(e.currentTarget),changes:Record<string,string>={}
 lock(true);show('در حال ثبت…')
 try{
 for(const k of form.fields){
 const v=values.get(k)
 if(v instanceof File){
 if(!v.size||v.size>3100000||!['application/pdf','image/png','image/jpeg'].includes(v.type)){show('هر فایل باید PNG، JPG یا PDF و حداکثر ۳ مگابایت باشد.');return}
 changes[k]=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=reject;reader.readAsDataURL(v)})
 }else{
 if(!v?.trim()){show('لطفاً همه موارد مشخص‌شده را کامل کنید.');return}
 if(k==='ایمیل'&&!/^[a-z0-9._%+-]+@[a-z0-9.-]+[.][a-z]{2,}$/i.test(v.trim())){show('لطفاً نشانی معتبر ایمیل را وارد کنید.');return}
 changes[k]=v.trim()
 }
 }
 await rpc('partner_fix_v2',{ticket,changes})
 set(null);show('اصلاحات ثبت شد. درخواست شما برای بررسی مجدد به مدیریت پناه برگشت.')
 history.replaceState(null,'','/')
 }catch{show(form.fields.includes('ایمیل')?'نشانی باید معتبر و با ایمیل قبلی متفاوت باشد. اعتبار لینک را نیز بررسی کنید.':'ثبت انجام نشد. اعتبار لینک و نوع فایل‌ها را بررسی کنید.')}finally{lock(false)}
 }
 return <main dir="rtl" style={{maxWidth:580,margin:'4vh auto',padding:24,lineHeight:2,background:'#F8F5EF',color:'#20301E',borderRadius:18}}>
 <img src="/panah_logo_light.webp" width="48" alt="پناه"/><h1 className="font-bold text-xl my-4">اصلاح درخواست همکاری</h1>
 {form&&<form onSubmit={save}><p className="whitespace-pre-wrap">{form.note}</p>
 <p className="my-4 text-sm">فقط اطلاعات زیر را دوباره وارد کنید. بقیه اطلاعات شما حفظ می‌شود. این لینک تنها یک‌بار قابل استفاده است.</p>
 {form.fields.map(k=><label key={k} className="block my-4 font-bold">{k}
 {fileField(k)?<><small> · JPG، PNG یا PDF تا ۳ مگابایت</small><input type="file" accept=".jpg,.jpeg,.png,.pdf" className="block w-full" name={k} required/></>:k==='ایمیل'?<input type="email" name={k} required dir="ltr" maxLength={254} autoComplete="email" className="block w-full border p-2 rounded-xl bg-white"/>:<textarea className="block w-full border p-2 rounded-xl bg-white" dir="auto" name={k} rows={2} maxLength={4000} required/>}</label>)}
 <button disabled={busy} type="submit" className="bg-[#20301E] text-white rounded-xl py-3 px-5">ثبت اصلاحات و ارسال برای بررسی</button></form>}
 <p role="status">{status}</p></main>
}
export default function App(){
 const fix=new URLSearchParams(location.hash.slice(1)).get('fix')
 const ticket=new URLSearchParams(location.search).get('invite')
 const [terms,set]=useState<Terms|null>(null)
 const [notice,show]=useState('در حال بررسی دعوت‌نامه…')
 React.useEffect(()=>{
 if(fix)return
 if(!ticket){show('برای مشاهده و امضای قرارداد از لینک اختصاصی دعوت‌نامه استفاده کنید.');return}
 rpc('partner_terms_v2',{ticket}).then(set).catch(()=>show('بررسی دعوت‌نامه ممکن نشد. اتصال اینترنت و اعتبار لینک را بررسی کنید.'))
 },[ticket,fix])
 if(fix)return <Correction ticket={fix}/>
 if(!terms)return <main dir="rtl" className="max-w-lg mx-auto mt-20 p-6 text-center">{notice}</main>
 return <Contract terms={terms}/>
}
const persianDateFmt = new Intl.DateTimeFormat('en-US-u-ca-persian', {
  day: 'numeric',
  month: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

function isValidJalaliDate(str: string): boolean {
  if (!/^13\d{2}\/(0[1-9]|1[012])\/(0[1-9]|[12]\d|3[01])$/.test(str)) return false;
  const [y, m, d] = str.split('/').map(Number);
  const start = new Date(Date.UTC(y + 621, 2, 18));
  while (start.getUTCMonth() === 2 && persianDateFmt.format(start).split(' ')[0] !== `1/1/${y}`) {
    start.setUTCDate(start.getUTCDate() + 1);
  }
  start.setUTCDate(start.getUTCDate() + Math.min(m - 1, 6) * 31 + Math.max(m - 7, 0) * 30 + d - 1);
  return persianDateFmt.format(start).split(' ')[0] === `${m}/${d}/${y}`;
}

function jalaliMonthLength(yearStr: string, monthStr: string): number {
  const m = Number(monthStr);
  if (!m || m <= 6) return 31;
  if (m <= 11) return 30;
  const y = /^\d{4}$/.test(yearStr) ? yearStr : '1370';
  return isValidJalaliDate(`${y}/12/30`) ? 30 : 29;
}

function Contract({terms}:{terms:Terms}) {
 const abroad=terms.role==='abroad'
 const prefill=terms.prefill||null
 const serverDraft=terms.draft||null
 const ticket=new URLSearchParams(location.search).get('invite')||''
 const [gateway,status]=useState<string|null|undefined>(terms.gateway)
 const [kycInfo,setKycInfo]=useState<KycInfo>(terms.kyc||{state:terms.gateway||null})
 const [notice,notify]=useState('')
 const [querying,wait]=useState(false)
 const queryingRef=React.useRef(false)
 const [submitted,setSubmitted]=useState(false)
 const [copiedKycLink,setCopiedKycLink]=useState(false)
 const initialBirthParts=(serverDraft?.birthDate||'').split('/')
 const [birthYear,setBirthYear]=useState(initialBirthParts[0]||'')
 const [birthMonth,setBirthMonth]=useState(initialBirthParts[1]||'')
 const [birthDay,setBirthDay]=useState(initialBirthParts[2]||'')
 const kycBirth=birthYear&&birthMonth&&birthDay?`${birthYear}/${birthMonth}/${birthDay}`:''
 const maxBirthDay=jalaliMonthLength(birthYear,birthMonth)
 const hasLock=Boolean(gateway)
 const lockIdentity=Boolean(hasLock||abroad)

 function setQueryingState(next:boolean){
  queryingRef.current=next
  wait(next)
 }

 async function flushServerDraft(nextFields?:Partial<DraftFields>,force=false){
  if(!ticket||(finished.current&&!force))return
  try{
   await rpc('save_contract_draft',{
    ticket,
    draft_input:{
     gender:nextFields?.gender!==undefined?nextFields.gender:formData.gender,
     fatherName:nextFields?.fatherName!==undefined?nextFields.fatherName:formData.fatherName,
     address:nextFields?.address!==undefined?nextFields.address:formData.address,
     systemId:nextFields?.systemId!==undefined?nextFields.systemId:formData.systemId,
     licenseId:nextFields?.licenseId!==undefined?nextFields.licenseId:formData.licenseId,
     birthDate:nextFields?.birthDate!==undefined?nextFields.birthDate:kycBirth,
     acceptedDiscipline:nextFields?.acceptedDiscipline!==undefined?nextFields.acceptedDiscipline:acceptedDiscipline,
    }
   })
  }catch{}
 }

 async function startKyc(copyOnly=false){
  if(queryingRef.current||!ticket)return
  if(!prefill?.hasBirthDate&&!isValidJalaliDate(kycBirth)){
   notify('لطفاً سال، ماه و روز تاریخ تولد شمسی معتبر را به‌صورت کامل انتخاب کنید.')
   return
  }
  setQueryingState(true)
  notify('')
  try{
   await flushServerDraft()
   const res=await kycApi({action:'start',ticket,birthDate:prefill?.hasBirthDate?undefined:kycBirth})
   const d=res?.data||{}
   if(d.state==='verified'){
    status('verified')
    setKycInfo(prev=>({...prev,state:'verified',reference:d.reference||prev.reference,verifiedAt:d.verifiedAt||prev.verifiedAt,reason:null}))
    notify('احراز هویت بایومتریک شما قبلاً تأیید شده است.')
    return
   }
   const targetUrl=d.state==='payment_pending'&&d.paymentUrl?d.paymentUrl:d.gatewayLink
   if(!res?.ok||!targetUrl){
    if(res?.status===429||d.error==='rate_limited'){
     notify('تعداد تلاش‌های امروز به سقف مجاز (۵ بار) رسیده است. فردا دوباره تلاش کنید.')
    }else if(d.error==='invalid_identity'||d.error==='provider_rejected_identity'){
     notify('کد ملی یا تاریخ تولد با اطلاعات ثبت‌احوال همخوانی ندارد. لطفاً با پشتیبانی تماس بگیرید.')
    }else if(d.error==='keys_missing'){
     notify('تنظیمات درگاه احراز هویت هنوز کامل نشده است.')
    }else{
     notify('دریافت لینک احراز هویت از جیبیت انجام نشد. لحظاتی دیگر دوباره تلاش کنید.')
    }
    return
   }
   const nextState=d.state==='payment_pending'?'payment_pending':'pending'
   status(nextState)
   setKycInfo(prev=>({
    ...prev,
    state:nextState,
    gatewayLink:d.gatewayLink||prev.gatewayLink,
    paymentUrl:d.paymentUrl||null,
    reference:d.reference||prev.reference,
    expiresAt:d.expiresAt||prev.expiresAt,
    reason:null
   }))
   if(copyOnly){
    try{
     await navigator.clipboard.writeText(targetUrl)
     setCopiedKycLink(true)
     notify('لینک اختصاصی احراز هویت کپی شد. می‌توانید آن را در مرورگر گوشی باز کنید و پس از پایان به همین صفحه برگردید.')
    }catch{
     notify('لینک آماده است؛ از کادر زیر کپی کنید.')
    }
   }else{
    window.location.assign(targetUrl)
   }
  }catch{
   notify('ارتباط با سامانه احراز هویت برقرار نشد. اینترنت خود را بررسی کنید.')
  }finally{
   setQueryingState(false)
  }
 }

 async function verifyKyc(silent=false){
  if(queryingRef.current||!ticket)return
  setQueryingState(true)
  if(!silent)notify('')
  try{
   const res=await kycApi({action:'verify',ticket})
   const d=res?.data||{}
   if(d.state==='verified'){
    status('verified')
    setKycInfo(prev=>({...prev,state:'verified',reference:d.reference||prev.reference,verifiedAt:d.verifiedAt||prev.verifiedAt,reason:null,paymentUrl:null}))
    notify('')
    return
   }
   if(d.state==='payment_pending'){
    status('payment_pending')
    setKycInfo(prev=>({...prev,state:'payment_pending',paymentUrl:d.paymentUrl||prev.paymentUrl,reference:d.reference||prev.reference}))
    if(!silent)notify('پرداخت هزینه احراز هویت در درگاه جیبیت هنوز تکمیل نشده است.')
    return
   }
   if(d.state==='failed'){
    status('failed')
    setKycInfo(prev=>({...prev,state:'failed',reason:d.reason||'احراز هویت تأیید نشد.',reference:d.reference||prev.reference,paymentUrl:null}))
    notify('')
    return
   }
   if(d.state==='expired'){
    status('expired')
    setKycInfo(prev=>({...prev,state:'expired',paymentUrl:null,gatewayLink:null}))
    if(!silent)notify('مهلت ۲۰ دقیقه‌ای این نشست احراز هویت تمام شده است. می‌توانید دوباره تلاش کنید.')
    return
   }
   if(d.state==='pending'){
    status('pending')
    if(!silent)notify('نتیجه احراز هویت هنوز از جیبیت دریافت نشده است. اگر مراحل را در گوشی انجام می‌دهید، پس از پایان دوباره بررسی کنید.')
    return
   }
   if(!silent&&(d.state==='error'||d.error||!res?.ok)){
    notify('بررسی وضعیت از درگاه جیبیت ناموفق بود. لحظاتی دیگر دوباره تلاش کنید.')
   }
  }catch{
   if(!silent)notify('وضعیت دریافت نشد. اتصال اینترنت را بررسی کنید.')
  }finally{
   setQueryingState(false)
  }
 }

  // مشخصات درمانگر
  const [formData, setFormData] = useState({
    gender: serverDraft?.gender || 'خانم/آقای',
    name: prefill?.name || new URLSearchParams(location.search).get('name') || '',
    fatherName: serverDraft?.fatherName || '',
    nationalId: prefill?.nationalId || '',
    systemId: prefill?.systemId || serverDraft?.systemId || '',
    licenseId: prefill?.licenseId || serverDraft?.licenseId || '',
    phone: prefill?.phone || '',
    email: prefill?.email || new URLSearchParams(location.search).get('email') || '',
    address: serverDraft?.address || '',
    sheba: prefill?.sheba || '',
    signDate: toPersianDigits(terms.start),
  });

  // وضعیت نمایش راهنمای پرینت
  const [showGuide, setShowGuide] = useState(true);
  // وضعیت نمایش پنل دستیار تکمیل فرم
  const [showAssistant, setShowAssistant] = useState(true);

  // وضعیت پذیرش آیین‌نامه انضباطی
  const [acceptedDiscipline, setAcceptedDiscipline] = useState(Boolean(serverDraft?.acceptedDiscipline));

  // تصویر امضا و اثر انگشت درمانگر
  const [signatureImage, setSignatureImage] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const draftKey='contract-v1.'+ticket
  const [restored,ready]=useState(false)
  const [draftMessage,message]=useState('')
  const finished=React.useRef(false)
  React.useEffect(()=>{
    let active=true
    const finish=()=>{finished.current=true;setSubmitted(true);clearDraft(draftKey);message('قرارداد با موفقیت ثبت شد و پیش‌نویس پاک شد.')}
    window.addEventListener('panah-signed',finish)
    async function restore(){
      const d=readDraft(draftKey)
      if(d){
        setFormData(prev=>({
          ...prev,
          gender: (d.fields?.gender && d.fields.gender !== 'خانم/آقای') ? d.fields.gender : prev.gender,
          fatherName: d.fields?.fatherName || prev.fatherName,
          address: d.fields?.address || prev.address,
          systemId: (hasLock && prefill?.systemId && terms.role !== 'md') ? prev.systemId : (d.fields?.systemId || prev.systemId),
          licenseId: (hasLock && prefill?.licenseId && terms.role !== 'md') ? prev.licenseId : (d.fields?.licenseId || prev.licenseId),
          name: (lockIdentity && prefill?.name) ? prev.name : (d.fields?.name || prev.name),
          nationalId: (hasLock && prefill?.nationalId) ? prev.nationalId : (d.fields?.nationalId || prev.nationalId),
          phone: (lockIdentity && prefill?.phone) ? prev.phone : (d.fields?.phone || prev.phone),
          email: (lockIdentity && prefill?.email) ? prev.email : (d.fields?.email || prev.email),
          sheba: (hasLock && prefill?.sheba) ? prev.sheba : (d.fields?.sheba || prev.sheba),
          signDate: prev.signDate
        }))
        if(typeof d.acceptedDiscipline === 'boolean')setAcceptedDiscipline(d.acceptedDiscipline)
        if(d.kycBirth && !serverDraft?.birthDate){
          const parts=String(d.kycBirth).split('/')
          if(parts.length===3){setBirthYear(parts[0]);setBirthMonth(parts[1]);setBirthDay(parts[2])}
        }
        message('اطلاعات پیش‌نویس بازیابی شد.')
        if(d.photo&&!terms.gateway){
          try{
            const files=await loadFiles(draftKey)
            const photo=await files.photo.text()
            if(active)setSignatureImage(photo)
          }catch{if(active)message('اطلاعات بازیابی شد. عکس را دوباره انتخاب کنید.')}
        }
      }
      if(active)ready(true)
    }
    void restore()
    return ()=>{active=false;window.removeEventListener('panah-signed',finish)}
  },[draftKey])
  const warn=()=>message('ذخیره موقت کامل نشد. صفحه را باز نگه دارید.')
  React.useLayoutEffect(()=>{
    if(restored&&!finished.current)try{saveDraft(draftKey,{fields:formData,acceptedDiscipline,kycBirth,photo:!!signatureImage})}catch{warn()}
  },[restored,draftKey,formData,acceptedDiscipline,kycBirth,signatureImage])
  React.useEffect(()=>{
    if(!restored||finished.current||!ticket)return
    const timer=window.setTimeout(()=>{void flushServerDraft()},900)
    return ()=>window.clearTimeout(timer)
  },[restored,ticket,formData.gender,formData.fatherName,formData.address,formData.systemId,formData.licenseId,kycBirth,acceptedDiscipline])
  React.useEffect(()=>{
    let active=true
    if(restored&&!finished.current&&!terms.gateway){
      void saveFiles(draftKey,signatureImage?{photo:new File([signatureImage],'photo') }:{},()=>active&&!finished.current).catch(()=>{if(active)warn()})
    }
    return ()=>{active=false}
  },[restored,draftKey,signatureImage,terms.gateway])
  React.useEffect(()=>{
    if(!restored)return
    const params=new URLSearchParams(location.search)
    if(params.get('kyc')==='callback'&&gateway&&gateway!=='verified'){
      void verifyKyc(false)
      params.delete('kyc')
      const clean=location.pathname+(params.toString()?'?'+params.toString():'')+location.hash
      history.replaceState(null,'',clean)
    }
  },[restored])
  React.useEffect(()=>{
    if(!gateway||gateway==='verified'||gateway==='waiting'||gateway==='failed'||gateway==='expired')return
    let last=0
    const check=()=>{if(!finished.current&&!document.hidden&&!queryingRef.current&&Date.now()-last>3500){last=Date.now();void verifyKyc(true)}}
    const timer=window.setInterval(check,8000)
    window.addEventListener('online',check)
    window.addEventListener('focus',check)
    window.addEventListener('pageshow',check)
    document.addEventListener('visibilitychange',check)
    return ()=>{
      window.clearInterval(timer)
      window.removeEventListener('online',check)
      window.removeEventListener('focus',check)
      window.removeEventListener('pageshow',check)
      document.removeEventListener('visibilitychange',check)
    }
  },[gateway])
  if(!restored)return <p dir="rtl">در حال بازیابی اطلاعات…</p>
  // منطق آپلود عکس امضا
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if(abroad&&(!['image/jpeg','image/png'].includes(file.type)||!file.size||file.size>5242880)){
        setSignatureImage(null)
        window.alert('عکس JPG یا PNG حداکثر ۵ مگابایت انتخاب کنید.')
        return
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        setSignatureImage(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      if(abroad&&(!['image/jpeg','image/png'].includes(file.type)||!file.size||file.size>5242880)){
        setSignatureImage(null)
        window.alert('عکس JPG یا PNG حداکثر ۵ مگابایت انتخاب کنید.')
        return
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        setSignatureImage(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // پر کردن فرم با اطلاعات نمونه جهت تست آسان پرینت و PDF
  const fillSampleData = () => {
    setFormData({
      gender: 'خانم',
      name: 'دکتر مریم سجادی',
      fatherName: 'امیرحسین',
      nationalId: '0018947253',
      systemId: '45129-ر',
      licenseId: '12345',
      phone: '09123456789',
      email: 'sajjadi@example.com',
      address: 'تهران، خیابان ولیعصر، بالاتر از میدان ونک، کوچه شریفی، پلاک ۱۲، واحد ۴',
      sheba: '540120000000001234567890',
      signDate: toPersianDigits(terms.start),
    });
    setSignatureImage('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="200" height="80"><path d="M20 50 Q 50 10, 80 50 T 140 50" fill="none" stroke="%2320301E" stroke-width="3"/></svg>');
    setAcceptedDiscipline(true);
  };

  // پاک کردن اطلاعات فرم
  const clearForm = () => {
    setFormData({
      gender: 'خانم/آقای',
      name: '',
      fatherName: '',
      nationalId: '',
      systemId: '',
      licenseId: '',
      phone: '',
      email: '',
      address: '',
      sheba: '',
      signDate: toPersianDigits(terms.start),
    });
    setSignatureImage(null);
    setAcceptedDiscipline(false);
  };

  // چک کردن کامل بودن تمامی اطلاعات فرم، تصویر امضا و پذیرش آیین‌نامه
  const missingItems: string[] = [];
  if (gateway && gateway !== 'verified') missingItems.push('تکمیل احراز هویت بایومتریک جیبیت');
  if (formData.name.trim() === '') missingItems.push('نام و نام خانوادگی');
  if (formData.fatherName.trim() === '') missingItems.push('نام پدر');
  if (!abroad && formData.nationalId.trim().length !== 10) missingItems.push('کد ملی ۱۰ رقمی');
  if (!abroad && formData.systemId.trim() === '') missingItems.push(terms.role === 'md' ? 'شماره نظام پزشکی' : 'شماره عضویت نظام روانشناسی');
  if (!abroad && formData.licenseId.trim() === '') missingItems.push(terms.role === 'md' ? 'شماره پروانه طبابت' : 'شماره پروانه اشتغال');
  if (formData.phone.trim() === '') missingItems.push(abroad ? 'شماره واتساپ' : 'شماره همراه');
  if (formData.email.trim() === '') missingItems.push('ایمیل');
  if (!abroad && formData.sheba.trim().length !== 24) missingItems.push('شماره شبا ۲۴ رقمی');
  if (formData.address.trim() === '') missingItems.push('نشانی قانونی');
  if (!gateway && signatureImage === null) missingItems.push(abroad ? 'عکس با برگه امضا و تاریخ' : 'تصویر امضا');
  if (!acceptedDiscipline) missingItems.push('تیک پذیرش آیین‌نامه انضباطی');

  const isFormValid = !submitted && missingItems.length === 0 && formData.signDate.trim() !== '';

  // تابع پرینت بومی مرورگر
  const handlePrint = () => {
    window.print();
  };





























  return (
    <div className="min-h-screen print:min-h-0 bg-[var(--pnh-bg)] print:bg-white py-4 sm:py-6 px-2.5 sm:px-4 md:px-8 print:p-0 text-[var(--pnh-text)] print:text-black dir-rtl select-text">
      
      {/* هدر بالایی و کنترل پنل - در پرینت پنهان می‌شود */}
      <div className="no-print max-w-[900px] mx-auto mb-4 sm:mb-6">
        <header className="flex flex-col md:flex-row justify-between items-center gap-4 bg-[var(--pnh-surface-elevated)] p-4 sm:p-6 rounded-[var(--pnh-radius-xl)] shadow-[var(--pnh-shadow-sm)] border border-[var(--pnh-border)]">
          <div className="flex items-center gap-3">
            <img src="/panah_logo_light.webp" alt="پناه" style={{ width: '37.25px', height: '57.8px' }} />
            <div>
              <p className="text-xs text-[var(--pnh-text-muted)] m-0">سامانه قراردادهای پلتفرم پناه - ویرایش تعاملی و نسخه PDF</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="px-3 py-1.5 bg-[var(--pnh-surface)] border border-[var(--pnh-border)] rounded-[var(--pnh-radius-md)] text-xs font-semibold text-[var(--pnh-text-muted)]">نسخه ۲.۰</div>
            <button
              onClick={handlePrint}
              className="flex items-center gap-2 bg-[var(--pnh-btn-bg)] hover:bg-[var(--pnh-btn-bg-hover)] text-[var(--pnh-btn-text)] font-bold py-2 px-4 rounded-[var(--pnh-radius-pill)] cursor-pointer shadow-[var(--pnh-shadow-sm)] transition-all hover:-translate-y-0.5 active:translate-y-0 text-xs min-h-10"
              id="print-btn-top"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>چاپ و خروجی PDF</span>
            </button>
          </div>
        </header>

        {/* دکمه باز و بسته کردن دستیار فرم */}
        <div className="flex justify-end mt-3 sm:mt-4">
          <button 
            onClick={() => setShowAssistant(!showAssistant)}
            className="flex items-center gap-1.5 text-xs font-semibold text-[var(--pnh-text-muted)] hover:text-[var(--pnh-primary-text)] bg-[var(--pnh-surface)] hover:bg-[var(--pnh-surface-elevated)] border border-[var(--pnh-border)] px-3.5 py-2 rounded-[var(--pnh-radius-pill)] cursor-pointer transition-colors"
          >
            {showAssistant ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>{showAssistant ? "پنهان کردن فرم مشخصات" : "نمایش فرم مشخصات"}</span>
          </button>
        </div>

        {/* پنل تکمیل مشخصات */}
        <AnimatePresence>
          {(
            <motion.div 
              hidden={!showAssistant}
              initial={{ opacity: 0, height: 0, marginTop: 0 }}
              animate={{ opacity: 1, height: 'auto', marginTop: 12 }}
              exit={{ opacity: 0, height: 0, marginTop: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <form id="contractForm" onSubmit={(e) => e.preventDefault()} className="bg-[var(--pnh-surface-elevated)] p-4 sm:p-6 rounded-[var(--pnh-radius-xl)] shadow-[var(--pnh-shadow-sm)] border border-[var(--pnh-border)]">
              <div className="no-print text-sm mb-3" role="status">{draftMessage||'پیش‌نویس تا ۷ روز ذخیره می‌شود و با بازگشت از درگاه از بین نمی‌رود.'} {!submitted&&<button type="button" className="underline cursor-pointer" onClick={async()=>{if(confirm('پیش‌نویس قرارداد پاک شود؟')){finished.current=true;await flushServerDraft({gender:'خانم/آقای',fatherName:'',address:'',systemId:hasLock&&prefill?.systemId&&terms.role!=='md'?prefill.systemId:'',licenseId:hasLock&&prefill?.licenseId&&terms.role!=='md'?prefill.licenseId:'',birthDate:'',acceptedDiscipline:false},true);clearDraft(draftKey);location.reload()}}}>پاک کردن پیش‌نویس</button>}</div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-2 border-b border-[var(--pnh-border)]">
                  <div className="flex items-center gap-2">
                    <User className="w-5 h-5 text-[var(--pnh-primary-strong)]" />
                    <h3 className="font-bold text-[var(--pnh-text)] text-sm">تکمیل مشخصات درمانگر</h3>
                  </div>
                </div>

                {/* فرم فیلدها */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 sm:gap-4">
                  <div>
                    <label className="block text-xs text-[var(--pnh-text-muted)] font-semibold mb-1">جنسیت</label>
                    <select
                      id="gender"
                      value={formData.gender}
                      onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                      className="w-full min-h-10 bg-[var(--pnh-surface)] border border-[var(--pnh-border)] text-[var(--pnh-text)] rounded-[var(--pnh-radius-md)] px-3 py-2 text-xs focus:outline-none focus:border-[var(--pnh-focus)] focus:ring-2 focus:ring-[var(--pnh-focus-ring)] font-semibold"
                    >
                      <option value="خانم/آقای">انتخاب جنسیت</option>
                      <option value="خانم">خانم</option>
                      <option value="آقا">آقا</option>
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs text-[var(--pnh-text-muted)] font-semibold mb-1">نام و نام خانوادگی درمانگر</label>
                    <input
                      id="full_name"
                      type="text"
                      placeholder="مثال: دکتر مریم سجادی"
                      value={formData.name}
                      readOnly={Boolean(lockIdentity && prefill?.name)}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className={`w-full min-h-10 border border-[var(--pnh-border)] text-[var(--pnh-text)] placeholder:text-[var(--pnh-text-subtle)] rounded-[var(--pnh-radius-md)] px-3 py-2 text-xs focus:outline-none focus:border-[var(--pnh-focus)] focus:ring-2 focus:ring-[var(--pnh-focus-ring)] font-semibold ${lockIdentity && prefill?.name ? 'bg-[var(--pnh-surface-muted)] cursor-not-allowed' : 'bg-[var(--pnh-surface)]'}`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[var(--pnh-text-muted)] font-semibold mb-1">نام پدر</label>
                    <input
                      type="text"
                      placeholder="مثال: امیرحسین"
                      id="father_name"
                      value={formData.fatherName}
                      onChange={(e) => setFormData({ ...formData, fatherName: e.target.value })}
                      className="w-full min-h-10 bg-[var(--pnh-surface)] border border-[var(--pnh-border)] text-[var(--pnh-text)] placeholder:text-[var(--pnh-text-subtle)] rounded-[var(--pnh-radius-md)] px-3 py-2 text-xs focus:outline-none focus:border-[var(--pnh-focus)] focus:ring-2 focus:ring-[var(--pnh-focus-ring)] font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[var(--pnh-text-muted)] font-semibold mb-1">کد ملی (۱۰ رقم){abroad&&' · اختیاری'}</label>
                    <input
                      id="national_id"
                      type="text"
                      maxLength={10}
                      placeholder="مثال: 0018947253"
                      value={formData.nationalId}
                      readOnly={Boolean(hasLock && prefill?.nationalId)}
                      onChange={(e) => setFormData({ ...formData, nationalId: sanitizeNumberInput(e.target.value) })}
                      className={`w-full min-h-10 border border-[var(--pnh-border)] text-[var(--pnh-text)] placeholder:text-[var(--pnh-text-subtle)] rounded-[var(--pnh-radius-md)] px-3 py-2 text-xs text-center tabular-nums focus:outline-none focus:border-[var(--pnh-focus)] focus:ring-2 focus:ring-[var(--pnh-focus-ring)] font-semibold ${hasLock && prefill?.nationalId ? 'bg-[var(--pnh-surface-muted)] cursor-not-allowed' : 'bg-[var(--pnh-surface)]'}`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[var(--pnh-text-muted)] font-semibold mb-1">{abroad?'شماره مجوز محلی (اختیاری)':terms.role==='md'?'شماره نظام پزشکی (بررسی دستی)':'شماره عضویت نظام روانشناسی'}</label>
                    <input
                      type="text"
                      placeholder={terms.role==='md'?'شماره نظام پزشکی':gateway?"فقط شماره عضویت ثبت‌شده در درخواست":"شماره عضویت"}
                      id="medical_id"
                      value={formData.systemId}
                      readOnly={Boolean(hasLock && prefill?.systemId && terms.role !== 'md')}
                      onChange={(e) => setFormData({ ...formData, systemId: e.target.value })}
                      className={`w-full min-h-10 border border-[var(--pnh-border)] text-[var(--pnh-text)] placeholder:text-[var(--pnh-text-subtle)] rounded-[var(--pnh-radius-md)] px-3 py-2 text-xs text-center focus:outline-none focus:border-[var(--pnh-focus)] focus:ring-2 focus:ring-[var(--pnh-focus-ring)] font-semibold ${hasLock && prefill?.systemId && terms.role !== 'md' ? 'bg-[var(--pnh-surface-muted)] cursor-not-allowed' : 'bg-[var(--pnh-surface)]'}`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[var(--pnh-text-muted)] font-semibold mb-1">{abroad?'شماره پروانه / لایسنس (اختیاری)':terms.role==='md'?'شماره پروانه طبابت':'شماره پروانه اشتغال'}</label>
                    <input
                      type="text"
                      placeholder={abroad?'اختیاری':terms.role==='md'?'شماره پروانه طبابت':'شماره پروانه اشتغال'}
                      id="license_id"
                      value={formData.licenseId}
                      readOnly={Boolean(hasLock && prefill?.licenseId && terms.role !== 'md')}
                      onChange={(e) => setFormData({ ...formData, licenseId: e.target.value })}
                      className={`w-full min-h-10 border border-[var(--pnh-border)] text-[var(--pnh-text)] placeholder:text-[var(--pnh-text-subtle)] rounded-[var(--pnh-radius-md)] px-3 py-2 text-xs text-center focus:outline-none focus:border-[var(--pnh-focus)] focus:ring-2 focus:ring-[var(--pnh-focus-ring)] font-semibold ${hasLock && prefill?.licenseId && terms.role !== 'md' ? 'bg-[var(--pnh-surface-muted)] cursor-not-allowed' : 'bg-[var(--pnh-surface)]'}`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[var(--pnh-text-muted)] font-semibold mb-1">{abroad?'واتساپ با کد کشور، مطابق درخواست':'شماره همراه'}</label>
                    <input
                      id="phone"
                      type="text"
                      placeholder={abroad?'+491234567890':'مثال: 09123456789'}
                      value={formData.phone}
                      readOnly={Boolean(lockIdentity && prefill?.phone)}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className={`w-full min-h-10 border border-[var(--pnh-border)] text-[var(--pnh-text)] placeholder:text-[var(--pnh-text-subtle)] rounded-[var(--pnh-radius-md)] px-3 py-2 text-xs text-center tabular-nums focus:outline-none focus:border-[var(--pnh-focus)] focus:ring-2 focus:ring-[var(--pnh-focus-ring)] font-semibold ${lockIdentity && prefill?.phone ? 'bg-[var(--pnh-surface-muted)] cursor-not-allowed' : 'bg-[var(--pnh-surface)]'}`}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs text-[var(--pnh-text-muted)] font-semibold mb-1">پست الکترونیکی (ایمیل)</label>
                    <input
                      id="email"
                      type="email"
                      placeholder="example@mail.com"
                      value={formData.email}
                      readOnly={Boolean(lockIdentity && prefill?.email)}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className={`w-full min-h-10 border border-[var(--pnh-border)] text-[var(--pnh-text)] placeholder:text-[var(--pnh-text-subtle)] rounded-[var(--pnh-radius-md)] px-3 py-2 text-xs focus:outline-none focus:border-[var(--pnh-focus)] focus:ring-2 focus:ring-[var(--pnh-focus-ring)] font-semibold ${lockIdentity && prefill?.email ? 'bg-[var(--pnh-surface-muted)] cursor-not-allowed' : 'bg-[var(--pnh-surface)]'}`}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs text-[var(--pnh-text-muted)] font-semibold mb-1">شماره شبا (بدون IR){abroad&&' · اختیاری'}</label>
                    <input
                      type="text"
                      maxLength={24}
                      placeholder="مثال: 540120000000001234567890"
                      id="sheba"
                      value={formData.sheba}
                      readOnly={Boolean(hasLock && prefill?.sheba)}
                      onChange={(e) => setFormData({ ...formData, sheba: sanitizeNumberInput(e.target.value) })}
                      className={`w-full min-h-10 border rounded-[var(--pnh-radius-md)] px-3 py-2 text-xs text-center tabular-nums placeholder:text-[var(--pnh-text-subtle)] focus:outline-none font-semibold ${
                        formData.sheba && formData.sheba.length !== 24
                          ? 'border-[var(--pnh-error)] text-[var(--pnh-error)] focus:border-[var(--pnh-error)] focus:ring-2 focus:ring-[var(--pnh-error-border)] bg-[var(--pnh-surface)]'
                          : hasLock && prefill?.sheba
                            ? 'border-[var(--pnh-border)] text-[var(--pnh-text)] bg-[var(--pnh-surface-muted)] cursor-not-allowed'
                            : 'border-[var(--pnh-border)] text-[var(--pnh-text)] focus:border-[var(--pnh-focus)] focus:ring-2 focus:ring-[var(--pnh-focus-ring)] bg-[var(--pnh-surface)]'
                      }`}
                    />
                    {formData.sheba && formData.sheba.length !== 24 && (
                      <p className="text-[11px] text-[var(--pnh-error)] mt-1 text-right">
                        شماره شبا باید دقیقاً ۲۴ رقم باشد (تعداد ارقام فعلی: {toPersianDigits(formData.sheba.length)})
                      </p>
                    )}
                  </div>
                  <div className="md:col-span-4">
                    <label className="block text-xs text-[var(--pnh-text-muted)] font-semibold mb-1">نشانی قانونی درمانگر برای مکاتبات</label>
                    <input
                      type="text"
                      placeholder="مثال: تهران، خیابان ولیعصر، بالاتر از میدان ونک، کوچه شریفی، پلاک ۱۲، واحد ۴"
                      id="address"
                      value={formData.address}
                      onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                      className="w-full min-h-10 bg-[var(--pnh-surface)] border border-[var(--pnh-border)] text-[var(--pnh-text)] placeholder:text-[var(--pnh-text-subtle)] rounded-[var(--pnh-radius-md)] px-3 py-2 text-xs focus:outline-none focus:border-[var(--pnh-focus)] focus:ring-2 focus:ring-[var(--pnh-focus-ring)] font-semibold"
                    />
                  </div>
                  <div className="md:col-span-2">
<div id="contract-term" data-manual={abroad?'yes':'no'} data-biometric={gateway==='verified'?'yes':'no'} data-version={terms.version} data-starts={terms.starts}>تاریخ امضا به وقت تهران · <bdi>{toPersianDigits(terms.start)}</bdi> تا <bdi>{toPersianDigits(terms.end)}</bdi></div>























































                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-[var(--pnh-border)] flex justify-end gap-3">
                  <button
                    type="button"
                    id="downloadPdfBtn"
                    style={{ display: 'none' }}
                    className="bg-[var(--pnh-btn-bg)] hover:bg-[var(--pnh-btn-bg-hover)] text-[var(--pnh-btn-text)] font-bold py-2.5 px-6 rounded-[var(--pnh-radius-pill)] shadow-[var(--pnh-shadow-sm)] transition-all text-xs cursor-pointer"
                  >
                    دانلود PDF
                  </button>
                </div>

              </form>
            </motion.div>
          )}
        </AnimatePresence>

        {/* کادر راهنمای چاپ کامل PDF */}
        <div className="mt-4 bg-[var(--pnh-surface-elevated)] rounded-[var(--pnh-radius-xl)] shadow-[var(--pnh-shadow-sm)] border border-[var(--pnh-border)] overflow-hidden">
          <button 
            onClick={() => setShowGuide(!showGuide)}
            className="w-full flex items-center justify-between p-4 font-bold text-[var(--pnh-text)] hover:bg-[var(--pnh-surface)] cursor-pointer transition-colors text-sm"
          >
            <div className="flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-[var(--pnh-primary-strong)]" />
              <span>💡 راهنمای تنظیم مرورگر برای دریافت PDF بدون نقص (بسیار مهم)</span>
            </div>
            {showGuide ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          
          <AnimatePresence>
            {showGuide && (
              <motion.div 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2 }}
              >
                <div className="px-5 pb-5 pt-1 text-xs text-[var(--pnh-text-muted)] border-t border-[var(--pnh-border)] space-y-2.5 leading-relaxed bg-[var(--pnh-surface)]">
                  <p className="m-0">
                    برای اینکه PDF خروجی شما کاملاً شبیه به نسخه طراحی شده باشد و پس‌زمینه‌ها، رنگ‌ها و حاشیه‌ها بدون به‌هم‌ریختگی پرینت شوند، پس از کلیک روی دکمه <strong>«چاپ و خروجی PDF»</strong>، تنظیمات زیر را در پنجره پرینت مرورگر خود بررسی کنید:
                  </p>
                  <ul className="list-decimal pr-5 space-y-1 text-[var(--pnh-text)] font-medium">
                    <li>گزینه <span className="text-[var(--pnh-primary-text)] font-semibold">Background graphics</span> (چاپ گرافیک پس‌زمینه) حتماً <strong>فعال (تیک‌دار)</strong> باشد.</li>
                    <li>گزینه <span className="text-[var(--pnh-primary-text)] font-semibold">Margins</span> (حاشیه‌ها) را روی حالت <strong>Default</strong> یا <strong>None</strong> بگذارید.</li>
                    <li>گزینه <span className="text-[var(--pnh-primary-text)] font-semibold">Headers and footers</span> (سربرگ و پاورقی مرورگر) را <strong>غیرفعال (بدون تیک)</strong> کنید تا آدرس وبسایت و تاریخ در حاشیه کاغذ چاپ نشوند.</li>
                    <li>گزینه <span className="text-[var(--pnh-primary-text)] font-semibold">Layout</span> روی حالت <strong>Portrait</strong> (عمودی) قرار داشته باشد.</li>
                  </ul>
                  <div className="p-2.5 bg-[var(--pnh-surface-elevated)] border border-[var(--pnh-border)] rounded-[var(--pnh-radius-md)] text-[var(--pnh-primary-text)] text-[11px] font-semibold flex items-center gap-2">
                    <Check className="w-4 h-4 shrink-0" />
                    <span>کدهای پرینت اختصاصی (Print CSS) ما به‌طور خودکار حاشیه‌ها را تراز کرده و مانع چسبیدن کلمات به لبه کاغذ می‌شوند.</span>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* =========================================
         برگه اصلی قرارداد (A4 Sheet Simulation)
         ========================================= */}
      <main className="print-container relative overflow-hidden max-w-[900px] mx-auto bg-[var(--pnh-surface-elevated)] print:bg-white p-4 sm:p-8 md:p-14 rounded-[var(--pnh-radius-2xl)] shadow-[var(--pnh-shadow-md)] border border-[var(--pnh-border)] print:border-0 print:shadow-none print:p-0">
        
        {/* واترمارک مدرن پناه در پس‌زمینه سند */}
        <div className="watermark" aria-hidden="true">PANAH</div>

        {/* عنوان سند */}
        <h1 className="relative z-10 text-center text-[var(--pnh-primary-text)] text-lg sm:text-xl md:text-2xl font-black pb-3.5 sm:pb-5 mb-6 sm:mb-8 border-b-2 border-[var(--pnh-border)] leading-snug sm:leading-normal">
          قرارداد همکاری حرفه‌ای درمانگر با پلتفرم پناه
        </h1>

        {/* =========================================
           بخش خلاصه قرارداد (ویژه‌ی مطالعه اجمالی)
           ========================================= */}
        <div className="page-break-inside-avoid summary-box bg-[var(--pnh-surface)] border-r-4 border-[var(--pnh-primary-strong)] p-3.5 sm:p-6 rounded-[var(--pnh-radius-lg)] mb-6 sm:mb-8 relative z-10">
          <h3 className="text-[var(--pnh-primary-text)] font-extrabold text-sm sm:text-base md:text-lg m-0 mb-2.5 sm:mb-3 flex items-center gap-2">
            <span>📑 خلاصه سریع قرارداد (برای مطالعه اجمالی)</span>
          </h3>
          <ul className="list-disc pr-4 sm:pr-5 space-y-1.5 sm:space-y-2 text-xs sm:text-sm text-[var(--pnh-text-muted)] leading-relaxed font-medium">
            <li><strong>موضوع:</strong> همکاری جهت ارائه خدمات مشاوره. پناه واسطه معرفی مراجع است و مسئولیت علمی و درمانی کاملاً با درمانگر است.</li>
            <li><strong>مدت زمان:</strong> یک سال شمسی از تاریخ امضای درمانگر. تسویه هر جلسه حداکثر ظرف ۳۰ روز کاری از زمان ارائه مشاوره انجام می‌شود.</li>
            <li><strong>امور مالی:</strong> کسر ۲۲٪ کمیسیون پناه از مبلغ هر جلسه.</li>
            <li><strong>بستر برگزاری:</strong> تأمین محل کلینیک، لینک آنلاین یا خط تلفن بر عهده خود درمانگر است.</li>
            <li><strong>تعهدات کلیدی:</strong> حفظ محرمانگی کامل اطلاعات مراجعین، رعایت اخلاق حرفه‌ای، و اطلاع‌رسانی عدم حضور از ۴۸ ساعت قبل.</li>
            <li><strong>عدم دور زدن پلتفرم (بسیار مهم):</strong> درمانگر حق ندارد مراجعین پناه را خارج از پلتفرم پذیرش کند یا هزینه را مستقیماً دریافت نماید (محدودیت تا ۱۲ ماه پس از آخرین جلسه).</li>
            <li><strong>فسخ:</strong> با اعلام کتبی ۳۰ روزه توسط درمانگر امکان‌پذیر است. پناه در صورت تخلف (جعل مدرک، دور زدن پلتفرم و...) حق فسخ یکطرفه دارد.</li>
          </ul>
        </div>

        {/* =========================================
           بخش معرفی طرفین قرارداد
           ========================================= */}
        <div className="page-break-inside-avoid parties-box flex flex-col md:flex-row justify-between gap-4 sm:gap-6 bg-[var(--pnh-surface)] p-3.5 sm:p-6 rounded-[var(--pnh-radius-lg)] border border-[var(--pnh-border)] shadow-[var(--pnh-shadow-sm)] mb-6 sm:mb-8 relative z-10">
          
          {/* طرف اول */}
          <div className="w-full md:w-1/2 space-y-1.5 sm:space-y-2 text-xs sm:text-sm">
            <h3 className="text-[var(--pnh-primary-text)] font-extrabold text-sm sm:text-base pb-1 border-b border-[var(--pnh-border)] mb-2 sm:mb-3 flex items-center gap-1.5">
              <span className="w-1.5 h-4 bg-[var(--pnh-primary-strong)] rounded-sm"></span>
              <span>طرف اول: پلتفرم پناه</span>
            </h3>
            <p className="m-0 text-[var(--pnh-text-muted)] font-medium">به نمایندگی آقای: <strong className="text-[var(--pnh-text)]">سینا هاشمی</strong></p>
            <p className="m-0 text-[var(--pnh-text-muted)] font-medium tabular-nums">شماره ملی: <strong className="text-[var(--pnh-text)]">0110597397</strong></p>
            <p className="m-0 text-[var(--pnh-text-muted)] font-medium tabular-nums">شماره تماس: <strong className="text-[var(--pnh-text)]">09197567322</strong></p>
<p>نشانی وب‌سایت پناه: <bdi>https://panahpsych.ir</bdi></p><p>نشانی قانونی پناه: {terms.postal}</p>
          </div>

          {/* طرف دوم (درمانگر با فیلدهای تعاملی) */}
          <div className="w-full md:w-1/2 space-y-1.5 sm:space-y-2 text-xs sm:text-sm relative z-10">
            <h3 className="text-[var(--pnh-primary-text)] font-extrabold text-sm sm:text-base pb-1 border-b border-[var(--pnh-border)] mb-2 sm:mb-3 flex items-center gap-1.5">
              <span className="w-1.5 h-4 bg-[var(--pnh-primary-strong)] rounded-sm"></span>
              <span>طرف دوم: درمانگر</span>
            </h3>
            
            <div className="flex flex-wrap items-center gap-1 leading-7 sm:leading-8">
              <span className="text-[var(--pnh-text-muted)] font-medium">
                {formData.gender === 'خانم' ? 'خانم' : (formData.gender === 'آقای' || formData.gender === 'آقا') ? 'آقای' : 'خانم/آقای'}:
              </span>
              <span className="inline-block font-bold text-[var(--pnh-text)] border-b border-dashed border-[var(--pnh-border-strong)] pb-0.5 text-center min-w-[120px] max-w-full break-words px-1 bg-[var(--pnh-surface-elevated)] rounded">
                {formData.name || "............................"}
              </span>
              
              <span className="text-[var(--pnh-text-muted)] font-medium mr-1">فرزند:</span>
              <span className="inline-block font-bold text-[var(--pnh-text)] border-b border-dashed border-[var(--pnh-border-strong)] pb-0.5 text-center min-w-[80px] max-w-full break-words px-1 bg-[var(--pnh-surface-elevated)] rounded">
                {formData.fatherName || "................"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1 leading-7 sm:leading-8">
              <span className="text-[var(--pnh-text-muted)] font-medium">شماره ملی:</span>
              <span className="inline-block font-bold text-[var(--pnh-text)] tabular-nums border-b border-dashed border-[var(--pnh-border-strong)] pb-0.5 text-center min-w-[100px] max-w-full break-all px-1 bg-[var(--pnh-surface-elevated)] rounded">
                {formData.nationalId || "........................"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1 leading-7 sm:leading-8">
              <span className="text-[var(--pnh-text-muted)] font-medium">{abroad?'شماره مجوز محلی:':terms.role==='md'?'شماره نظام پزشکی:':'شماره عضویت نظام روانشناسی:'}</span>
              <span className="inline-block font-bold text-[var(--pnh-text)] tabular-nums border-b border-dashed border-[var(--pnh-border-strong)] pb-0.5 text-center min-w-[100px] max-w-full break-all px-1 bg-[var(--pnh-surface-elevated)] rounded">
                {formData.systemId || "........................"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1 leading-7 sm:leading-8">
              <span className="text-[var(--pnh-text-muted)] font-medium">{terms.role==='md'?'شماره پروانه طبابت:':'شماره پروانه اشتغال:'}</span>
              <span className="inline-block font-bold text-[var(--pnh-text)] tabular-nums border-b border-dashed border-[var(--pnh-border-strong)] pb-0.5 text-center min-w-[100px] max-w-full break-all px-1 bg-[var(--pnh-surface-elevated)] rounded">
                {formData.licenseId || "........................"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1 leading-7 sm:leading-8">
              <span className="text-[var(--pnh-text-muted)] font-medium">شماره همراه:</span>
              <span className="inline-block font-bold text-[var(--pnh-text)] tabular-nums border-b border-dashed border-[var(--pnh-border-strong)] pb-0.5 text-center min-w-[100px] max-w-full break-all px-1 bg-[var(--pnh-surface-elevated)] rounded">
                {formData.phone || "........................"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1 leading-7 sm:leading-8">
              <span className="text-[var(--pnh-text-muted)] font-medium">شماره شبا:</span>
              <span className="font-bold text-[var(--pnh-text)] tabular-nums mr-0.5">IR</span>
              <span className="inline-block font-bold text-[var(--pnh-text)] tabular-nums border-b border-dashed border-[var(--pnh-border-strong)] pb-0.5 text-center min-w-[130px] max-w-full break-all px-1 bg-[var(--pnh-surface-elevated)] rounded text-xs sm:text-sm">
                {formData.sheba || "........................................"}
              </span>
            </div>
          </div>
        </div>

        {/* فیلد آدرس با نمایش خودکار */}
        <div className="page-break-inside-avoid bg-[var(--pnh-surface)] p-3.5 sm:p-4 rounded-[var(--pnh-radius-lg)] border border-[var(--pnh-border)] mb-6 sm:mb-8 text-xs sm:text-sm relative z-10">
          <div className="flex flex-col md:flex-row items-start md:items-center gap-1.5 sm:gap-2 leading-7 sm:leading-8">
            <span className="text-[var(--pnh-text-muted)] font-bold shrink-0">نشانی قانونی درمانگر:</span>
            <span className="inline-block font-semibold text-[var(--pnh-text)] border-b border-dashed border-[var(--pnh-border-strong)] pb-1 text-right w-full min-h-[24px] px-1 bg-[var(--pnh-surface-elevated)] rounded break-all text-xs sm:text-sm">
              {formData.address || "................................................................................................................................................................................"}
            </span>
          </div>
        </div>

        {/* =========================================
           متن اصلی قرارداد (ماده‌ها)
           ========================================= */}
        <div className="space-y-4 sm:space-y-6 text-xs sm:text-sm md:text-base text-[var(--pnh-text)] leading-relaxed">
          
          <section className="article">
            <h2 className="text-[var(--pnh-primary-text)] font-extrabold text-sm sm:text-base md:text-lg border-b border-[var(--pnh-border)] pb-1 mb-1.5 sm:mb-2">ماده ۱ - موضوع قرارداد</h2>
            <p className="text-right sm:text-justify m-0 leading-relaxed">
              موضوع این قرارداد عبارت است از همکاری درمانگر با پلتفرم پناه به منظور ارائه خدمات مشاوره و روان‌درمانی به مراجعانی که از طریق پلتفرم پناه معرفی می‌شوند.
              پناه صرفاً نقش واسطه معرفی و مدیریت فرآیند دریافت و پرداخت هزینه خدمات را بر عهده دارد و مسئول ارائه خدمات درمانی نمی‌باشد.
              تمام مسئولیت علمی، درمانی، اخلاقی و حرفه‌ای جلسات بر عهده درمانگر است.
            </p>
          </section>

          <section className="article">
            <h2 className="text-[var(--pnh-primary-text)] font-extrabold text-sm sm:text-base md:text-lg border-b border-[var(--pnh-border)] pb-1 mb-1.5 sm:mb-2">ماده ۲ - مدت قرارداد</h2>
            <p className="text-right sm:text-justify m-0 leading-relaxed">
مدت این قرارداد یک سال شمسی است. قرارداد از تاریخ امضای درمانگر، <bdi>{toPersianDigits(terms.start)}</bdi>، آغاز می‌شود و در تاریخ <bdi>{toPersianDigits(terms.end)}</bdi> به پایان می‌رسد.
<br/>با پایان مدت قرارداد، رابطه کاری طرفین منحل می‌شود و پناه تعهدی به ادامه همکاری با درمانگر ندارد.
<br/>مدت قرارداد با توافق کتبی طرفین قابل تمدید است.
            </p>
          </section>

          <section className="article">
            <h2 className="text-[var(--pnh-primary-text)] font-extrabold text-sm sm:text-base md:text-lg border-b border-[var(--pnh-border)] pb-1 mb-1.5 sm:mb-2">ماده ۳ - نحوه همکاری</h2>
            <ul className="list-disc pr-4 sm:pr-5 space-y-1 sm:space-y-1.5 text-right sm:text-justify">
              <li>درمانگر متعهد می‌شود خدمات مشاوره حضوری، آنلاین یا تلفنی را مطابق اطلاعات اعلام‌شده به پناه ارائه نماید.</li>
              <li>پناه متعهد می‌شود مراجعان را حداکثر بر اساس ظرفیت اعلامی درمانگر معرفی نماید.</li>
              <li>درمانگر مختار است زمان‌های قابل رزرو خود را اعلام نماید.</li>
              <li>درمانگر موظف است در صورت تغییر ساعات کاری یا عدم امکان پذیرش مراجع، مراتب را حداقل ۴۸ ساعت قبل به پناه اطلاع دهد.</li>
            </ul>
          </section>

          <section className="article">
            <h2 className="text-[var(--pnh-primary-text)] font-extrabold text-sm sm:text-base md:text-lg border-b border-[var(--pnh-border)] pb-1 mb-1.5 sm:mb-2">ماده ۴ - نحوه دریافت هزینه خدمات</h2>
            <p className="text-right sm:text-justify m-0 leading-relaxed">
              کلیه پرداخت‌های مراجعان صرفاً به حساب معرفی‌شده از سوی پناه انجام می‌شود.
              درمانگر مجاز به دریافت مستقیم وجه از مراجع معرفی‌شده توسط پناه نمی‌باشد مگر با موافقت کتبی پناه.
              پناه متعهد است پس از کسر کسورات قانونی و کمیسیون توافق‌شده، سهم درمانگر را مطابق این قرارداد پرداخت نماید.
            </p>
          </section>

          <section className="article">
            <h2 className="text-[var(--pnh-primary-text)] font-extrabold text-sm sm:text-base md:text-lg border-b border-[var(--pnh-border)] pb-1 mb-1.5 sm:mb-2">ماده ۵ - کمیسیون همکاری</h2>
            <p className="text-right sm:text-justify m-0 leading-relaxed">
              حق‌الزحمه پناه بابت هر جلسه مشاوره معادل <strong>۲۲ درصد</strong> مبلغ اعلامی به مراجع می‌باشد.
              این مبلغ پیش از تسویه با درمانگر کسر خواهد شد.
            </p>
          </section>

          <section className="article">
            <h2 className="text-[var(--pnh-primary-text)] font-extrabold text-sm sm:text-base md:text-lg border-b border-[var(--pnh-border)] pb-1 mb-1.5 sm:mb-2">ماده ۶ - نحوه تسویه حساب</h2>
            <p className="text-right sm:text-justify m-0 leading-relaxed">
پرداخت بابت هر جلسه صرفاً به شماره شبای اعلام‌شده توسط درمانگر و حداکثر ظرف ۳۰ روز کاری از زمان ارائه مشاوره توسط درمانگر انجام می‌شود.
              در صورت اشتباه بودن اطلاعات بانکی، مسئولیتی متوجه پناه نخواهد بود.
            </p>
          </section>

          <section className="article">
            <h2 className="text-[var(--pnh-primary-text)] font-extrabold text-sm sm:text-base md:text-lg border-b border-[var(--pnh-border)] pb-1 mb-1.5 sm:mb-2">ماده ۷ - محل و بستر ارائه خدمات</h2>
            <p className="text-right sm:text-justify m-0 leading-relaxed">
              پناه هیچ‌گونه تعهدی نسبت به تأمین موارد زیر ندارد و این موارد بر عهده درمانگر خواهد بود:
            </p>
            <ul className="list-disc pr-4 sm:pr-5 space-y-1 text-right sm:text-justify mt-1.5">
              <li>محل برگزاری جلسات حضوری</li>
              <li>سامانه برگزاری جلسات آنلاین</li>
              <li>خط تلفن جلسات تلفنی</li>
            </ul>
            <p className="text-right sm:text-justify m-0 mt-2 leading-relaxed">
              درمانگر موظف است امکانات لازم برای ارائه خدمات با کیفیت مناسب را فراهم نماید.
            </p>
          </section>

          <section className="article">
            <h2 className="text-[var(--pnh-primary-text)] font-extrabold text-sm sm:text-base md:text-lg border-b border-[var(--pnh-border)] pb-1 mb-1.5 sm:mb-2">ماده ۸ - مدارک درمانگر</h2>
            <p className="text-right sm:text-justify m-0 leading-relaxed">
              درمانگر اظهار می‌نماید که کلیه مدارک ارائه‌شده به پناه صحیح، معتبر و قانونی است.
              مسئولیت هرگونه جعل، ارائه اطلاعات خلاف واقع یا استفاده از مدارک فاقد اعتبار بر عهده درمانگر خواهد بود.
              در صورت احراز هرگونه مغایرت، پناه حق فسخ فوری قرارداد را خواهد داشت.
            </p>
          </section>

          <section className="article">
            <h2 className="text-[var(--pnh-primary-text)] font-extrabold text-sm sm:text-base md:text-lg border-b border-[var(--pnh-border)] pb-1 mb-1.5 sm:mb-2">ماده ۹ - تعهدات درمانگر</h2>
            <ul className="list-decimal pr-4 sm:pr-5 space-y-1.5 text-right sm:text-justify font-medium">
              <li>۹-۱. خدمات مشاوره و روان‌درمانی را مطابق اصول علمی، اخلاق حرفه‌ای و قوانین جاری کشور ارائه نماید.</li>
              <li>۹-۲. در برخورد با مراجعان، احترام، بی‌طرفی، رازداری و شأن حرفه‌ای را رعایت کند.</li>
              <li>۹-۳. از هرگونه رفتار توهین‌آمیز، تبعیض‌آمیز، تحقیرکننده یا خارج از چارچوب حرفه‌ای خودداری نماید.</li>
              <li>۹-۴. اطلاعات مربوط به زمان‌بندی جلسات، هزینه‌ها و شرایط همکاری را بدون هماهنگی با پناه به مراجع تغییر ندهد.</li>
              <li>۹-۵. در صورت عدم امکان برگزاری جلسه، در اولین فرصت ممکن موضوع را به پناه و مراجع اطلاع دهد.</li>
              <li>۹-۶. اطلاعات تماس و مدارک حرفه‌ای خود را همواره به‌روز نگه دارد.</li>
              <li>۹-۷. در صورت تعلیق یا لغو پروانه فعالیت، مراتب را حداکثر ظرف ۷۲ ساعت به پناه اطلاع دهد.</li>
            </ul>
          </section>

          <section className="article">
            <h2 className="text-[var(--pnh-primary-text)] font-extrabold text-sm sm:text-base md:text-lg border-b border-[var(--pnh-border)] pb-1 mb-1.5 sm:mb-2">ماده ۱۰ - محرمانگی اطلاعات</h2>
            <p className="text-right sm:text-justify m-0 leading-relaxed">
              درمانگر متعهد است تمامی اطلاعات مربوط به مراجعان را محرمانه تلقی نماید.
              این اطلاعات شامل موارد زیر است اما محدود به آن نیست:
              اطلاعات هویتی، شماره تماس، آدرس، سوابق درمان، فایل‌های صوتی، تصاویر، پیام‌ها، اسناد پزشکی و هرگونه اطلاعات شخصی.
              درمانگر حق ندارد بدون مجوز قانونی یا رضایت مراجع، هیچ‌یک از اطلاعات فوق را منتشر، منتقل یا در اختیار شخص ثالث قرار دهد.
              این تعهد حتی پس از پایان همکاری نیز پابرجا خواهد بود.
            </p>
          </section>

          <section className="article page-break-inside-avoid">
            <h2 className="text-[var(--pnh-primary-text)] font-extrabold text-sm sm:text-base md:text-lg border-b border-[var(--pnh-border)] pb-1 mb-1.5 sm:mb-2">ماده ۱۱ - عدم دور زدن پلتفرم (مهم)</h2>
            <p className="text-right sm:text-justify m-0 leading-relaxed">
              درمانگر متعهد می‌شود مراجعانی را که از طریق پناه معرفی شده‌اند، خارج از بستر همکاری با پناه پذیرش ننماید.
              درمانگر حق ندارد:
            </p>
            <ul className="list-disc pr-4 sm:pr-5 space-y-1 mt-1.5 text-right sm:text-justify">
              <li>شماره شخصی خود را برای هماهنگی جلسات خارج از فرآیند تعیین‌شده توسط پناه در اختیار مراجع قرار دهد، مگر در چارچوبی که پناه برای برگزاری جلسات تعیین کرده باشد.</li>
              <li>پرداخت هزینه جلسات را مستقیماً از مراجع دریافت نماید.</li>
              <li>مراجع را به ادامه جلسات خارج از همکاری با پناه دعوت کند.</li>
            </ul>
            <p className="text-right sm:text-justify m-0 mt-2 leading-relaxed">
              این محدودیت تا <strong>۱۲ ماه پس از آخرین جلسه</strong> مراجع با درمانگر برقرار خواهد بود.
              در صورت اثبات تخلف، پناه حق فسخ قرارداد و مطالبه خسارت وارده را خواهد داشت.
            </p>
          </section>

          <section className="article">
            <h2 className="text-[var(--pnh-primary-text)] font-extrabold text-sm sm:text-base md:text-lg border-b border-[var(--pnh-border)] pb-1 mb-1.5 sm:mb-2">ماده ۱۲ - کیفیت خدمات</h2>
            <p className="text-right sm:text-justify m-0 leading-relaxed">
              پناه با هدف حفظ کیفیت خدمات، عملکرد درمانگران را به صورت مستمر ارزیابی می‌نماید.
              این ارزیابی می‌تواند بر اساس مواردی چون: میزان رضایت مراجعان، تعداد شکایات ثبت‌شده، رعایت اصول اخلاق حرفه‌ای، پایبندی به زمان جلسات، کیفیت پاسخگویی و همکاری با تیم پشتیبانی انجام شود.
              در صورت مشاهده افت محسوس کیفیت یا تخلفات حرفه‌ای، پناه می‌تواند اقدامات لازم از جمله تذکر، تعلیق یا قطع همکاری را مطابق ماده ۱۴ اعمال نماید.
            </p>
          </section>

          <section className="article">
            <h2 className="text-[var(--pnh-primary-text)] font-extrabold text-sm sm:text-base md:text-lg border-b border-[var(--pnh-border)] pb-1 mb-1.5 sm:mb-2">ماده ۱۳ - رسیدگی به شکایات</h2>
            <p className="text-right sm:text-justify m-0 leading-relaxed">
              در صورت ثبت شکایت از سوی مراجع، پناه موضوع را بررسی خواهد کرد.
              درمانگر موظف است ظرف حداکثر ۵ روز کاری توضیحات خود را ارائه نماید.
              پناه پس از بررسی مستندات و در صورت لزوم اخذ توضیحات از طرفین، تصمیم مقتضی را اتخاذ خواهد نمود.
            </p>
          </section>

          <section className="article">
            <h2 className="text-[var(--pnh-primary-text)] font-extrabold text-sm sm:text-base md:text-lg border-b border-[var(--pnh-border)] pb-1 mb-1.5 sm:mb-2">ماده ۱۴ - تخلفات</h2>
            <p className="text-right sm:text-justify m-0 leading-relaxed">
              تخلفاتی نظیر دریافت وجه خارج از پلتفرم، تلاش برای انتقال مراجع از پلتفرم، ارائه اطلاعات نادرست درباره مدارک یا سوابق، غیبت بدون اطلاع قبلی در جلسات، تأخیر مکرر، رفتار غیرحرفه‌ای با مراجع، نقض محرمانگی اطلاعات، تبلیغات شخصی برای جذب مراجعان پناه خارج از چارچوب همکاری، استفاده از الفاظ توهین‌آمیز، هرگونه تبعیض بر اساس جنسیت، قومیت، مذهب، معلولیت، درخواست هرگونه وجه اضافی از مراجع بدون اطلاع و تأیید پناه، انتشار اطلاعات یا محتوای مربوط به جلسات بدون مجوز قانونی یا رضایت معتبر تخلف محسوب می‌شوند.
            </p>
            <h2 className="text-[var(--pnh-primary-text)] font-extrabold text-sm sm:text-base md:text-lg border-b border-[var(--pnh-border)] pb-1 mb-1.5 sm:mb-2">ماده ۱۵ - ضمانت اجرا</h2>
            <p className="text-right sm:text-justify m-0 mt-2 leading-relaxed">
              در صورت وقوع تخلف، پناه می‌تواند اقدامات زیر را اعمال نماید:
              تذکر شفاهی، اخطار کتبی، تعلیق موقت همکاری، کسر مطالبات در حدودی که مطابق قانون و قرارداد قابل اعمال باشد و در صورت وجود خسارت مستند، فسخ قرارداد و مطالبه خسارات واردشده در صورت وجود مستندات و مطابق قوانین حاکم.
            </p>
          </section>

          <section className="article">
            <h2 className="text-[var(--pnh-primary-text)] font-extrabold text-sm sm:text-base md:text-lg border-b border-[var(--pnh-border)] pb-1 mb-1.5 sm:mb-2">ماده ۱۶ - فسخ قرارداد</h2>
            <p className="text-right sm:text-justify m-0 leading-relaxed">
              پناه می‌تواند در مواردی چون: اثبات جعل مدارک، نقض محرمانگی اطلاعات، دریافت وجه خارج از پلتفرم، رفتار غیراخلاقی یا غیرحرفه‌ای، ارائه خدمات با کیفیت نامناسب پس از تذکر و فرصت اصلاح، صدور رأی قطعی مراجع ذیصلاح مبنی بر محرومیت از فعالیت حرفه‌ای، یا هرگونه اقدامی که به اعتبار پلتفرم آسیب جدی وارد نماید قرارداد را یکطرفه فسخ نماید.
              درمانگر نیز می‌تواند با اعلام کتبی حداقل ۳۰ روز قبل، قرارداد را فسخ نماید.
            </p>
          </section>

          <section className="article">
            <h2 className="text-[var(--pnh-primary-text)] font-extrabold text-sm sm:text-base md:text-lg border-b border-[var(--pnh-border)] pb-1 mb-1.5 sm:mb-2">ماده ۱۷ - مسئولیت‌های پناه</h2>
            <ul className="list-disc pr-4 sm:pr-5 space-y-1 text-right sm:text-justify">
              <li>پناه متعهد می‌شود مراجعان را بر اساس ظرفیت و تخصص اعلام‌شده توسط درمانگر معرفی نماید.</li>
              <li>پناه مسئولیتی در قبال نتایج درمانی، تشخیص‌های بالینی یا تصمیمات حرفه‌ای درمانگر نخواهد داشت.</li>
              <li>پناه تضمین نمی‌کند که تعداد مشخصی مراجع در هر بازه زمانی به درمانگر معرفی شود. میزان مراجع به عواملی از جمله تقاضای بازار، تخصص، تعرفه و امتیاز درمانگر بستگی دارد.</li>
              <li>پناه موظف است اطلاعات مالی و گزارش‌های مربوط به تسویه حساب را به صورت شفاف و به موقع در اختیار درمانگر قرار دهد.</li>
              <li>پناه متعهد است اطلاعات درمانگر را محرمانه نگه دارد و صرفاً برای اهداف مرتبط با همکاری از آن استفاده نماید.</li>
            </ul>
          </section>

<section className="article">            <h2 className="text-[var(--pnh-primary-text)] font-extrabold text-sm sm:text-base md:text-lg border-b border-[var(--pnh-border)] pb-1 mb-1.5 sm:mb-2">ماده ۱۸ - مالکیت داده‌ها</h2><p className="text-right leading-relaxed"> کلیه اطلاعات مراجعانی که از طریق پلتفرم معرفی می‌شوند متعلق به پناه است. درمانگر حق ذخیره شماره مراجعین یا استفاده از این اطلاعات برای مقاصد شخصی/تبلیغاتی را ندارد.</p></section>
<section className="article">            <h2 className="text-[var(--pnh-primary-text)] font-extrabold text-sm sm:text-base md:text-lg border-b border-[var(--pnh-border)] pb-1 mb-1.5 sm:mb-2">ماده ۱۹ - فورس ماژور یا قوه قاهره</h2><p className="text-right leading-relaxed">در صورت وقوع حادثه‌ای خارجی، غیرقابل دفع و غیرقابل پیش‌بینی، از قبیل بلایای طبیعی یا قطع سراسری اینترنت، که مانع اجرای قرارداد شود، قرارداد تا رفع مانع معلق می‌شود و پس از رفع آن ادامه می‌یابد. چنانچه مدت تعلیق از ۶۰ روز بیشتر شود، پناه حق فسخ قرارداد را خواهد داشت.<br/>متعهدی که به قوه قاهره استناد می‌کند باید حداکثر ظرف ۷ روز از زمان وقوع حادثه، مراتب را به‌صورت کتبی به طرف مقابل اطلاع دهد. در غیر این صورت، ادعای بعدی وی عذر موجه محسوب نمی‌شود و رافع مسئولیت او در پرداخت خسارت نخواهد بود.</p></section>
<section className="article">            <h2 className="text-[var(--pnh-primary-text)] font-extrabold text-sm sm:text-base md:text-lg border-b border-[var(--pnh-border)] pb-1 mb-1.5 sm:mb-2">ماده ۲۰ - حل اختلاف</h2><p className="text-right leading-relaxed"> در صورت بروز هرگونه اختلاف، طرفین ابتدا تلاش خواهند کرد ظرف مدت ۳۰ روز از طریق مذاکره مستقیم به راه‌حل توافقی دست یابند. در غیر این صورت اختلاف به داور مرضی‌الطرفین (وکیل دادگستری با تجربه) ارجاع می‌شود.</p></section>
<section className="article">            <h2 className="text-[var(--pnh-primary-text)] font-extrabold text-sm sm:text-base md:text-lg border-b border-[var(--pnh-border)] pb-1 mb-1.5 sm:mb-2">ماده ۲۱ - تغییرات قرارداد</h2><p className="text-right leading-relaxed"> هرگونه تغییر صرفاً با موافقت کتبی طرفین و الحاقیه معتبر است. پناه می‌تواند آیین‌نامه‌ها را با اطلاع ۱۵ روزه قبلی اصلاح کند.</p></section>
<section className="article">            <h2 className="text-[var(--pnh-primary-text)] font-extrabold text-sm sm:text-base md:text-lg border-b border-[var(--pnh-border)] pb-1 mb-1.5 sm:mb-2">ماده ۲۲ - انتقال قرارداد</h2><p className="text-right leading-relaxed"> انتقال قرارداد به شخص ثالث توسط درمانگر ممنوع است. پناه مجاز به انتقال حقوق در صورت فروش یا واگذاری مالکیت پلتفرم می‌باشد.</p></section>
<section className="article">            <h2 className="text-[var(--pnh-primary-text)] font-extrabold text-sm sm:text-base md:text-lg border-b border-[var(--pnh-border)] pb-1 mb-1.5 sm:mb-2">ماده ۲۳ - اقامتگاه قانونی</h2><p className="text-right leading-relaxed">اقامتگاه قانونی طرفین همان نشانی‌های اعلام‌شده در صدر قرارداد است. کلیه مکاتبات بین طرفین و مکاتبات سایر مراجع به نشانی‌های مذکور انجام می‌شود.</p></section>
<section className="article">            <h2 className="text-[var(--pnh-primary-text)] font-extrabold text-sm sm:text-base md:text-lg border-b border-[var(--pnh-border)] pb-1 mb-1.5 sm:mb-2">ماده ۲۴ - ابلاغ</h2><p className="text-right leading-relaxed">ابلاغ می‌تواند به‌صورت کاغذی، الکترونیکی، پیامک یا اظهارنامه انجام شود.</p></section>
<section className="article">            <h2 className="text-[var(--pnh-primary-text)] font-extrabold text-sm sm:text-base md:text-lg border-b border-[var(--pnh-border)] pb-1 mb-1.5 sm:mb-2">ماده ۲۵ - نسخ قرارداد و پیوست‌ها</h2><p className="text-right leading-relaxed">این قرارداد در ۲۵ ماده و ۵ پیوست در دو نسخه در شهر تهران منعقد گردید و هر دو نسخه حکم واحد دارند.<br/>پیوست ۱. تصویر کارت ملی درمانگر<br/>پیوست ۲. تصویر پروانه فعالیت درمانگر<br/>پیوست ۳. رزومه درمانگر<br/>پیوست ۴. <a className="underline" href="/discipline.html" target="_blank" rel="noopener noreferrer">آیین‌نامه انضباطی درمانگران پناه</a><br/>پیوست ۵. تصویر امضای درمانگر</p></section>











        </div>

        {/* =========================================
           بخش تاییدیه و امضای انتهای قرارداد
           ========================================= */}
        <div className="page-break-inside-avoid confirmation bg-[var(--pnh-surface)] border border-[var(--pnh-border)] p-3.5 sm:p-6 rounded-[var(--pnh-radius-lg)] mt-6 sm:mt-10 relative z-10">
          <h3 className="text-[var(--pnh-primary-text)] font-extrabold text-sm sm:text-base md:text-lg m-0 mb-2.5 sm:mb-3 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 sm:w-5 sm:h-5 text-[var(--pnh-primary-strong)] shrink-0" />
            <span>تأییدیه درمانگر</span>
          </h3>
          <p className="text-right sm:text-justify text-[var(--pnh-text)] m-0 leading-relaxed font-semibold text-xs sm:text-sm">
            اینجانب{" "}
            <span className="inline-block font-bold text-[var(--pnh-text)] border-b border-dashed border-[var(--pnh-border-strong)] pb-0.5 text-center min-w-[100px] max-w-full break-words px-1 bg-[var(--pnh-surface-elevated)] rounded">
              {formData.name || "........................"}
            </span>{" "}
            با کد ملی{" "}
            <span className="inline-block font-bold text-[var(--pnh-text)] tabular-nums border-b border-dashed border-[var(--pnh-border-strong)] pb-0.5 text-center min-w-[100px] max-w-full break-all px-1 bg-[var(--pnh-surface-elevated)] rounded">
              {formData.nationalId || "........................"}
            </span>{" "}
            در تاریخ{" "}
            <span className="inline-block font-bold text-[var(--pnh-text)] tabular-nums border-b border-dashed border-[var(--pnh-border-strong)] pb-0.5 text-center min-w-[90px] max-w-full break-all px-1 bg-[var(--pnh-surface-elevated)] rounded">
              {formData.signDate || "........................"}
            </span>{" "}
            تأیید می‌نمایم که:
          </p>
          <ol className="list-decimal pr-4 sm:pr-5 mt-2.5 sm:mt-3 space-y-1 sm:space-y-1.5 text-xs sm:text-sm text-[var(--pnh-text-muted)] leading-relaxed font-medium">
            <li>تمامی مفاد این قرارداد را مطالعه و درک کرده‌ام.</li>
            <li>فرصت کافی برای مطالعه و مشورت داشته‌ام.</li>
            <li>هیچ اجبار یا فشاری برای امضای این قرارداد اعمال نشده است.</li>
            <li>اطلاعات ارائه شده توسط من صحیح و واقعی است.</li>
            <li>مدارک پیوست (کارت ملی، پروانه، رزومه) متعلق به اینجانب و معتبر است.</li>
          </ol>
        </div>

        {/* پذیرش آیین‌نامه انضباطی */}
        <div className="page-break-inside-avoid my-6 sm:my-8 flex justify-center items-center gap-3 no-print px-1">
          <label className="flex items-center gap-2.5 sm:gap-3 cursor-pointer select-none bg-[var(--pnh-surface)] border border-[var(--pnh-border)] hover:border-[var(--pnh-primary-strong)] hover:bg-[var(--pnh-surface-elevated)] py-2.5 px-3.5 sm:py-3 sm:px-6 rounded-[var(--pnh-radius-lg)] transition-all shadow-[var(--pnh-shadow-sm)] max-w-full">
            <input
              type="checkbox"
              checked={acceptedDiscipline}
              onChange={(e) => setAcceptedDiscipline(e.target.checked)}
              className="w-4 h-4 sm:w-5 sm:h-5 text-[var(--pnh-primary-strong)] border-[var(--pnh-border-strong)] rounded focus:ring-[var(--pnh-focus-ring)] cursor-pointer accent-[var(--pnh-btn-bg)] shrink-0"
            />
            <span className="text-xs sm:text-sm font-semibold text-[var(--pnh-text)] leading-snug sm:leading-normal">
              <a 
                href="/discipline.html" 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-[var(--pnh-primary-text)] underline font-bold hover:no-underline"
                onClick={(e) => e.stopPropagation()}
              >
                آیین‌نامه انضباطی درمانگران پناه
              </a>{" "}
              را مطالعه کرده و می‌پذیرم.
            </span>
          </label>
        </div>

        {/* نمایش وضعیت پذیرش آیین‌نامه در نسخه چاپی */}
        <div className="hidden print:block my-6 text-center text-xs font-bold text-black">
          <div className="inline-flex items-center justify-center gap-2 border border-neutral-400 px-4 py-2 rounded-lg">
            <span className="inline-flex items-center justify-center w-4 h-4 rounded border border-black text-[10px] font-black bg-white">
              {acceptedDiscipline ? "✓" : " "}
            </span>
            <span>آیین‌نامه انضباطی درمانگران پناه مطالعه شده و مورد پذیرش است.</span>
          </div>
        </div>

        {/* بخش کادرهای امضا و اثر انگشت درمانگر */}
        <div className="page-break-inside-avoid signatures mt-12 pt-8 border-t-2 border-[var(--pnh-border)] relative z-10">
          <div className="max-w-md mx-auto text-center">
            {abroad&&<p className="p-4 rounded-xl border leading-8">روی برگه سفید امضا کنید و تاریخ قرارداد، <bdi>{toPersianDigits(terms.start)}</bdi>، را کنار آن بنویسید. برگه را کنار صورتتان بگیرید و از خودتان عکس بگیرید. چهره، امضا و تاریخ باید در یک عکس واضح باشند. عکس را مدیریت پناه به‌صورت دستی بررسی می‌کند. فرمت JPG یا PNG تا ۵ مگابایت.</p>}
            {gateway ? (
              <div className="rounded-[var(--pnh-radius-xl)] border-2 border-[var(--pnh-border-strong)] bg-[var(--pnh-surface)] p-5 text-right space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 font-extrabold text-sm text-[var(--pnh-primary-text)]">
                    <Shield className="w-5 h-5 text-[var(--pnh-primary-strong)] shrink-0" />
                    <span>
                      {gateway === 'verified'
                        ? 'گواهی امضای الکترونیکی و احراز هویت بایومتریک (جیبیت)'
                        : 'وضعیت احراز هویت بایومتریک قرارداد'}
                    </span>
                  </div>
                  {gateway === 'verified' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--pnh-success-bg)] text-[var(--pnh-success)] border border-[var(--pnh-success-border)] px-3 py-0.5 text-xs font-bold">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                      <span>تأییدشده</span>
                    </span>
                  )}
                </div>
                {gateway === 'verified' ? (
                  <div className="text-xs leading-7 text-[var(--pnh-text)] space-y-1">
                    <p className="m-0">
                      هویت امضاکننده، تطبیق چهره با پایگاه ثبت احوال و زنده‌بودن تصویر از طریق درگاه احراز هویت بایومتریک جیبیت احراز و تأیید شده است.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-2 border-t border-[var(--pnh-border)] text-[11px]">
                      <div><strong>نام و نام خانوادگی:</strong> {formData.name || '—'}</div>
                      <div className="tabular-nums"><strong>کد ملی:</strong> {formData.nationalId || '—'}</div>
                      <div className="tabular-nums"><strong>شماره گواهی جیبیت:</strong> <bdi dir="ltr">{kycInfo.reference || '—'}</bdi></div>
                      <div><strong>بازه قرارداد:</strong> <bdi>{toPersianDigits(terms.start)}</bdi> تا <bdi>{toPersianDigits(terms.end)}</bdi></div>
                      {kycInfo.verifiedAt && (
                        <div className="sm:col-span-2">
                          <strong>زمان تأیید:</strong>{' '}
                          {new Date(kycInfo.verifiedAt).toLocaleString('fa-IR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tehran' })}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="m-0 text-xs text-[var(--pnh-text-muted)] leading-6">
                    {gateway === 'failed'
                      ? 'احراز هویت بایومتریک تأیید نشد. لطفاً از بخش زیر دوباره اقدام کنید.'
                      : gateway === 'payment_pending'
                        ? 'در انتظار تکمیل پرداخت هزینه احراز هویت در درگاه جیبیت.'
                        : gateway === 'pending'
                          ? 'در انتظار تکمیل احراز هویت بایومتریک در درگاه جیبیت.'
                          : gateway === 'expired'
                            ? 'مهلت نشست قبلی احراز هویت تمام شده است.'
                            : 'برای امضای الکترونیکی قرارداد، احراز هویت بایومتریک در درگاه جیبیت الزامی است.'}
                  </p>
                )}
              </div>
            ) : (<div 
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`relative rounded-[var(--pnh-radius-xl)] border-2 border-dashed transition-all duration-200 flex flex-col items-center justify-center p-6 min-h-[180px] cursor-pointer group
                ${signatureImage 
                  ? 'border-[var(--pnh-border)] bg-[var(--pnh-surface)]' 
                  : isDragging 
                    ? 'border-[var(--pnh-primary-strong)] bg-[var(--pnh-surface)] scale-[1.01]' 
                    : 'border-[var(--pnh-border-strong)] hover:border-[var(--pnh-primary-strong)] hover:bg-[var(--pnh-surface)]'
                }`}
            >
              {signatureImage ? (
                <div className="relative w-full flex flex-col items-center justify-center">
                  <img 
                    id="contract-photo" src={signatureImage} 
                    alt={abroad?'عکس متقاضی با برگه امضا و تاریخ':'امضا و اثر انگشت درمانگر به همراه تاریخ'} 
                    className="max-h-40 object-contain rounded-lg"
                  />
                  {/* نشانگر انیمیشنی تایید آپلود */}
                  <motion.div 
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 400, damping: 25 }}
                    className="no-print absolute -top-3 -right-3 bg-[var(--pnh-success-bg)] text-[var(--pnh-success)] border border-[var(--pnh-success-border)] rounded-full p-1.5 shadow-[var(--pnh-shadow-sm)] flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold pointer-events-none"
                  >
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                    <span className="text-[11px]">تصویر تایید شد</span>
                  </motion.div>

                  {/* دکمه حذف تصویر */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSignatureImage(null);
                    }}
                    className="no-print absolute -top-3 -left-3 bg-[var(--pnh-error)] text-[var(--pnh-on-error)] rounded-full p-1.5 shadow-[var(--pnh-shadow-sm)] transition-all hover:scale-110 cursor-pointer flex items-center justify-center"
                    title="حذف تصویر"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <label className="w-full h-full flex flex-col items-center justify-center cursor-pointer">
                  <input 
                    id="signature_file"
                    type="file" 
                    required
                    accept={abroad?'image/jpeg,image/png':'image/*'} 
                    onChange={handleFileChange} 
                    className="hidden" 
                  />
                  <div className="no-print flex flex-col items-center">
                    <Upload className="w-8 h-8 text-[var(--pnh-text-subtle)] mb-3 transition-colors group-hover:text-[var(--pnh-primary-strong)]" />
                    <span className="text-sm font-bold text-[var(--pnh-text)] text-center leading-relaxed">
                      {abroad?'انتخاب عکس خودتان با برگه امضا و تاریخ':'محل ارسال امضا و اثر انگشت درمانگر به همراه تاریخ'}
                    </span>
                    <span className="text-xs text-[var(--pnh-text-muted)] mt-2 font-medium">
                      برای ارسال عکس، کلیک کنید یا فایل را به اینجا بکشید
                    </span>
                  </div>
                  {/* در حالت پرینت، اگر تصویری آپلود نشده بود، این متن رسمی چاپ شود */}
                  <div className="hidden print:flex flex-col items-center justify-center h-32">
                    <span className="text-xs font-bold text-neutral-600 text-center leading-relaxed">
                      {abroad?'انتخاب عکس خودتان با برگه امضا و تاریخ':'محل ارسال امضا و اثر انگشت درمانگر به همراه تاریخ'}
                    </span>
                  </div>
                </label>
              )}
            </div>

            )}
{gateway&&<section className="no-print mt-5 border border-[var(--pnh-border)] bg-[var(--pnh-surface)] rounded-[var(--pnh-radius-xl)] p-5 space-y-3.5 text-sm leading-7 text-right" dir="rtl">
 <h3 className="font-bold text-base text-[var(--pnh-text)]">احراز هویت بایومتریک قرارداد (جیبیت)</h3>
 {gateway==='verified'?<p className="text-[var(--pnh-success)] font-semibold m-0">احراز هویت بایومتریک شما با موفقیت تأیید شد. اکنون می‌توانید دکمه «ثبت قرارداد» را بزنید (کد پیگیری: <bdi dir="ltr">{kycInfo.reference}</bdi>).</p>:<>
 {gateway==='failed'&&<div className="rounded-xl bg-[var(--pnh-error-bg)] border border-[var(--pnh-error-border)] text-[var(--pnh-error)] p-3.5 text-xs font-semibold">
   <strong>احراز هویت تأیید نشد:</strong> {kycInfo.reason||'لطفاً در نور مناسب و با تصویر واضح دوباره تلاش کنید.'}
 </div>}
 {gateway==='payment_pending'&&<div className="rounded-xl bg-[var(--pnh-surface-elevated)] border border-[var(--pnh-border)] p-3.5 space-y-2 text-xs">
   <p className="m-0 font-semibold text-[var(--pnh-text)]">مرحله تصویر/ویدیو انجام شد اما پرداخت هزینه درگاه جیبیت هنوز تکمیل نشده است.</p>
   {kycInfo.paymentUrl&&<a href={kycInfo.paymentUrl} className="inline-block rounded-[var(--pnh-radius-pill)] px-4 py-2 bg-[var(--pnh-btn-bg)] text-[var(--pnh-btn-text)] font-bold no-underline">تکمیل پرداخت در درگاه جیبیت</a>}
 </div>}
 {gateway==='pending'&&<div className="rounded-xl bg-[var(--pnh-surface-elevated)] border border-[var(--pnh-border)] p-3.5 space-y-2 text-xs">
   <p className="m-0 text-[var(--pnh-text)]">درگاه احراز هویت جیبیت برای شما آماده است (اعتبار ۲۰ دقیقه). پس از تکمیل مراحل در جیبیت، به همین صفحه برگردید تا نتیجه به‌صورت خودکار ثبت شود.</p>
   {kycInfo.gatewayLink&&<div className="flex flex-wrap gap-2">
     <a href={kycInfo.gatewayLink} className="inline-block rounded-[var(--pnh-radius-pill)] px-4 py-2 bg-[var(--pnh-btn-bg)] text-[var(--pnh-btn-text)] font-bold no-underline">ادامه در درگاه جیبیت</a>
     <button type="button" className="rounded-[var(--pnh-radius-pill)] px-4 py-2 border border-[var(--pnh-border)] bg-[var(--pnh-surface)] text-[var(--pnh-text)] font-semibold cursor-pointer" onClick={async()=>{try{await navigator.clipboard.writeText(kycInfo.gatewayLink||'');setCopiedKycLink(true)}catch{}}}>{copiedKycLink?'لینک کپی شد ✓':'کپی لینک برای باز کردن در گوشی'}</button>
   </div>}
 </div>}
 {(gateway==='waiting'||gateway==='expired'||gateway==='failed')&&<div className="space-y-3">
   {gateway==='expired'&&<p className="m-0 text-xs text-[var(--pnh-error)] font-semibold">مهلت ۲۰ دقیقه‌ای نشست قبلی به پایان رسیده است. می‌توانید دوباره اقدام کنید.</p>}
   {!prefill?.hasBirthDate&&<div className="space-y-1.5">
     <label className="block text-xs font-semibold text-[var(--pnh-text-muted)]">تاریخ تولد شمسی (برای تطبیق ثبت احوال در جیبیت)</label>
     <div className="grid grid-cols-3 gap-2">
       <select aria-label="روز تولد" className="min-h-10 bg-[var(--pnh-surface-elevated)] border border-[var(--pnh-border)] rounded-lg px-2 text-xs text-center" value={birthDay} onChange={e=>setBirthDay(e.target.value)}>
         <option value="">روز</option>
         {Array.from({length:maxBirthDay},(_,i)=>String(i+1).padStart(2,'0')).map(d=><option key={d} value={d}>{toPersianDigits(d)}</option>)}
       </select>
       <select aria-label="ماه تولد" className="min-h-10 bg-[var(--pnh-surface-elevated)] border border-[var(--pnh-border)] rounded-lg px-2 text-xs text-center" value={birthMonth} onChange={e=>{const nextM=e.target.value;setBirthMonth(nextM);const lim=jalaliMonthLength(birthYear,nextM);if(birthDay&&Number(birthDay)>lim)setBirthDay(String(lim).padStart(2,'0'))}}>
         <option value="">ماه</option>
         {Array.from({length:12},(_,i)=>String(i+1).padStart(2,'0')).map(m=><option key={m} value={m}>{toPersianDigits(m)}</option>)}
       </select>
       <select aria-label="سال تولد" className="min-h-10 bg-[var(--pnh-surface-elevated)] border border-[var(--pnh-border)] rounded-lg px-2 text-xs text-center" value={birthYear} onChange={e=>{const nextY=e.target.value;setBirthYear(nextY);const lim=jalaliMonthLength(nextY,birthMonth);if(birthDay&&Number(birthDay)>lim)setBirthDay(String(lim).padStart(2,'0'))}}>
         <option value="">سال</option>
         {Array.from({length:86},(_,i)=>String(1386-i)).map(y=><option key={y} value={y}>{toPersianDigits(y)}</option>)}
       </select>
     </div>
   </div>}
   <p className="m-0 text-xs text-[var(--pnh-text-muted)]">با زدن دکمه زیر، اطلاعات فرم شما ذخیره می‌شود و مستقیماً به درگاه احراز هویت بایومتریک جیبیت هدایت می‌شوید (هزینه احراز هویت در همان درگاه پرداخت می‌شود). پس از پایان، به‌صورت خودکار به همین صفحه بازمی‌گردید.</p>
   <div className="flex flex-wrap gap-2">
     <button type="button" className="rounded-[var(--pnh-radius-pill)] px-5 py-2.5 bg-[var(--pnh-btn-bg)] hover:bg-[var(--pnh-btn-bg-hover)] text-[var(--pnh-btn-text)] font-bold text-xs cursor-pointer disabled:opacity-50" disabled={querying} onClick={()=>startKyc(false)}>{querying?'در حال اتصال به جیبیت…':gateway==='failed'||gateway==='expired'?'تلاش مجدد احراز هویت بایومتریک':'شروع احراز هویت بایومتریک در جیبیت'}</button>
     <button type="button" className="rounded-[var(--pnh-radius-pill)] px-4 py-2.5 border border-[var(--pnh-border)] bg-[var(--pnh-surface-elevated)] text-[var(--pnh-text)] font-semibold text-xs cursor-pointer disabled:opacity-50" disabled={querying} onClick={()=>startKyc(true)}>دریافت لینک برای انجام با گوشی</button>
   </div>
 </div>}
 {(gateway==='pending'||gateway==='payment_pending')&&<button type="button" className="rounded-[var(--pnh-radius-pill)] px-4 py-2 border border-[var(--pnh-border)] bg-[var(--pnh-surface-elevated)] text-[var(--pnh-text)] font-semibold text-xs cursor-pointer disabled:opacity-50" disabled={querying} onClick={()=>verifyKyc(false)}>{querying?'در حال بررسی…':'بررسی نتیجه از جیبیت'}</button>}
 {notice&&<p role="status" className="text-xs font-semibold text-[var(--pnh-primary-text)] m-0">{notice}</p>}</>}</section>}
            <div className="no-print mt-5 space-y-3">
              {submitted && (
                <div role="status" className="rounded-[var(--pnh-radius-lg)] bg-[var(--pnh-success-bg)] border border-[var(--pnh-success-border)] text-[var(--pnh-success)] p-4 text-xs sm:text-sm font-semibold space-y-2">
                  <p className="m-0">قرارداد شما با موفقیت ثبت شد و برای تأیید نهایی به مدیریت پناه ارسال گردید.</p>
                  <button
                    type="button"
                    onClick={handlePrint}
                    className="inline-flex items-center gap-2 rounded-[var(--pnh-radius-pill)] bg-[var(--pnh-btn-bg)] hover:bg-[var(--pnh-btn-bg-hover)] text-[var(--pnh-btn-text)] px-4 py-2 text-xs font-bold cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    <span>ذخیره / چاپ نسخه شخصی قرارداد (PDF)</span>
                  </button>
                </div>
              )}
              <button
                type="submit"
                id="mainSubmitBtn"
                form="contractForm"
                disabled={!isFormValid}

                className={`w-full font-bold py-4 px-6 rounded-[var(--pnh-radius-pill)] transition-all duration-200 flex flex-col items-center justify-center gap-1 text-sm border ${
                  isFormValid
                    ? 'bg-[var(--pnh-btn-bg)] hover:bg-[var(--pnh-btn-bg-hover)] active:scale-[0.99] text-[var(--pnh-btn-text)] shadow-[var(--pnh-shadow-sm)] border-transparent cursor-pointer group'
                    : 'bg-[var(--pnh-surface-muted)] text-[var(--pnh-text-subtle)] border-[var(--pnh-border)] cursor-not-allowed shadow-none'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <FileCheck className={`w-5 h-5 transition-transform ${isFormValid ? 'group-hover:scale-110' : ''}`} />
                  <span className="tracking-wide">{submitted ? 'قرارداد ثبت شد ✓' : 'ثبت قرارداد'}</span>
                </div>
                {!submitted && missingItems.length > 0 && (
                  <span className="text-[11px] font-normal text-[var(--pnh-text-subtle)] leading-5">
                    موارد باقی‌مانده: {missingItems.join('، ')}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

      </main>

      {/* Bottom Status Bar - در پرینت پنهان می‌شود */}
      <footer className="no-print mt-8 max-w-[900px] mx-auto px-4 flex flex-wrap gap-3 justify-between items-center text-xs text-[var(--pnh-text-muted)] pb-6">
        <div className="flex flex-wrap gap-4 sm:gap-6">
          <span>استاندارد سند: A4 Standard</span>
          <span>حاشیه امن چاپی: 2.0cm</span>
          <span>فونت رسمی: AbarLow / AbarMid</span>
        </div>
        <div className="flex items-center gap-2 font-medium">
          <span className="w-2 h-2 bg-[var(--pnh-success)] rounded-full animate-pulse"></span>
          <span className="text-[var(--pnh-success)]">آماده خروجی PDF</span>
        </div>
      </footer>

      {/* دکمه شناور پرینت برای دسترسی آسان در دسکتاپ - در پرینت مخفی می‌شود */}
      <div className="no-print hidden lg:block fixed bottom-6 left-6 z-50">
        <button
          onClick={handlePrint}
          className="flex items-center justify-center gap-2 bg-[var(--pnh-btn-bg)] hover:bg-[var(--pnh-btn-bg-hover)] text-[var(--pnh-btn-text)] font-extrabold py-3.5 px-6 rounded-[var(--pnh-radius-pill)] cursor-pointer shadow-[var(--pnh-shadow-md)] hover:scale-105 active:scale-95 transition-all text-sm"
          title="چاپ قرارداد و خروجی PDF"
          id="print-btn-floating"
        >
          <Printer className="w-5 h-5 shrink-0" />
          <span className="hidden md:inline-block font-bold">چاپ و خروجی PDF</span>
        </button>
      </div>
      
    </div>
  );
}
