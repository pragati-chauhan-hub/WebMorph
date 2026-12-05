# Dispatch Desk

Dispatch Desk is a store operations dashboard built for [SNH-WD-02 WebMorph](https://snh.hiringspectov.com/tracks/web-dev/). Enter a task in plain language and the dashboard changes its layout, navigation, and actions to help you investigate payments, prioritize shipments, or plan a restock.

## Run locally

Use Node.js 22.12 or newer.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. If PowerShell blocks `npm.ps1`, run `npm.cmd ci` and `npm.cmd run dev` instead. Use `npm run build` to type-check and generate the production build in `dist/`.

## WebMorph demo

1. **Investigate today's failed transactions.** Open **PAY-2084** to inspect the gateway timeout, related events, and suggested next step. Select **Mark reviewed** to record the review.
2. **Which orders might miss cutoff?** Select **#1041** and prioritize it to move it to the top of the shipping queue.
3. **What should I restock today?** Expand **Canvas carryall** to see which orders it blocks, then add the shortage to the restock list. You can also reach this product by selecting order **#1039** in the shipping queue and choosing **Review stock**.

Try **Show shipping delays and low stock** to see how the app handles an ambiguous request. It offers both matching workspaces and remembers your choice the next time you use that phrase. Unsupported requests show guidance beside the input.

## Signed-in workspaces

The guest demo runs with the bundled store data and browser-local saves. To test sign-in and synced saves locally:

1. Start a Docker-compatible runtime. From the project directory, run `npx supabase start`. The CLI applies the migration in `supabase/migrations/` and loads `supabase/seed.sql`.
2. Copy `.env.example` to `.env.local`. Set the Supabase URL and its local publishable or anon key from `npx supabase status`.
3. Start `npm run dev` and use **Sign in → Create an account**. Open the confirmation email in the local mail inbox printed by the CLI. Use **Try demo** to return to the guest workspace.

## Architecture

React and TypeScript render the three workspaces. Intent matching and display ordering run in the browser. Signed-in users load the catalog and saved state in one request to `GET /api/workspace`. Actions use `POST /api/workspace`. The API verifies the Supabase Auth token and PostgreSQL row-level security protects each account's reviews, priorities, restock entries, and task choices.

The app uses simulated orders, inventory, and payment events. Vite runs the same API handler locally that the Vercel function uses in deployment.

Run `npm test` to verify workspace actions and account isolation. The tests apply the real schema and seed in an embedded PostgreSQL instance and use a local stand-in for the Supabase HTTP endpoints.

## Deployment

Apply the SQL migration and seed to the hosted Supabase project. Set its Auth site URL to the deployed app URL. Import this repository into Vercel as a Vite project and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in the Vercel environment. Use the publishable key for these variables.
