import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';
import { accounts, runAs, setupDatabase, startMockSupabase, tokenFor } from './support/local-supabase.mjs';

test('database-backed actions persist and remain scoped to the signed-in user', async (t) => {
  const db = await setupDatabase();
  t.after(() => db.close());
  const mock = await startMockSupabase(db);
  t.after(() => mock.close());
  const vite = await createServer({ configFile: false, server: { middlewareMode: true, ws: false } });
  t.after(() => vite.close());
  const { handleWorkspace } = await vite.ssrLoadModule('/server/workspace.ts');
  const [alice, bob] = accounts;
  const aliceToken = tokenFor(alice);
  const bobToken = tokenFor(bob);

  async function api(token, action) {
    const headers = token ? { Authorization: 'Bearer ' + token } : {};
    if (action) headers['Content-Type'] = 'application/json';
    const request = new Request('http://localhost/api/workspace', {
      method: action ? 'POST' : 'GET', headers, body: action && JSON.stringify(action),
    });
    const response = await handleWorkspace(request, { url: mock.url, key: 'local-test-publishable-key' });
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    return { status: response.status, data: await response.json() };
  }

  assert.equal((await api()).status, 401);
  assert.equal((await api('bad-token')).status, 401);
  const first = await api(aliceToken);
  assert.equal(first.status, 200);
  assert.equal(first.data.catalog.orders.length, 20);
  assert.equal(first.data.catalog.payments.find((payment) => payment.id === 'PAY-2084').events.at(-1).label, 'Gateway response window expired');

  assert.equal((await api(aliceToken, { kind: 'priority', id: 1041, prioritized: 'yes' })).status, 400);
  assert.equal((await api(aliceToken, { kind: 'review', id: 'PAY-2085' })).status, 400);
  assert.equal((await api(aliceToken, { kind: 'restock', sku: 'LN-119', listed: true })).status, 400);
  const actions = [
    { kind: 'priority', id: 1041, prioritized: true, user_id: bob.id },
    { kind: 'restock', sku: 'CN-041', listed: true },
    { kind: 'review', id: 'PAY-2084' },
    { kind: 'task', phrase: 'shipping and low stock', task: 'shipping' },
  ];
  for (const action of actions) {
    const result = await api(aliceToken, action);
    assert.equal(result.status, 200);
    if (action.kind === 'restock') assert.deepEqual(result.data, { quantity: 8 });
  }
  assert.equal((await api(aliceToken, actions[0])).status, 200);
  const saved = (await api(tokenFor(alice))).data.workspace;
  assert.deepEqual(saved, {
    prioritized: [1041], restock: { 'CN-041': 8 }, reviewedPayments: ['PAY-2084'],
    remembered: { 'shipping and low stock': 'shipping' }, intentVersion: 2,
  });
  assert.deepEqual((await api(bobToken)).data.workspace, first.data.workspace);
  await runAs(db, bob, async () => {
    assert.equal((await db.query('select * from public.dispatch_priorities')).rows.length, 0);
    await assert.rejects(db.query('insert into public.dispatch_priorities (user_id, order_id) values ($1, 1042)', [alice.id]), { code: '42501' });
  });
  await runAs(db, null, () => assert.rejects(db.query('select public.get_dispatch_workspace()'), { code: '42501' }));

  assert.equal((await api(aliceToken, { kind: 'priority', id: 1041, prioritized: false })).status, 200);
  assert.equal((await api(aliceToken, { kind: 'restock', sku: 'CN-041', listed: false })).status, 200);
  const updated = (await api(aliceToken)).data.workspace;
  assert.deepEqual(updated.prioritized, []);
  assert.deepEqual(updated.restock, {});
  assert.deepEqual(updated.reviewedPayments, saved.reviewedPayments);
});
