import { parseKycGatewayVerify } from '../_shared/kyc-gateway-result.ts';

declare const Deno: {
  env: { get(key: string): string | undefined };
  createHttpClient(options: { proxy: { url: string; basicAuth?: { username: string; password: string } } }): { close(): void };
  serve(handler: (req: Request) => Promise<Response> | Response): void;
};

const env = (k: string) => Deno.env.get(k) || '';
const corsHeaders = {
  'access-control-allow-origin': 'https://contract.panahpsych.ir',
  'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info',
  'cache-control': 'no-store',
  'content-type': 'application/json',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders });

const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function jibitFetchOnce(url: string, init: RequestInit, timeoutMs: number, rawProxyUrl?: string) {
  let client: { close(): void } | undefined;
  try {
    if (rawProxyUrl) {
      const u = new URL(rawProxyUrl);
      const proxy: { url: string; basicAuth?: { username: string; password: string } } = {
        url: `${u.protocol}//${u.hostname}:${u.port || '80'}`,
      };
      if (u.username || u.password) {
        proxy.basicAuth = {
          username: decodeURIComponent(u.username),
          password: decodeURIComponent(u.password),
        };
      }
      client = Deno.createHttpClient({ proxy });
    }
    const res = await fetch(url, {
      ...init,
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
      ...(client ? { client } : {}),
    });
    return res;
  } finally {
    client?.close();
  }
}

async function jibitGatewayFetch(path: string, form: FormData, token: string, timeoutMs = 15000) {
  const url = `https://kycgateway.jibit.ir/api/kyc/${path}`;
  const init: RequestInit = {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: form,
  };

  const proxies = [...new Set(
    [env('JIBIT_PROXY_URL'), env('JIBIT_PROXY_BACKUP_URL')]
      .map((p) => p.replace(/[\[\]\s]/g, ''))
      .filter((p) => /^https?:\/\//i.test(p)),
  )];

  if (proxies.length === 0) {
    return await jibitFetchOnce(url, init, timeoutMs);
  }

  let lastRes: Response | undefined;
  let lastErr: unknown;
  for (const proxyUrl of proxies) {
    try {
      const res = await jibitFetchOnce(url, init, timeoutMs, proxyUrl);
      if (res.status !== 403) return res;
      lastRes = res;
    } catch (err) {
      lastErr = err;
    }
  }
  if (lastRes) return lastRes;
  throw lastErr;
}

async function rpc(fn: string, args: Record<string, unknown>) {
  const baseUrl = env('SUPABASE_URL');
  const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY');
  const res = await fetch(`${baseUrl}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${serviceKey}`,
      apikey: serviceKey,
      'content-type': 'application/json',
    },
    body: JSON.stringify(args),
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`rpc_${fn}_${res.status}:${errText.slice(0, 120)}`);
  }
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

async function verifySessionWithJibit(
  session: { id: string; jwt_token: string; reference: string; expires_at: string; status: string },
  jibitToken: string,
) {
  const form = new FormData();
  form.append('token', session.jwt_token);

  const res = await jibitGatewayFetch('verify', form, jibitToken, 15000);
  const body = await res.json().catch(() => ({}));
  const parsed = parseKycGatewayVerify(res.status, body);

  if (parsed.state === 'verified') {
    const saved = await rpc('contract_kyc_finalize', {
      p_session_id: session.id,
      p_status: 'verified',
      p_summary: parsed.summary,
    });
    return { state: 'verified', reference: saved.reference, verifiedAt: saved.verified_at };
  }

  if (parsed.state === 'payment_pending') {
    const saved = await rpc('contract_kyc_finalize', {
      p_session_id: session.id,
      p_status: 'payment_pending',
      p_payment_url: parsed.paymentUrl,
    });
    return { state: 'payment_pending', paymentUrl: saved.payment_url, reference: saved.reference };
  }

  if (parsed.state === 'failed') {
    const saved = await rpc('contract_kyc_finalize', {
      p_session_id: session.id,
      p_status: 'failed',
      p_reason: parsed.reason,
      p_summary: parsed.summary,
    });
    return { state: 'failed', reason: saved.reason, reference: saved.reference };
  }

  if (parsed.state === 'not_ready') {
    const expired = Date.parse(session.expires_at) <= Date.now();
    if (expired && session.status !== 'expired') {
      await rpc('contract_kyc_finalize', { p_session_id: session.id, p_status: 'expired' });
      return { state: 'expired', reference: session.reference };
    }
    return { state: expired ? 'expired' : session.status, reference: session.reference };
  }

  return { state: 'error', error: parsed.code, code: parsed.code };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return json({ error: 'method_not_allowed' }, 405);
  }

  const jibitToken = (
    env('JIBIT_BIOMETRIC_TOKEN') ||
    env('JIBIT_KYC_TOKEN') ||
    env('JIBIT_ALPHA_TOKEN')
  ).trim();
  if (!jibitToken) {
    return json({ error: 'keys_missing' }, 503);
  }

  const reqUrl = new URL(req.url);

  // Jibit server-to-server webhook callback
  if (reqUrl.searchParams.get('webhook') === '1') {
    try {
      const body = await req.json().catch(() => ({}));
      const jwtToken = typeof body?.token === 'string' ? body.token.trim() : '';
      if (!jwtToken) return json({ ok: false }, 400);

      const session = await rpc('contract_kyc_lookup', { p_jwt_token: jwtToken });
      if (!session?.id) return json({ ok: true, ignored: true });

      const result = await verifySessionWithJibit(session, jibitToken);
      return json({ ok: true, state: result.state });
    } catch {
      return json({ ok: false }, 500);
    }
  }

  try {
    const body = await req.json().catch(() => ({}));
    const action = body?.action;
    const ticket = typeof body?.ticket === 'string' ? body.ticket.trim() : '';
    const birthDate = typeof body?.birthDate === 'string' ? body.birthDate.trim() : null;

    if (!uuidRe.test(ticket) || (action !== 'start' && action !== 'verify')) {
      return json({ error: 'invalid_request' }, 400);
    }

    if (action === 'start') {
      const prep = await rpc('contract_kyc_prepare', { p_ticket: ticket, p_birth_date: birthDate });
      if (prep?.already_verified) {
        return json({
          state: 'verified',
          reference: prep.reference,
          verifiedAt: prep.verified_at,
        });
      }
      if (prep?.active_link) {
        return json({
          state: prep.payment_url ? 'payment_pending' : 'pending',
          gatewayLink: prep.active_link,
          paymentUrl: prep.payment_url || null,
          reference: prep.active_reference,
          expiresAt: prep.active_expires_at,
          reused: true,
        });
      }
      if (prep?.rate_limited) {
        return json({ error: 'rate_limited' }, 429);
      }
      if (prep?.invalid) {
        return json({ error: 'invalid_identity', field: prep.invalid }, 422);
      }

      const callbackUrl = `https://contract.panahpsych.ir/?invite=${encodeURIComponent(ticket)}&kyc=callback`;
      const form = new FormData();
      form.append('national_id', String(prep.national_id));
      form.append('birth_date', String(prep.birth_date));
      form.append('call_back_url', callbackUrl);

      const res = await jibitGatewayFetch('request', form, jibitToken, 15000);
      const jibitBody = await res.json().catch(() => ({}));

      if (!res.ok || !jibitBody?.data?.link || !jibitBody?.data?.token) {
        console.warn('jibit_kyc_start_failed', res.status, jibitBody?.errorMessage || '');
        return json(
          { error: res.status === 422 ? 'provider_rejected_identity' : 'provider_unavailable' },
          res.status === 422 ? 422 : 502,
        );
      }

      const stored = await rpc('contract_kyc_store_session', {
        p_ticket: ticket,
        p_jwt_token: String(jibitBody.data.token),
        p_gateway_link: String(jibitBody.data.link),
      });

      return json({
        state: 'pending',
        gatewayLink: String(jibitBody.data.link),
        reference: stored.reference,
        expiresAt: stored.expires_at,
      });
    }

    // action === 'verify'
    const session = await rpc('contract_kyc_lookup', { p_ticket: ticket });
    if (!session?.id) {
      return json({ state: 'waiting' });
    }
    if (session.status === 'verified') {
      return json({
        state: 'verified',
        reference: session.reference,
        verifiedAt: session.verified_at,
      });
    }

    const result = await verifySessionWithJibit(session, jibitToken);
    return json(result, result.state === 'error' ? 502 : 200);
  } catch (err) {
    console.warn('contract_kyc_error', err instanceof Error ? err.message : 'unknown');
    return json({ error: 'unavailable' }, 503);
  }
});
