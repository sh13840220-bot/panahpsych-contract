import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const Engine = process.env.PGLITE_MODULE || '@electric-sql/pglite';
const { PGlite } = await import(Engine);
const db = new PGlite();
try {
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create table public.contracts (
      id uuid primary key default gen_random_uuid(), full_name text not null, email text not null,
      national_id text not null, phone text, father_name text, medical_id text, sheba text,
      address text, signature_data text, is_approved boolean default false
    );
    alter table public.contracts enable row level security;
    grant select,insert on public.contracts to service_role;`);
  await db.exec(await readFile(new URL('../supabase/migrations/20261202194500_private_contract_invites.sql', import.meta.url), 'utf8'));
  const one = async (sql, args = []) => (await db.query(sql, args)).rows[0];
  const privileges = await one(`select has_table_privilege('anon','public.contract_invitations','SELECT') as anon_read,
    has_function_privilege('authenticated','public.record_invited_contract(text,jsonb,text)','EXECUTE') as auth_write`);
  assert.deepEqual(privileges, { anon_read: false, auth_write: false });
  await db.exec('set role service_role');
  const tok = 'a'.repeat(64), expired = 'b'.repeat(64), otp = 'abcdef', session = 'session-fixture';
  await db.query("insert into public.contract_invitations(source_ref,email,full_name,token_digest) values ('fixture-1','tester@example.com','Test', $1)", [tok]);
  await db.query("insert into public.contract_invitations(source_ref,email,full_name,token_digest,expires_at) values ('fixture-2','tester@example.com','Expired', $1,now() - interval '1 minute')", [expired]);
  const request = (t) => one('select public.request_contract_code($1,$2) as email', [t, otp]);
  const verify = (pin) => one('select * from public.verify_contract_code($1,$2,$3)', [tok,pin,session]);
  const sign = (s) => one("select public.record_invited_contract($1, $2::jsonb, 'fixture-v1') as id",
    [s, JSON.stringify({national_id:'0000000000', email:'different@example.com', signature_data:'test fixture'})]);
  assert.equal((await request(expired)).email, null);
  assert.equal((await sign('not-verified')).id, null);
  assert.equal((await request(tok)).email, 'tester@example.com');
  assert.equal((await request(tok)).email, null);
  assert.equal(await verify('wrong'), undefined);
  assert.equal((await verify(otp)).invite_email, 'tester@example.com');
  assert.equal(await verify(otp), undefined);
  assert.ok((await sign(session)).id);
  assert.equal((await sign(session)).id, null);
  assert.equal((await request(tok)).email, null);
  assert.deepEqual(await one('select email, is_approved, document_version from public.contracts'), {
    email: 'tester@example.com', is_approved: false, document_version: 'fixture-v1',
  });
  console.log('Contract invitation database smoke checks passed.');
} finally { await db.close(); }
