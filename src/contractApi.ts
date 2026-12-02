export type VerifiedInvite = { session: string; name: string; email: string; version: string };
export async function contractCall<T = { ok: true }>(action: 'code' | 'verify' | 'sign', body: object): Promise<T> {
  const endpoint = import.meta.env.VITE_CONTRACT_WORKFLOW_URL?.replace(/\/$/, '');
  if (!endpoint || !endpoint.startsWith('https://')) throw new Error('contract-service-not-configured');
  const response = await fetch(endpoint + '/' + action, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body), credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer',
  });
  const result = await response.json();
  if (!response.ok || result?.ok !== true) throw new Error('contract-request-failed');
  return result as T;
}
