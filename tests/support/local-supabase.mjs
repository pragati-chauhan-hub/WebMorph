import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

export const accounts = [
  { id: '11111111-1111-4111-8111-111111111111', email: 'operator-a@example.test' },
  { id: '22222222-2222-4222-8222-222222222222', email: 'operator-b@example.test' },
];
const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const password = 'test-password-only';
const issued = new Map();
export function tokenFor(account) {
  const token = encode({ alg: 'HS256', typ: 'JWT' }) + '.' +
    encode({ sub: account.id, aud: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 }) + '.local-test-signature';
  issued.set(token, account);
  return token;
}

export async function setupDatabase() {
  const db = new PGlite();
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated;
  `);
  for (const { id } of accounts) await db.query('insert into auth.users values ($1)', [id]);
  const sources = ['supabase/migrations/202612050001_dispatch_desk.sql', 'supabase/seed.sql'];
  for (const path of sources) await db.exec(await readFile(new URL('../../' + path, import.meta.url), 'utf8'));
  return db;
}

export async function runAs(db, account, callback) {
  await db.exec(account ? 'set role authenticated' : 'set role anon');
  try {
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [account?.id ?? '']);
    return await callback();
  } finally {
    await db.exec('reset role');
  }
}

function userRecord(account) {
  return { ...account, aud: 'authenticated', role: 'authenticated', app_metadata: { provider: 'email' }, user_metadata: {}, created_at: '2026-12-05T00:00:00.000Z' };
}

export async function startMockSupabase(db, port = 0) {
  let dbQueue = Promise.resolve();
  const app = createServer(async (request, response) => {
    response.setHeader('Access-Control-Allow-Origin', '*');
    response.setHeader('Access-Control-Allow-Methods', 'OPTIONS, GET, POST');
    response.setHeader('Access-Control-Allow-Headers', request.headers['access-control-request-headers'] || 'authorization, content-type, apikey');
    function json(status, body) {
      response.writeHead(status, { 'content-type': 'application/json' });
      response.end(status === 204 ? undefined : JSON.stringify(body));
    }

    try {
      if (request.method === 'OPTIONS') return json(204);
      const path = request.url.split('?')[0];
      const account = issued.get(request.headers.authorization?.replace(/^Bearer /, ''));
      let body;
      if (request.method === 'POST') {
        const chunks = [];
        for await (const chunk of request) chunks.push(chunk);
        body = JSON.parse(Buffer.concat(chunks).toString() || '{}');
      }
      if (path === '/auth/v1/token') {
        const match = accounts.find((item) => item.email === body?.email && body.password === password);
        if (!match) return json(400, { code: 'invalid_credentials', msg: 'Invalid login credentials' });
        return json(200, {
          access_token: tokenFor(match), refresh_token: 'test-refresh', expires_in: 3600,
          token_type: 'bearer', user: userRecord(match),
        });
      }
      if (!account) return json(401, { code: 'bad_jwt', msg: 'Invalid test session' });
      if (path === '/auth/v1/user') return json(200, userRecord(account));
      if (path === '/auth/v1/logout') return json(204);

      let query;
      let params;
      if (path === '/rest/v1/rpc/get_dispatch_workspace') {
        query = 'select public.get_dispatch_workspace() as payload';
      } else if (path === '/rest/v1/rpc/apply_dispatch_action') {
        query = 'select public.apply_dispatch_action($1::jsonb) as payload';
        params = [JSON.stringify(body.action)];
      } else {
        return json(404, { message: 'Unknown fixture route' });
      }
      // PGlite uses one connection. Serialize the per-request role and JWT claims.
      const operation = dbQueue.then(() => runAs(db, account, () => db.query(query, params)));
      dbQueue = operation.catch(() => {});
      const result = await operation;
      return json(200, result.rows[0].payload);
    } catch (error) {
      return json(400, { code: error.code, message: error.message });
    }
  });
  await new Promise((resolve, reject) => {
    app.once('error', reject);
    app.listen(port, '127.0.0.1', resolve);
  });
  return {
    url: 'http://127.0.0.1:' + app.address().port,
    close: () => new Promise((resolve, reject) => app.close((error) => error ? reject(error) : resolve())),
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const fixture = await startMockSupabase(await setupDatabase(), 54129);
  console.log('Local test service: ' + fixture.url);
}
