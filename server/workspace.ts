import { createClient } from '@supabase/supabase-js';
import type { WorkspaceAction } from '../src/workspaceActions';

interface Config {
  url?: string;
  key?: string;
}

export const bodyLimit = 2048;
const headers = { 'cache-control': 'private, no-store' };

function error(status: number, message: string) {
  return Response.json({ error: message }, { status, headers });
}

function parseAction(value: unknown): WorkspaceAction | undefined {
  if (!value || typeof value !== 'object') return;
  const action = value as Record<string, unknown>;
  switch (action.kind) {
    case 'priority':
      if (typeof action.id === 'number' && Number.isSafeInteger(action.id) && action.id > 0 && action.id <= 2147483647 && typeof action.prioritized === 'boolean') {
        return { kind: 'priority', id: action.id, prioritized: action.prioritized };
      }
      break;
    case 'restock':
      if (typeof action.sku === 'string' && /^[A-Z]{2}-[0-9]{3}$/.test(action.sku) && typeof action.listed === 'boolean') {
        return { kind: 'restock', sku: action.sku, listed: action.listed };
      }
      break;
    case 'review':
      if (typeof action.id === 'string' && /^PAY-[0-9]{1,10}$/.test(action.id)) return { kind: 'review', id: action.id };
      break;
    case 'task':
      if (typeof action.phrase === 'string' && action.phrase.length <= 180 && /^[a-z0-9]+( [a-z0-9]+)*$/.test(action.phrase)
        && (action.task === 'shipping' || action.task === 'restock' || action.task === 'payments')) {
        return { kind: 'task', phrase: action.phrase, task: action.task };
      }
  }
}

export async function handleWorkspace(request: Request, { url, key }: Config): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'POST') {
    return Response.json({ error: 'Method not supported.' }, { status: 405, headers: { ...headers, allow: 'GET, POST' } });
  }
  const token = request.headers.get('authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1];
  if (!token) return error(401, 'Sign in to use the synced workspace.');
  if (!url || !key) return error(503, 'The synced workspace is not configured.');

  try {
    // The caller's access token scopes the database request through RLS.
    const db = createClient(url, key, {
      global: { headers: { Authorization: 'Bearer ' + token } },
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { data, error: authError } = await db.auth.getUser(token);
    if (authError || !data.user) {
      if (authError && (!authError.status || authError.status >= 500)) return error(503, 'Sign-in verification is temporarily unavailable.');
      return error(401, 'Your session has expired. Sign in again.');
    }
    if (request.method === 'GET') {
      const result = await db.rpc('get_dispatch_workspace');
      return result.error ? error(503, 'Unable to load the synced workspace.') : Response.json(result.data, { headers });
    }

    if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
      return error(415, 'Send workspace actions as JSON.');
    }
    if (Number(request.headers.get('content-length')) > bodyLimit) return error(413, 'The action is too large.');
    const body = await request.text();
    if (new TextEncoder().encode(body).byteLength > bodyLimit) return error(413, 'The action is too large.');
    const parsed = parseAction(safeParse(body));
    if (!parsed) return error(400, 'Invalid workspace action.');
    const result = await db.rpc('apply_dispatch_action', { action: parsed });
    if (result.error) {
      if (['22023', '23503', '23514', '23502'].includes(result.error.code)) return error(400, 'This action is not available for that item.');
      if (result.error.code === '42501') return error(403, 'This action is not permitted.');
      return error(503, 'Unable to save the change. Try again.');
    }
    return Response.json(result.data, { headers });
  } catch {
    return error(503, 'The synced workspace is temporarily unavailable.');
  }
}

function safeParse(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    return undefined;
  }
}
