import { useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { authClient, getWorkspace, saveWorkspaceAction } from './sync';
import type { ActionResult, WorkspaceAction, WorkspaceSnapshot } from './workspaceActions';

export interface WorkspaceAccess {
  snapshot?: WorkspaceSnapshot;
  save?: (action: WorkspaceAction) => Promise<ActionResult>;
  accountAction?: { label: string; run: () => void };
}

function AccessScreen({ children, title }: { children: ReactNode; title: string }) {
  return <main className="shell access-shell">
    <div className="brand"><span className="brand-mark" aria-hidden="true" />Dispatch<span className="brand-light"> Desk</span></div>
    <section className="access-panel" aria-labelledby="access-title">
      <h1 id="access-title">{title}</h1>
      {children}
    </section>
  </main>;
}

function SignIn({ auth, onGuest }: { auth: SupabaseClient; onGuest: () => void }) {
  const [creating, setCreating] = useState(false);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const email = String(data.get('email')).trim();
    const password = String(data.get('password'));
    setPending(true);
    setFeedback('');
    try {
      const result = creating
        ? await auth.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } })
        : await auth.auth.signInWithPassword({ email, password });
      if (result.error) setFeedback(result.error.message);
      else if (creating && !result.data.session) setFeedback('Check your email for a confirmation link, then sign in.');
    } catch {
      setFeedback('Could not reach the sign-in service. Try again.');
    } finally {
      setPending(false);
    }
  }

  return <AccessScreen title={creating ? 'Create an account' : 'Sign in'}>
    <p>Save reviews, shipping priorities, and restock entries to your account.</p>
    <form className="access-form" onSubmit={submit}>
      <label>Email <input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
      <label>Password <input name="password" type="password" autoComplete={creating ? 'new-password' : 'current-password'} required minLength={creating ? 8 : undefined} maxLength={256} /></label>
      <button className="primary" disabled={pending}>{pending ? 'Please wait…' : creating ? 'Create account' : 'Sign in'}</button>
    </form>
    <p role="status">{feedback}</p>
    <div className="access-actions">
      <button className="text-button" disabled={pending} onClick={() => { setCreating(!creating); setFeedback(''); }}>{creating ? 'Back to sign in' : 'Create an account'}</button>
      <button className="secondary" disabled={pending} onClick={onGuest}>Try demo</button>
    </div>
  </AccessScreen>;
}

function SyncedWorkspace({ session, signOut, children }: {
  session: Session;
  signOut: () => void;
  children: (access: WorkspaceAccess) => ReactNode;
}) {
  const token = useRef(session.access_token);
  token.current = session.access_token;
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    getWorkspace(token.current, controller.signal).then(
      (result) => { if (!controller.signal.aborted) setSnapshot(result); },
      (failure) => { if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'Could not load your workspace.'); },
    );
    return () => controller.abort();
  }, [attempt]);

  if (!snapshot) return <AccessScreen title={error ? 'Workspace unavailable' : 'Opening your workspace'}>
    <p role="status">{error || 'Loading your store data and saved actions…'}</p>
    <div className="access-actions">
      {error && <button className="primary" onClick={() => { setError(''); setAttempt(attempt + 1); }}>Try again</button>}
      <button className="text-button" onClick={signOut}>Sign out</button>
    </div>
  </AccessScreen>;

  return children({
    snapshot,
    save: (action) => saveWorkspaceAction(token.current, action),
    accountAction: { label: 'Sign out', run: signOut },
  });
}

function ConfiguredAccess({ auth, children }: { auth: SupabaseClient; children: (access: WorkspaceAccess) => ReactNode }) {
  const [session, setSession] = useState<Session | null>();
  const [showSignIn, setShowSignIn] = useState(false);

  useEffect(() => {
    const { data: { subscription } } = auth.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });
    return () => subscription.unsubscribe();
  }, [auth]);

  async function signOut() {
    await auth.auth.signOut({ scope: 'local' });
    setShowSignIn(false);
  }

  if (session === undefined) return <AccessScreen title="Opening Dispatch Desk"><p role="status">Checking your session…</p></AccessScreen>;
  if (session) return <SyncedWorkspace key={session.user.id} session={session} signOut={signOut}>{children}</SyncedWorkspace>;
  if (showSignIn) return <SignIn auth={auth} onGuest={() => setShowSignIn(false)} />;
  return children({ accountAction: { label: 'Sign in', run: () => setShowSignIn(true) } });
}

export function WorkspaceAccessGate({ children }: { children: (access: WorkspaceAccess) => ReactNode }) {
  return authClient ? <ConfiguredAccess auth={authClient}>{children}</ConfiguredAccess> : children({});
}
