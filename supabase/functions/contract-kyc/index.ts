// Retired endpoint. Cached clients and late callbacks cannot start or confirm an inquiry.
declare const Deno: { serve(handler: (req: Request) => Response): void };

const headers = {
  'access-control-allow-origin': 'https://contract.panahpsych.ir',
  'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info',
  'cache-control': 'no-store',
};
Deno.serve((req) => req.method === 'OPTIONS'
  ? new Response(null, { status: 204, headers })
  : Response.json({ error: 'manual_review_only' }, { status: 410, headers }));
