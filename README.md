# Dispatch Desk

Dispatch Desk is an adaptive dashboard for store operations. A fulfillment team investigating a failed payment, checking a shipping deadline, or planning a restock needs different information for each task. Enter a request in plain language and Dispatch Desk switches from the overview to a workspace with the relevant records, navigation, and actions.

**[Open the live demo](https://web-morph-zeta.vercel.app/)** · [SNH-WD-02 WebMorph challenge](https://snh.hiringspectov.com/tracks/web-dev/)

## Try it in two minutes

Enter a command in **Task command** and select **Run task**.

| Try this command | What to explore |
| --- | --- |
| `Investigate today's failed transactions.` | The list shows failed payments for the requested period and the reason for each failure. Open **PAY-2084** to see the gateway timeout, related events, and suggested resolution, then select **Mark reviewed**. |
| `Which orders might miss cutoff?` | Open **#1041** to see its prep time and pickup deadline. Select **Prioritize order** to move it up the queue, then **Unprioritize order** to undo the change. |
| `What should I restock today?` | Open **Canvas carryall** to see the shortage and the orders it blocks. Add the suggested quantity to the restock list, then remove it to undo the change. |

For an example of how the interface adapts to feedback, run `Show shipping delays and low stock`. When the app offers two matching workspaces, choose **Shipping risk**. Run the same command again and it opens that workspace directly.

## Guest demo and signed-in workspace

| Mode | How to start | Where changes are saved |
| --- | --- | --- |
| **Guest demo** | Open the app and start using it. No account required. | In the current browser using local storage. |
| **Signed-in workspace** | Select **Sign in** and use an email and password. | In Supabase under your account. Sign in with the same account on another browser to see your saved changes. |

Both modes use a fictional store catalog with simulated orders, inventory, and payment events. Guest changes stay in the guest workspace when you sign in. To verify account sync, prioritize an order while signed in, then sign in with the same account in a private window and check the order there.

## Architecture and tech stack

- **Frontend** · React, TypeScript, and Vite. Rule-based intent matching runs in the browser, so switching workspaces takes no network request. Each workspace brings the relevant queue and actions into view.
- **Backend** · A TypeScript function on Vercel serves `/api/workspace`. `GET` loads the catalog and account state in one request. `POST` validates and applies individual actions. Vite uses the same handler during local development.
- **Database and auth** · Supabase Auth handles email and password sign-in. The API verifies the access token and queries PostgreSQL as the signed-in user. Row-level security scopes payment reviews, shipping priorities, restock entries, and remembered task choices to that account.

## Run locally

Use Node.js 22.12 or newer.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The guest demo works with this setup. If PowerShell blocks `npm.ps1`, run `npm.cmd ci` and `npm.cmd run dev`.

To enable sign-in locally, start Docker and run `npx supabase start`. The CLI applies the [database migration](supabase/migrations/202612050001_dispatch_desk.sql) and loads the [demo seed](supabase/seed.sql). Copy [`.env.example`](.env.example) to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` using the local URL and publishable or anon key from `npx supabase status`. Restart Vite. If you create an account, use the local mail inbox printed by the CLI to confirm it.

```sh
npm test
npm run build
```

The integration test applies the schema and seed to an embedded PostgreSQL instance and checks that workspace actions persist and remain isolated by account. The build type-checks the project and writes production assets to `dist/`.

## License

[MIT](LICENSE)
