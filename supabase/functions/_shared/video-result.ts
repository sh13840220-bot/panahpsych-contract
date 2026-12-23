// Server only. Parse only the direct POST /alpha/api/v2/kyc response.
// The expected uid must come from the server's pending invitation attempt.
// Never use this for gateway redirects or data submitted by the browser.
type ObjectMap = Record<string, unknown>
function object(x: unknown): ObjectMap {
  return x !== null && typeof x === 'object' && !Array.isArray(x) ? x as ObjectMap : {}
}
export function readVideoResult(http: number, body: unknown, expectedUid: string) {
  const root = object(body)
  if (root.errorCode === '120') return 'wallet_error'
  if (http === 429) return 'rate_limited'
  if (http !== 200 || root.errorCode !== '' || root.errorMessage !== '') return 'unavailable'
  const data = object(root.data)
  if (!expectedUid.trim() || data.uid !== expectedUid) return 'unmatched'
  if (data.status === false) return 'failed'
  const speech = object(data.asr).state
  if (data.status !== true || object(data.verification).result !== true ||
      object(data.liveness).result !== true || speech !== true) return 'inconclusive'
  return 'verified'
}
