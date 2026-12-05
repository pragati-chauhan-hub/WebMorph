import { createClient } from '@supabase/supabase-js';
import type { ActionResult, WorkspaceAction, WorkspaceSnapshot } from './workspaceActions';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const authClient = url && key ? createClient(url, key) : undefined;

async function workspaceRequest<T>(accessToken: string, action?: WorkspaceAction, signal?: AbortSignal): Promise<T> {
  const response = await fetch('/api/workspace', {
    method: action ? 'POST' : 'GET',
    headers: {
      Authorization: 'Bearer ' + accessToken,
      ...(action ? { 'Content-Type': 'application/json' } : {}),
    },
    body: action ? JSON.stringify(action) : undefined,
    signal,
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || 'The synced workspace is unavailable.');
  return data as T;
}

export function getWorkspace(accessToken: string, signal: AbortSignal) {
  return workspaceRequest<WorkspaceSnapshot>(accessToken, undefined, signal);
}

export function saveWorkspaceAction(accessToken: string, action: WorkspaceAction) {
  return workspaceRequest<ActionResult>(accessToken, action);
}
