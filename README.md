# Dispatch Desk

Dispatch Desk is a store operations dashboard for investigating failed payments, managing shipments at risk, and planning restocks. An operator can enter a request in plain language and go straight from the overview to the records and actions they need.

**[Open the live demo](https://web-morph-zeta.vercel.app/)**

## Try the demo

The demo opens in guest mode with sample orders, inventory, and payment events. You can start without an account. Enter one of these requests in **Task command** and select **Run task**.

| Request | What you can do |
| --- | --- |
| `Investigate today's failed transactions.` | Open **PAY-2084** to trace the gateway timeout, review related events, and see the suggested resolution. Select **Mark reviewed** to record your review. |
| `Which orders might miss cutoff?` | Open **#1041** to compare its prep time with the pickup deadline. Prioritize the order to move it up the queue or unprioritize it to undo the change. |
| `What should I restock today?` | Open **Canvas carryall** to see which orders are blocked and how many units are needed. Add or remove the item from the restock list. |

Try `Show shipping delays and low stock` to see how Dispatch Desk handles an ambiguous request. Choose **Shipping risk** when prompted. The next time you enter that request, the app opens your chosen workspace directly.

Guest changes stay in the browser. Select **Sign in** to use an account-backed workspace that syncs priorities, restock entries, payment reviews, and remembered choices across browsers.

## Architecture and tech stack

- **Frontend.** React and TypeScript render the overview and task-specific workspaces. Intent matching runs in the browser using rules, so switching views requires no API call.
- **API.** A TypeScript function on Vercel serves `/api/workspace`. `GET` loads the catalog and saved workspace state in one request. `POST` validates and applies workspace actions. Vite uses the same handler in development.
- **Data and authentication.** Supabase Auth handles sign-in. The API verifies the caller’s access token, and PostgreSQL row-level security limits workspace reads and writes to the caller’s account.

## Run locally

Use Node.js 22.12 or newer.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite to run the guest demo.

For local sign-in and sync, start Docker and run `npx supabase start`. Copy `.env.example` to `.env.local`, fill in the local project URL and publishable or anon key from `npx supabase status`, then restart Vite. If you create an account, confirm it through the local mail inbox listed by the CLI.

## Verification

- `npm test` runs the workspace integration test against embedded PostgreSQL and checks persistence and account isolation.
- `npm run build` type-checks the project and writes the production build to `dist/`.

## License

[MIT](LICENSE)
