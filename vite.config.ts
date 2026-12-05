import { defineConfig, loadEnv } from 'vite';
import type { IncomingMessage } from 'node:http';
import { bodyLimit, handleWorkspace } from './server/workspace';

async function receiveBody(request: IncomingMessage) {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    chunks.push(Buffer.from(chunk));
    size += chunks[chunks.length - 1].length;
    if (size > bodyLimit) return null;
  }
  return Buffer.concat(chunks).toString('utf8');
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_SUPABASE_');
  return {
    plugins: [{
      name: 'dispatch-local-api',
      configureServer(server) {
        server.middlewares.use(async (incoming, outgoing, next) => {
          if (incoming.url?.split('?')[0] !== '/api/workspace') return next();
          try {
            const method = incoming.method || 'GET';
            const body = method === 'POST' ? await receiveBody(incoming) : undefined;
            const headers = new Headers();
            for (const [name, value] of Object.entries(incoming.headers)) {
              if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(', ') : value);
            }
            const result = body === null
              ? Response.json({ error: 'The action is too large.' }, { status: 413 })
              : await handleWorkspace(new Request('http://localhost/api/workspace', { method, headers, body }), {
                url: env.VITE_SUPABASE_URL,
                key: env.VITE_SUPABASE_PUBLISHABLE_KEY,
              });
            outgoing.writeHead(result.status, Object.fromEntries(result.headers));
            outgoing.end(await result.text());
          } catch {
            outgoing.writeHead(500, { 'content-type': 'application/json' });
            outgoing.end(JSON.stringify({ error: 'The local API could not handle the request.' }));
          }
        });
      },
    }],
  };
});
