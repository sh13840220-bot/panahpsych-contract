type ObjectMap = Record<string, unknown>;

function obj(x: unknown): ObjectMap {
  return x !== null && typeof x === 'object' && !Array.isArray(x) ? (x as ObjectMap) : {};
}

export type KycVerifyOutcome =
  | { state: 'verified'; summary: ObjectMap }
  | { state: 'payment_pending'; paymentUrl: string }
  | { state: 'failed'; reason: string; summary: ObjectMap }
  | { state: 'not_ready' }
  | { state: 'error'; code: string };

export function parseKycGatewayVerify(http: number, body: unknown): KycVerifyOutcome {
  const root = obj(body);
  const data = obj(root.data);

  if (http === 202) {
    const paymentUrl = typeof data.url === 'string' ? data.url : '';
    if (paymentUrl.startsWith('https://kycgateway.jibit.ir/')) {
      return { state: 'payment_pending', paymentUrl };
    }
    return { state: 'error', code: 'invalid_payment_redirect' };
  }

  if (http === 404) {
    return { state: 'not_ready' };
  }

  if (http === 401) return { state: 'error', code: 'unauthorized' };
  if (http === 429) return { state: 'error', code: 'rate_limited' };
  if (http !== 200) return { state: 'error', code: `http_${http}` };

  if (typeof data.result !== 'boolean') {
    return { state: 'error', code: 'malformed_response' };
  }

  const kyc = obj(data.kyc);
  const asrDetail = obj(kyc.asr_detail);
  const authDetail = obj(kyc.authorization_detail);
  const videoDetail = obj(kyc.video_kyc_detail);
  const videoData = obj(videoDetail.data);

  const livenessResult = obj(authDetail.liveness_result);
  const livenessData = obj(livenessResult.data);
  const verificationResult = obj(authDetail.verification_result);
  const verificationData = obj(verificationResult.data);
  const asrData = obj(asrDetail.data);

  const summary: ObjectMap = {
    result: data.result,
    created_at: typeof kyc.created_at === 'string' ? kyc.created_at : null,
    updated_at: typeof kyc.updated_at === 'string' ? kyc.updated_at : null,
    face_similarity:
      typeof obj(verificationData.details).similarity === 'number'
        ? obj(verificationData.details).similarity
        : typeof obj(obj(videoData.verification).details).similarity === 'number'
          ? obj(obj(videoData.verification).details).similarity
          : null,
    liveness_passed:
      typeof livenessData.State === 'boolean'
        ? livenessData.State
        : typeof obj(videoData.liveness).result === 'boolean'
          ? obj(videoData.liveness).result
          : null,
    asr_passed:
      typeof asrData.state === 'boolean'
        ? asrData.state
        : typeof obj(videoData.asr).state === 'boolean'
          ? obj(videoData.asr).state
          : null,
    asr_similarity:
      typeof asrData.similarity === 'number'
        ? asrData.similarity
        : typeof obj(videoData.asr).similarity === 'number'
          ? obj(videoData.asr).similarity
          : null,
  };

  if (data.result === true) {
    return { state: 'verified', summary };
  }

  // Extract detailed failure reason in Persian
  if (asrDetail.message === 'not triggered' || authDetail.message === 'not triggered') {
    return {
      state: 'failed',
      reason: 'فرایند احراز هویت توسط شما لغو شد یا ناتمام ماند.',
      summary,
    };
  }

  if (typeof verificationData.details === 'string' && /face/i.test(verificationData.details)) {
    return {
      state: 'failed',
      reason: 'چهره در تصویر/ویدیو به‌درستی تشخیص داده نشد. لطفاً در نور مناسب دوباره تلاش کنید.',
      summary,
    };
  }

  const reasons: string[] = [];
  if (summary.liveness_passed === false) reasons.push('تأیید زنده‌بودن چهره');
  if (verificationData.result === false || obj(videoData.verification).result === false) {
    reasons.push('تطبیق چهره با ثبت احوال');
  }
  if (summary.asr_passed === false) reasons.push('تطبیق گفتار جمله قرارداد');

  if (reasons.length > 0) {
    return {
      state: 'failed',
      reason: `عدم تأیید در بخش ${reasons.join(' و ')}. لطفاً دوباره تلاش کنید.`,
      summary,
    };
  }

  const serverMsg = typeof root.errorMessage === 'string' && root.errorMessage.trim()
    ? root.errorMessage.trim()
    : 'احراز هویت بایومتریک تأیید نشد. لطفاً دوباره تلاش کنید.';

  return { state: 'failed', reason: serverMsg, summary };
}
