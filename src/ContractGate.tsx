import { useEffect, useState } from 'react';
import App from './App';
import { contractCall, type VerifiedInvite } from './contractApi';

const valid = /^[a-f0-9]{64}$/;
export default function ContractGate() {
  const [token] = useState(() => new URLSearchParams(location.hash.slice(1)).get('invite') ?? '');
  const [invite, setInvite] = useState<VerifiedInvite | null>(null);
  const [code, setCode] = useState('');
  const [requested, setRequested] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => { if (location.hash) history.replaceState(null, '', location.pathname); }, []);
  if (invite) return <App invite={invite} />;
  async function act(action: 'code' | 'verify') {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      if (action === 'code') {
        await contractCall('code', { token });
        setRequested(true);
        setMessage('کد به ایمیل ثبت‌شده فرستاده شد.');
      } else {
        const verified = await contractCall<VerifiedInvite>('verify', { token, code });
        if (!valid.test(verified.session) || !verified.name || !verified.email || !verified.version || verified.version !== import.meta.env.VITE_CONTRACT_DOCUMENT_VERSION) throw new Error();
        setCode('');
        setInvite(verified);
      }
    } catch {
      setMessage(action === 'code' ? 'ارسال کد ممکن نشد. کمی صبر کنید و دوباره امتحان کنید.' : 'کد معتبر نیست یا منقضی شده. دوباره امتحان کنید.');
    } finally { setBusy(false); }
  }
  return <main className="min-h-screen flex items-center justify-center p-5" dir="rtl">
    <div className="w-full max-w-md rounded-2xl bg-white border border-stone-200 p-6 space-y-4">
      <h1 className="text-xl font-bold">قرارداد همکاری پناه</h1>
      {!valid.test(token) ? <p>برای مشاهده و امضا، از لینک اختصاصی داخل ایمیل دعوت استفاده کنید.</p> : <>
        <p>برای باز کردن قرارداد، ایمیل ثبت‌شده‌تان را تأیید کنید.</p>
        <button type="button" className="rounded-lg bg-teal-700 text-white px-4 py-2 disabled:opacity-40" disabled={busy} onClick={() => void act('code')}>
          {requested ? 'ارسال دوبارهٔ کد' : 'ارسال کد تأیید'}
        </button>
        {requested && <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); void act('verify'); }}>
          <label htmlFor="contract-code">کد شش‌رقمی</label>
          <input id="contract-code" className="border rounded-lg p-2" dir="ltr" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
            onChange={(e) => setCode(e.target.value.replace(/[۰-۹٠-٩]/g, c => String((c.charCodeAt(0) & 15))).replace(/\D/g, ''))} />
          <button className="rounded-lg border p-2 disabled:opacity-40" disabled={busy || code.length !== 6}>باز کردن قرارداد</button>
        </form>}
      </>}
      <p role="status">{message}</p>
    </div>
  </main>;
}
