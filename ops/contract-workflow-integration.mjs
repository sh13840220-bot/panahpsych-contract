import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';
import { runInNewContext } from 'node:vm';

const { PGlite } = await import(process.env.PGLITE_MODULE || '@electric-sql/pglite');
const db = new PGlite();
const source = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8');
const env = {
  CONTRACT_SITE_ORIGIN: 'https://contracts.example.test',
  CONTRACT_WORKFLOW_SECRET: 'synthetic-only-secret-for-local-test-1234',
  CONTRACT_RESEND_KEY: 'synthetic-not-a-key',
  CONTRACT_TEST_RECIPIENT: 'sandbox@example.test',
  CONTRACT_DOCUMENT_VERSION: 'fixture-v1',
  SUPABASE_URL: 'https://db.example.test',
  SUPABASE_SERVICE_ROLE_KEY: 'synthetic-not-a-key',
};
const sent = [];
let edge;
try {
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create table public.contracts (id uuid primary key default gen_random_uuid(), full_name text not null,
      email text not null, national_id text not null, phone text, father_name text, medical_id text,
      sheba text, address text, signature_data text, is_approved boolean default false);
    grant select,insert on public.contracts to service_role;`);
  await db.exec(await source('supabase/migrations/20261202194500_private_contract_invites.sql'));
  await db.exec('set role service_role');
  const sql = (statement, args) => db.query(statement, args);
  const ok = (data) => ({ data, error: null });
  const pg = {
    from(table) {
      assert.equal(table, 'contract_invitations');
      return {
        async upsert(row) {
          await sql('insert into public.contract_invitations(source_ref,email,full_name,token_digest) values ($1,$2,$3,$4) on conflict(source_ref) do nothing',
            [row.source_ref, row.email, row.full_name, row.token_digest]);
          return ok(null);
        },
        select() { return { eq: (_, ref) => ({ async single() {
          return ok((await sql('select * from public.contract_invitations where source_ref=$1', [ref])).rows[0]);
        } }) }; },
        update(row) { return { async eq(_, ref) {
          await sql('update public.contract_invitations set invite_accepted_at=$1 where source_ref=$2', [row.invite_accepted_at, ref]);
          return ok(null);
        } }; },
      };
    },
    async rpc(name, args) {
      if (name === 'request_contract_code') return ok((await sql('select public.request_contract_code($1,$2) as result', [args.p_token,args.p_digest])).rows[0].result);
      if (name === 'verify_contract_code') return ok((await sql('select * from public.verify_contract_code($1,$2,$3)', [args.p_token,args.p_digest,args.p_session])).rows);
      if (name === 'record_invited_contract') return ok((await sql('select public.record_invited_contract($1,$2::jsonb,$3) as result', [args.p_session,JSON.stringify(args.p_fields),args.p_version])).rows[0].result);
      throw new Error('unexpected RPC');
    },
  };
  const handlerSrc = (await source('supabase/functions/contract-workflow/index.ts')).replace(/^import .*?;\s*/, '');
  runInNewContext(stripTypeScriptTypes(handlerSrc), {
    Deno: { env: { get: (name) => env[name] }, serve: (fn) => { edge = fn; } },
    createClient: () => pg, TextEncoder, TextDecoder, URL, Uint8Array, Uint32Array, crypto, Response,
    fetch: async (target, options) => {
      assert.equal(target, 'https://api.resend.com/emails');
      const mail = JSON.parse(options.body);
      assert.deepEqual(mail.to, [env.CONTRACT_TEST_RECIPIENT]);
      assert.match(mail.from, /info@panahpsych\.ir/);
      sent.push(mail);
      return Response.json({ id: 'mock-' + sent.length });
    },
  });
  const call = (action, data, headers = { Origin: env.CONTRACT_SITE_ORIGIN }) =>
    edge(new Request('https://function.example.test/contract-workflow/' + action, {
      method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(data),
    }));
  const backend = 'https://function.example.test/contract-workflow';
  // Apps Script is synchronous. Queue its outgoing requests, then exercise the actual Edge handler.
  const sheetRequests = [];
  let status = '', category = 20, recipient = env.CONTRACT_TEST_RECIPIENT;
  const cell = { getSheet: () => sheet, getRow: () => 2, getNumRows: () => 1,
    getNumColumns: () => 1, getColumn: () => category, getValue: () => 'Approved', setValue: (v) => { status = v; } };
  const sheet = { getName: () => 'Form Responses 1', getSheetId: () => 101,
    getRange: () => ({ getValues: () => [[new Date('2026-12-01T10:00:00Z'), 'Synthetic Tester', '', recipient]] }) };
  const edit = runInNewContext(await source('ops/panah-invitations.gs') + '\npanahInviteOnEdit;', {
    Date,
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => k === 'CONTRACT_WORKFLOW_URL' ? backend : env[k] }) },
    LockService: { getDocumentLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    UrlFetchApp: { fetch: (url, opts) => {
      sheetRequests.push({ url, opts });
      return { getResponseCode: () => 200, getContentText: () => '{"ok":true}' };
    } },
  });
  const event = { range: cell, value: 'Approved', source: { getId: () => 'safe-fixture-sheet' } };
  category = 21; edit(event);
  assert.equal(sheetRequests.length, 0, 'column U must not produce an activation or invite');
  category = 20; recipient = 'other@example.test'; edit(event);
  assert.equal(sheetRequests.length, 0, 'real rows must not send during testing');
  recipient = env.CONTRACT_TEST_RECIPIENT; edit(event);
  assert.equal(status, 'دعوت ارسال شد');
  assert.equal(sheetRequests.length, 1);
  const { url, opts } = sheetRequests[0];
  const inviteReq = () => edge(new Request(url, { method: opts.method.toUpperCase(), headers: opts.headers, body: opts.payload }));
  assert.equal((await inviteReq()).status, 200);
  assert.equal((await inviteReq()).status, 200);
  assert.equal(sent.length, 1, 'repeating an accepted invite must not produce another email');
  const token = sent[0].text.match(/#invite=([a-f0-9]{64})/)[1];
  assert.equal((await call('code', { token })).status, 200);
  assert.equal(sent.length, 2);
  const otp = sent[1].text.match(/\b\d{6}\b/)[0];
  assert.equal((await call('verify', { token, code: otp === '123456' ? '654321' : '123456' })).status, 403);
  const verified = await (await call('verify', { token, code: otp })).json();
  assert.equal(verified.email, env.CONTRACT_TEST_RECIPIENT);
  assert.equal(verified.version, env.CONTRACT_DOCUMENT_VERSION);
  const info = {
    version: verified.version, consent: true, session: verified.session,
    national_id: '0000000000', phone: '09000000000', father_name: 'Synthetic', medical_id: 'TEST',
    sheba: '000000000000000000000000', address: 'Synthetic address',
    signature_data: 'data:image/png;base64,AA==', gender: 'آقا', sign_date: '1405/09/11',
  };
  assert.equal((await call('sign', info)).status, 200);
  assert.equal((await call('sign', info)).status, 409);
  assert.deepEqual((await sql('select email, is_approved from public.contracts', [])).rows,
    [{ email: env.CONTRACT_TEST_RECIPIENT, is_approved: false }]);
  assert.equal(sent.length, 2, 'signature processing must not send an activation email');
  console.log('PASS: test Sheet approval → one invite → email code → one private signature; no activation.');
} finally { await db.close(); }
