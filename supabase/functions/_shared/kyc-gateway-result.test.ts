import { parseKycGatewayVerify } from './kyc-gateway-result.ts';

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

// 1. Payment Pending (HTTP 202)
{
  const out = parseKycGatewayVerify(202, {
    errorMessage: 'KYC incomplete, Redirect the user to the url to continue.',
    data: { url: 'https://kycgateway.jibit.ir/kyc/invoice/11624441737986448977' },
  });
  assert(out.state === 'payment_pending', '202 should map to payment_pending');
  if (out.state === 'payment_pending') {
    assert(out.paymentUrl.includes('/kyc/invoice/'), '202 should preserve invoice url');
  }
}

// 2. Verified: Liveness + ASR mode (HTTP 200)
{
  const out = parseKycGatewayVerify(200, {
    errorMessage: '',
    data: {
      result: true,
      kyc: {
        asr_detail: { data: { state: true, similarity: 94.38 }, errorCode: '', errorMessage: '' },
        authorization_detail: {
          status: true,
          liveness_result: { data: { State: true, Score: 0.99 } },
          verification_result: { data: { result: true, details: { similarity: 71 } } },
        },
        video_kyc_detail: [],
        created_at: '2026-12-24 01:00:00',
        updated_at: '2026-12-24 01:01:00',
      },
    },
  });
  assert(out.state === 'verified', 'Liveness+ASR verified');
  if (out.state === 'verified') {
    assert(out.summary.face_similarity === 71, 'face_similarity extracted');
    assert(out.summary.asr_similarity === 94.38, 'asr_similarity extracted');
  }
}

// 3. Verified: Liveness Only mode (HTTP 200)
{
  const out = parseKycGatewayVerify(200, {
    errorMessage: '',
    data: {
      result: true,
      kyc: {
        asr_detail: [],
        authorization_detail: {
          status: true,
          liveness_result: { data: { State: true } },
          verification_result: { data: { result: true, details: { similarity: 68 } } },
        },
        video_kyc_detail: [],
      },
    },
  });
  assert(out.state === 'verified', 'Liveness Only verified');
}

// 4. Verified: One Step Video mode (HTTP 200)
{
  const out = parseKycGatewayVerify(200, {
    errorMessage: '',
    data: {
      result: true,
      kyc: {
        asr_detail: [],
        authorization_detail: [],
        video_kyc_detail: {
          data: {
            status: true,
            asr: { state: true, similarity: 93.98 },
            liveness: { result: true, score: 0.95 },
            verification: { result: true, details: { similarity: 71 } },
          },
        },
      },
    },
  });
  assert(out.state === 'verified', 'One Step Video verified');
}

// 5. Failed: User cancelled ("not triggered")
{
  const out = parseKycGatewayVerify(200, {
    errorMessage: 'احراز هویت کاربر ناموفق بود',
    data: {
      result: false,
      kyc: {
        asr_detail: { message: 'not triggered' },
        authorization_detail: { message: 'not triggered' },
      },
    },
  });
  assert(out.state === 'failed', 'not triggered should map to failed');
  if (out.state === 'failed') {
    assert(out.reason.includes('لغو'), 'cancel reason in Persian');
  }
}

// 6. Failed: Face mismatch
{
  const out = parseKycGatewayVerify(200, {
    errorMessage: '',
    data: {
      result: false,
      kyc: {
        authorization_detail: {
          liveness_result: { data: { State: true } },
          verification_result: { data: { result: false, details: { similarity: 4.64 } } },
        },
      },
    },
  });
  assert(out.state === 'failed', 'face mismatch should map to failed');
  if (out.state === 'failed') {
    assert(out.reason.includes('تطبیق چهره'), 'face mismatch reason in Persian');
  }
}

// 7. Failed: Face not detected
{
  const out = parseKycGatewayVerify(200, {
    errorMessage: '',
    data: {
      result: false,
      kyc: {
        authorization_detail: {
          verification_result: { data: { result: false, details: "Can't detect any face in either one of the images" } },
        },
      },
    },
  });
  assert(out.state === 'failed', 'no face should map to failed');
  if (out.state === 'failed') {
    assert(out.reason.includes('تشخیص داده نشد'), 'no face reason in Persian');
  }
}

// 8. Not ready (HTTP 404) & Error statuses
{
  assert(parseKycGatewayVerify(404, { errorMessage: 'kyc not found', data: [] }).state === 'not_ready', '404 -> not_ready');
  assert(parseKycGatewayVerify(401, { errorMessage: 'Unauthorized' }).state === 'error', '401 -> error');
  assert(parseKycGatewayVerify(429, {}).state === 'error', '429 -> error');
}

console.log('9 checks passed');
