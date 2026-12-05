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

## Implementation

Built with React, TypeScript, and Vite. The app uses rule-based intent detection and fictional store and payment data. Reviews, order priorities, restock entries, and task choices persist in browser storage.
