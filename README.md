# Dispatch Desk

Dispatch Desk is a solo hackathon MVP for [SNH-WD-02 WebMorph](https://snh.hiringspectov.com/tracks/web-dev/). A fulfillment operator can describe a task and get a workspace organized around that goal.

## Run locally

Use Node.js 22.12 or newer.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. On Windows PowerShell, use `npm.cmd` if script execution is disabled. Run `npm run build` to type-check and build the static app into `dist/`.

## WebMorph demo

1. Enter **Investigate today's failed transactions.** The app opens three simulated failures from today. Select **PAY-2084** to see the gateway timeout, related events, and the suggested reconciliation step. Choose **Mark reviewed** to record the investigation in the demo.
2. Enter **Show me all the transactions that have failed** to include the previous day's failure. Successful and pending payments stay out of both views.
3. Enter **Which orders might miss cutoff?**. Open order **#1041** and prioritize it. It moves to the top of the queue and shows its priority status in **Overview**.
4. In **Shipping risk**, select **#1039**, then choose **Review stock**. The restock workspace opens Canvas carryall with its affected orders visible. Add the shortage to the restock list.
5. Enter **Show shipping delays and low stock** and pick a workspace. Enter the same phrase again to see your choice applied. Try **Show my sales forecast** to see how an unsupported query is handled.
6. Refresh to show that payment reviews, priorities, restock entries, and remembered phrases persist.

## Implementation

React, TypeScript, and Vite render the overview and three task layouts. Shipping risk uses a fixed demo time, pickup cutoffs, estimated prep, and stock availability. Inventory allocates stock in the seeded fulfillment order and ranks products by the number of orders blocked. Payment investigation uses seeded payment outcomes and relative demo days. Rule-based intent detection runs in the browser. Operator changes use browser local storage.

The interface uses Geist and IBM Plex Mono via Fontsource. The [Dispatch Desk icon](src/dispatch-mark.svg) appears in the header and browser tab. Store data is fictional and actions are local to the demo.
