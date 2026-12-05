export type PaymentPeriod = 'all' | 'today' | 'yesterday';
type DemoDay = Exclude<PaymentPeriod, 'all'>;

const failureDetails = {
  declined: {
    reason: 'Insufficient funds',
    detail: 'The card issuer declined authorization because the available balance was too low.',
    code: 'insufficient_funds',
    event: 'Card issuer declined the authorization',
    nextStep: 'Ask the customer to use a different payment method. Record the handoff once it is assigned.',
  },
  timeout: {
    reason: 'Gateway timeout',
    detail: 'The payment gateway timed out while waiting for an authorization response. The final gateway outcome still needs to be reconciled.',
    code: 'gateway_timeout',
    event: 'Gateway response window expired',
    nextStep: 'Check the gateway for an authorization or charge before attempting the payment again.',
  },
  authentication: {
    reason: 'Authentication incomplete',
    detail: 'The cardholder did not complete the verification challenge before the session expired.',
    code: 'authentication_expired',
    event: 'Cardholder verification session expired',
    nextStep: 'Ask the customer to start a new checkout session and complete verification.',
  },
} as const;

type Outcome = { status: 'failed'; cause: keyof typeof failureDetails } | { status: 'succeeded' | 'pending' };
interface PaymentRecord {
  id: string;
  checkout: string;
  minutes: number;
  day: DemoDay;
  amount: number;
  method: string;
  outcome: Outcome;
}

const paymentRecords: PaymentRecord[] = [
  { id: 'PAY-2086', checkout: 'CHK-3091', minutes: 15 * 60 + 26, day: 'today', amount: 1899, method: 'Card', outcome: { status: 'failed', cause: 'declined' } },
  { id: 'PAY-2085', checkout: 'CHK-3090', minutes: 15 * 60 + 14, day: 'today', amount: 2499, method: 'Card', outcome: { status: 'succeeded' } },
  { id: 'PAY-2084', checkout: 'CHK-3089', minutes: 14 * 60 + 52, day: 'today', amount: 1249, method: 'UPI', outcome: { status: 'failed', cause: 'timeout' } },
  { id: 'PAY-2083', checkout: 'CHK-3088', minutes: 14 * 60 + 35, day: 'today', amount: 949, method: 'UPI', outcome: { status: 'pending' } },
  { id: 'PAY-2082', checkout: 'CHK-3087', minutes: 13 * 60 + 8, day: 'today', amount: 3249, method: 'Card', outcome: { status: 'failed', cause: 'authentication' } },
  { id: 'PAY-2075', checkout: 'CHK-3080', minutes: 16 * 60 + 11, day: 'yesterday', amount: 1599, method: 'Card', outcome: { status: 'failed', cause: 'declined' } },
];

export interface Payment extends PaymentRecord {
  events: { label: string; minutes: number; reference?: string }[];
}

export const payments: Payment[] = paymentRecords.map((payment) => ({
  ...payment,
  events: [
    { label: 'Checkout started', minutes: payment.minutes - 2, reference: payment.checkout },
    { label: 'Payment submitted', minutes: payment.minutes - 1, reference: payment.method },
    { label: payment.outcome.status === 'failed' ? failureDetails[payment.outcome.cause].event : 'Payment ' + payment.outcome.status, minutes: payment.minutes },
  ],
}));

export const periodLabels = { all: 'All dates', today: 'Today', yesterday: 'Yesterday' } satisfies Record<PaymentPeriod, string>;

export function getFailedPayments(records: Payment[], period: PaymentPeriod) {
  return records.flatMap(({ outcome, ...payment }) =>
    outcome.status === 'failed' && (period === 'all' || payment.day === period)
      ? [{ ...payment, ...failureDetails[outcome.cause] }]
      : []);
}

export type FailedPayment = ReturnType<typeof getFailedPayments>[number];

export const formatAmount = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
}).format;
