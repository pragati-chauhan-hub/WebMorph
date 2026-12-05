import type { Payment, PaymentPeriod } from './payments';

export type Task = 'shipping' | 'restock' | 'payments';
export type View = 'overview' | Task;
type Stage = 'Packing' | 'Picking' | 'Ready';

export interface Product {
  sku: string;
  name: string;
  stock: number;
}

export const products: Product[] = [
  { sku: 'CN-041', name: 'Canvas carryall', stock: 3 },
  { sku: 'ST-228', name: 'Stoneware mug', stock: 5 },
  { sku: 'LN-119', name: 'Linen notebook', stock: 18 },
  { sku: 'DS-071', name: 'Desk tray', stock: 14 },
  { sku: 'TP-234', name: 'Travel pouch', stock: 24 },
  { sku: 'CL-016', name: 'Cotton throw', stock: 11 },
];

export interface Order {
  id: number;
  destination: string;
  sku: string;
  quantity: number;
  cutoff: number;
  prep: number;
  stage: Stage;
}

const pickup = 16 * 60 + 30;
export const demoTime = 15 * 60 + 40;
export const orders: Order[] = [
  { id: 1042, destination: 'Pune', sku: 'LN-119', quantity: 2, cutoff: pickup, prep: 58, stage: 'Packing' },
  { id: 1041, destination: 'Mumbai', sku: 'CN-041', quantity: 3, cutoff: pickup, prep: 40, stage: 'Picking' },
  { id: 1040, destination: 'Bengaluru', sku: 'DS-071', quantity: 3, cutoff: pickup, prep: 42, stage: 'Packing' },
  { id: 1039, destination: 'Surat', sku: 'CN-041', quantity: 4, cutoff: pickup, prep: 27, stage: 'Picking' },
  { id: 1038, destination: 'Hyderabad', sku: 'ST-228', quantity: 5, cutoff: pickup, prep: 26, stage: 'Picking' },
  { id: 1037, destination: 'Chennai', sku: 'CL-016', quantity: 1, cutoff: 18 * 60, prep: 25, stage: 'Ready' },
  { id: 1036, destination: 'Jaipur', sku: 'CN-041', quantity: 2, cutoff: pickup, prep: 22, stage: 'Picking' },
  { id: 1035, destination: 'Ahmedabad', sku: 'ST-228', quantity: 2, cutoff: pickup, prep: 29, stage: 'Picking' },
  { id: 1034, destination: 'Kochi', sku: 'TP-234', quantity: 3, cutoff: pickup, prep: 32, stage: 'Packing' },
  { id: 1033, destination: 'Delhi', sku: 'CN-041', quantity: 2, cutoff: 18 * 60, prep: 30, stage: 'Picking' },
  { id: 1032, destination: 'Kolkata', sku: 'LN-119', quantity: 4, cutoff: 18 * 60, prep: 35, stage: 'Picking' },
  { id: 1031, destination: 'Indore', sku: 'TP-234', quantity: 2, cutoff: 18 * 60, prep: 20, stage: 'Packing' },
  { id: 1030, destination: 'Nagpur', sku: 'CL-016', quantity: 2, cutoff: 18 * 60, prep: 19, stage: 'Picking' },
  { id: 1029, destination: 'Goa', sku: 'LN-119', quantity: 1, cutoff: 18 * 60, prep: 23, stage: 'Packing' },
  { id: 1028, destination: 'Lucknow', sku: 'DS-071', quantity: 3, cutoff: 18 * 60, prep: 30, stage: 'Picking' },
  { id: 1027, destination: 'Mysuru', sku: 'CL-016', quantity: 2, cutoff: 18 * 60, prep: 24, stage: 'Packing' },
  { id: 1026, destination: 'Noida', sku: 'TP-234', quantity: 4, cutoff: 18 * 60, prep: 34, stage: 'Picking' },
  { id: 1025, destination: 'Thane', sku: 'LN-119', quantity: 2, cutoff: 18 * 60, prep: 17, stage: 'Packing' },
  { id: 1024, destination: 'Vadodara', sku: 'DS-071', quantity: 1, cutoff: 18 * 60, prep: 28, stage: 'Picking' },
  { id: 1023, destination: 'Nashik', sku: 'CL-016', quantity: 3, cutoff: 18 * 60, prep: 20, stage: 'Ready' },
];

export const taskNames = { shipping: 'Shipping risk', restock: 'Restock', payments: 'Failed transactions' } satisfies Record<Task, string>;
export const taskList: Task[] = ['shipping', 'restock', 'payments'];
export const taskExamples = {
  shipping: 'Which orders might miss cutoff?',
  restock: 'What should I restock today?',
  payments: "Investigate today's failed transactions.",
} satisfies Record<Task, string>;

export interface Catalog {
  orders: Order[];
  products: Product[];
  payments: Payment[];
}

export interface Workspace {
  prioritized: number[];
  restock: Record<string, number>;
  remembered: Record<string, Task>;
  reviewedPayments: string[];
  intentVersion: 2;
}

export const workspaceKey = 'dispatch-desk.v1';
const emptyWorkspace: Workspace = { prioritized: [], restock: {}, remembered: {}, reviewedPayments: [], intentVersion: 2 };

export function loadWorkspace(): Workspace {
  try {
    const saved = JSON.parse(localStorage.getItem(workspaceKey) ?? 'null') as Partial<Workspace> | null;
    const remembered = saved?.remembered ?? {};
    // Older versions could save a fulfillment choice for an unsupported payment query.
    const usableChoices = saved?.intentVersion === 2
      ? remembered
      : Object.fromEntries(Object.entries(remembered).filter(([phrase]) => !isFailedPaymentQuery(phrase)));
    return { ...emptyWorkspace, ...saved, remembered: usableChoices, intentVersion: 2 };
  } catch {
    return emptyWorkspace;
  }
}

export function normalize(phrase: string) {
  return phrase.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

const paymentTerms = /\b(payments?|transactions?|checkouts?|gateway|upi|charges?|refunds?)\b/;
const paymentFailureTerms = /\b(fail(?:ed|ure|ures|ing|s)?|declin(?:e|ed|es)|time\s?outs?|unsuccessful|rejected|insufficient funds)\b/;

function isFailedPaymentQuery(key: string) {
  return paymentTerms.test(key) && paymentFailureTerms.test(key);
}

export function requestedPaymentPeriod(phrase: string): PaymentPeriod {
  const key = normalize(phrase);
  const today = /\btoday\b/.test(key);
  const yesterday = /\byesterday\b/.test(key);
  if (today === yesterday) return 'all';
  return today ? 'today' : 'yesterday';
}

type TaskMatch = { kind: 'match'; task: Task } | { kind: 'ambiguous'; tasks: Task[] } | { kind: 'unsupported' };

export function detectTask(phrase: string, remembered: Workspace['remembered']): TaskMatch {
  const key = normalize(phrase);
  if (Object.hasOwn(remembered, key) && taskList.includes(remembered[key])) return { kind: 'match', task: remembered[key] };
  const matches = {
    shipping: /\b(cut\s?offs?|late|delays?|pick\s?up|shipping|ship|deadlines?|dispatch|overdue)\b/.test(key),
    restock: /\b(re\s?stock|inventory|replenish|stock|shortages?|backorders?)\b/.test(key),
    payments: isFailedPaymentQuery(key),
  };
  const tasks = taskList.filter((task) => matches[task]);
  if (tasks.length > 1) return { kind: 'ambiguous', tasks };
  if (tasks.length === 1) return { kind: 'match', task: tasks[0] };
  return { kind: 'unsupported' };
}

export const timeLabel = (minutes: number) => {
  const hour = Math.floor(minutes / 60);
  return `${hour % 12 || 12}:${String(minutes % 60).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
};

export const remainingAfterPrep = (order: Order) => order.cutoff - demoTime - order.prep;

export function buildStore({ orders, products }: Pick<Catalog, 'orders' | 'products'>) {
  const demandBySku = new Map<string, Order[]>();
  for (const order of orders) {
    const demand = demandBySku.get(order.sku) ?? [];
    demand.push(order);
    demandBySku.set(order.sku, demand);
  }
  const inventory = products.map((product) => {
    const demand = demandBySku.get(product.sku) ?? [];
    let remainingStock = product.stock;
    const blocked = demand.filter((order) => {
      if (order.quantity > remainingStock) return true;
      remainingStock -= order.quantity;
      return false;
    });
    const unitsNeeded = demand.reduce((total, order) => total + order.quantity, 0);
    return { ...product, blocked, unitsNeeded, shortage: Math.max(0, unitsNeeded - product.stock) };
  }).sort((left, right) => right.blocked.length - left.blocked.length || right.shortage - left.shortage);
  const inventoryBySku = new Map(inventory.map((item) => [item.sku, item]));
  const stockBlocked = new Set(inventory.flatMap((item) => item.blocked.map((order) => order.id)));
  const reasons = new Map(orders.map((order) => {
    const remaining = remainingAfterPrep(order);
    let reason = '';
    if (stockBlocked.has(order.id)) reason = 'Awaiting stock';
    else if (order.stage !== 'Ready') {
      if (remaining < 0) reason = 'Prep exceeds time left';
      else if (remaining <= 10) reason = 'Tight packing window';
    }
    return [order.id, reason];
  }));
  const riskOrders = orders.filter((order) => reasons.get(order.id));
  return { orders, inventory, inventoryBySku, stockBlocked, reasons, riskOrders };
}

export type StoreData = ReturnType<typeof buildStore>;
