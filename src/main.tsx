import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/geist';
import '@fontsource/ibm-plex-mono/400.css';
import './style.css';
import { PaymentWorkspace } from './PaymentWorkspace';
import { getFailedPayments } from './payments';
import type { PaymentPeriod } from './payments';
import {
  demoTime, detectTask, inventory, inventoryBySku, loadWorkspace, normalize, orders,
  remainingAfterPrep, requestedPaymentPeriod, riskOrders, riskReason, stockBlocked, taskExamples, taskList, taskNames,
  timeLabel, workspaceKey,
} from './store';
import type { Order, Task, View } from './store';

function OrderStatus({ order, prioritized = false }: { order: Order; prioritized?: boolean }) {
  const reason = riskReason(order);
  const status = reason || order.stage;
  return <span className="order-status">
    <span className={'status ' + (reason ? 'warning' : order.stage === 'Ready' ? 'success' : '')}>{status}</span>
    {prioritized && <span className="status success">Prioritized</span>}
  </span>;
}

function PickupBoard() {
  const cutoff = 16 * 60 + 30;
  const nextBatch = orders.filter((order) => order.cutoff === cutoff);
  const laterBatch = orders.length - nextBatch.length;
  return <div className="pickup-board">
    <div className="board-title mono"><span>Pickup schedule</span><span>IST</span></div>
    <div className="pickup-line"><time>16:30</time><span className="pickup-track"><i style={{ width: nextBatch.length / orders.length * 100 + '%' }} /></span><span>{nextBatch.length} orders</span></div>
    <div className="pickup-line"><time>18:00</time><span className="pickup-track late"><i style={{ width: laterBatch / orders.length * 100 + '%' }} /></span><span>{laterBatch} orders</span></div>
    <div className="board-footer mono"><span className="clock-dot" /> <span>{cutoff - demoTime} MIN TO NEXT PICKUP</span></div>
  </div>;
}

function OrderTable({ prioritized }: { prioritized: number[] }) {
  return <div className="table-wrap" tabIndex={0} role="region" aria-label="Open orders table">
    <table>
      <thead><tr><th scope="col">Order</th><th scope="col">Product</th><th scope="col">Destination</th><th scope="col">Pickup</th><th scope="col">Status</th></tr></thead>
      <tbody>{orders.map((order) => <tr key={order.id}>
        <th scope="row" className="mono">#{order.id}</th>
        <td>{inventoryBySku.get(order.sku)?.name}</td>
        <td>{order.destination}</td>
        <td className="mono">{timeLabel(order.cutoff)}</td>
        <td><OrderStatus order={order} prioritized={prioritized.includes(order.id)} /></td>
      </tr>)}</tbody>
    </table>
  </div>;
}

function ShippingWorkspace({ prioritized, selected, onSelect, onPriorityChange, onRestock }: {
  prioritized: number[];
  selected: number | undefined;
  onSelect: (id: number) => void;
  onPriorityChange: (id: number, prioritized: boolean) => void;
  onRestock: (sku: string) => void;
}) {
  const queue = [...riskOrders].sort((left, right) =>
    prioritized.indexOf(right.id) - prioritized.indexOf(left.id) ||
    remainingAfterPrep(left) - remainingAfterPrep(right));
  const order = queue.find((item) => item.id === selected) ?? queue[0];
  const blocked = stockBlocked.has(order.id);
  const alreadyPrioritized = prioritized.includes(order.id);
  const remaining = remainingAfterPrep(order);
  return <div className="shipping-layout">
    <section aria-labelledby="queue-title" className="queue">
      <div className="panel-heading"><h3 id="queue-title">At-risk queue</h3><span className="mono">{queue.length} orders</span></div>
      {queue.map((item) => <button className="queue-item" key={item.id} aria-pressed={item.id === order.id} onClick={() => onSelect(item.id)}>
        <span><strong className="mono">#{item.id}</strong><span className="queue-destination">{item.destination}</span></span>
        <span><span className="queue-cutoff mono">{timeLabel(item.cutoff)}</span><OrderStatus order={item} prioritized={prioritized.includes(item.id)} /></span>
      </button>)}
    </section>
    <section className="order-details" aria-labelledby="detail-title">
      <div className="panel-heading"><h3 id="detail-title">Order details</h3><span className="mono">#{order.id}</span></div>
      <div className="detail-body">
        <div className="detail-summary"><div><p className="mono eyebrow">{order.destination}</p><h4>{inventoryBySku.get(order.sku)?.name}</h4></div><span className="status">{order.quantity} units</span></div>
        <ol className="timeline">
          <li><span><strong>Order received</strong><small>#{order.id} entered the fulfillment queue.</small></span></li>
          <li className="current"><span><strong>{riskReason(order)}</strong><small>{blocked ? 'The remaining stock cannot cover this order.' : `${order.prep} min prep · ${Math.abs(remaining)} min ${remaining < 0 ? 'over the cutoff' : 'to spare'}.`}</small></span></li>
          <li><span><strong>Carrier pickup</strong><small className="mono">{timeLabel(order.cutoff)} IST</small></span></li>
        </ol>
        {blocked ? <button className="primary" onClick={() => onRestock(order.sku)}>Review stock</button>
          : <button className={alreadyPrioritized ? 'secondary' : 'primary'} onClick={() => onPriorityChange(order.id, !alreadyPrioritized)}>
              {alreadyPrioritized ? 'Unprioritize order' : 'Prioritize order'}
            </button>}
      </div>
    </section>
  </div>;
}

function RestockWorkspace({ expanded, onExpand, restock, onRestockChange }: {
  expanded: string | undefined;
  onExpand: (sku: string | undefined) => void;
  restock: Record<string, number>;
  onRestockChange: (sku: string, quantity?: number) => void;
}) {
  return <div className="stock-list">
    <div className="stock-grid stock-header"><span>Product</span><span>In stock</span><span>Needed</span><span>Orders blocked</span><span /></div>
    {inventory.map((product) => {
      const isOpen = expanded === product.sku;
      const listed = restock[product.sku];
      const isListed = listed !== undefined;
      return <section key={product.sku} className={'stock-row' + (isOpen ? ' open' : '')}>
        <button className="stock-grid stock-toggle" aria-expanded={isOpen} aria-controls={'stock-' + product.sku} onClick={() => onExpand(isOpen ? undefined : product.sku)}>
          <span className="stock-product"><strong>{product.name}</strong><small className="mono">{product.sku}{isListed ? ' · Restock listed' : ''}</small></span>
          <span className="mono"><span className="mobile-label">In stock</span>{product.stock}</span>
          <span className="mono"><span className="mobile-label">Needed</span>{product.unitsNeeded}</span>
          <span className="stock-blocked"><span className="mobile-label">Blocked</span><span className={'mono value' + (product.blocked.length ? ' warning-text' : '')}>{product.blocked.length}</span></span>
          <span className="toggle-mark" aria-hidden="true">{isOpen ? '−' : '+'}</span>
        </button>
        <div id={'stock-' + product.sku} hidden={!isOpen} className="stock-details">
          <div><h3>Affected orders</h3>
            {product.blocked.length ? <ul>{product.blocked.map((order) => <li key={order.id}><span className="mono">#{order.id}</span><span>{order.destination}</span><span>{order.quantity} units</span></li>)}</ul> : <p>Stock covers all open orders.</p>}
          </div>
          {(isListed || product.shortage > 0) && <div className="restock-action">
            <p><strong>{listed ?? product.shortage} units</strong> {isListed ? 'on the restock list' : 'to cover open orders'}</p>
            <button className={isListed ? 'secondary' : 'primary'} onClick={() => onRestockChange(product.sku, isListed ? undefined : product.shortage)}>
              {isListed ? 'Remove from restock list' : 'Add to restock list'}
            </button>
          </div>}
        </div>
      </section>;
    })}
  </div>;
}

const pageTitles = { overview: 'Today’s dispatch', shipping: 'Shipping risk', restock: 'Restock planning', payments: 'Failed transactions' };
const pageDescriptions = {
  overview: 'Review open orders and get the right work done before pickup.',
  shipping: 'Review orders at risk and move urgent work up the queue.',
  restock: 'See which stock shortages are holding up the most orders.',
  payments: 'Find why payments failed and review the next step for each transaction.',
};
const workTitles = { overview: 'Open orders', shipping: 'Orders at risk', restock: 'Restock candidates', payments: 'Failed payments' };

function App() {
  const [workspace, setWorkspace] = useState(loadWorkspace);
  const [view, setView] = useState<View>('overview');
  const [command, setCommand] = useState('');
  const [activePhrase, setActivePhrase] = useState('');
  const [choices, setChoices] = useState<Task[] | null>(null);
  const [unsupported, setUnsupported] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [storageWarning, setStorageWarning] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<number>();
  const [expandedProduct, setExpandedProduct] = useState<string>();
  const [paymentPeriod, setPaymentPeriod] = useState<PaymentPeriod>('all');
  const paymentCount = getFailedPayments(paymentPeriod).length;
  const workspaceCounts = {
    overview: orders.length + ' orders',
    shipping: workspace.prioritized.length + ' prioritized',
    restock: Object.keys(workspace.restock).length + ' on restock list',
    payments: paymentCount + (paymentCount === 1 ? ' failure' : ' failures'),
  };

  useEffect(() => {
    try {
      localStorage.setItem(workspaceKey, JSON.stringify(workspace));
    } catch {
      setStorageWarning(true);
    }
  }, [workspace]);

  function openTask(task: Task, phrase: string) {
    setView(task);
    setCommand(phrase);
    setActivePhrase(phrase);
    setChoices(null);
    setUnsupported(false);
    if (task === 'payments') setPaymentPeriod(requestedPaymentPeriod(phrase));
    setFeedback(taskNames[task] + ' workspace opened.');
  }

  function runTask(phrase: string) {
    setCommand(phrase);
    const match = detectTask(phrase, workspace.remembered);
    switch (match.kind) {
      case 'match':
        openTask(match.task, phrase);
        break;
      case 'ambiguous':
        setActivePhrase(phrase);
        setChoices(match.tasks);
        setUnsupported(false);
        setFeedback('Choose a workspace for this request.');
        break;
      case 'unsupported':
        setActivePhrase('');
        setChoices(null);
        setUnsupported(true);
        setFeedback('');
        break;
    }
  }

  function chooseTask(task: Task) {
    const key = normalize(activePhrase);
    if (key) setWorkspace((current) => ({ ...current, remembered: { ...current.remembered, [key]: task } }));
    openTask(task, activePhrase);
    setFeedback(key ? 'Choice saved for this request.' : taskNames[task] + ' workspace opened.');
  }

  function showOverview() {
    setView('overview');
    setChoices(null);
    setUnsupported(false);
    setActivePhrase('');
    setCommand('');
    setFeedback('');
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    runTask(command.trim());
  }

  return <>
    <a className="skip-link" href="#main">Skip to workspace</a>
    <header className="topbar">
      <div className="shell topbar-inner">
        <button type="button" className="brand" onClick={showOverview}><span className="brand-mark" aria-hidden="true" />Dispatch<span className="brand-light"> Desk</span></button>
        <nav aria-label="Main navigation"><button className="nav-button" aria-current={view === 'overview' ? 'page' : undefined} onClick={showOverview}>Overview</button></nav>
        <div className="store-name"><span className="clock-dot" /> Northline Goods<span className="store-divider" /><span className="mono demo-label">DEMO STORE</span></div>
      </div>
    </header>
    <main id="main" className="shell">
      <section className={'intro ' + (view === 'overview' ? 'intro-overview' : 'intro-task')} aria-labelledby="page-title">
        <div>
          <p className="eyebrow mono">{view === 'payments' ? 'Payments workspace' : 'Fulfillment workspace'}</p>
          <h1 id="page-title">{pageTitles[view]}</h1>
          <p className="intro-copy">{pageDescriptions[view]}</p>
        </div>
        {view === 'overview' && <PickupBoard />}
      </section>
      <section className="command-panel" aria-labelledby="command-title">
        <div className="command-meta"><label className="mono" id="command-title" htmlFor="task-command">Task command</label><span className="mono demo-clock">DEMO CLOCK · {timeLabel(demoTime)} IST</span></div>
        <form onSubmit={handleSubmit}>
          <div className="command-field"><span aria-hidden="true" className="prompt-mark mono">›</span><input id="task-command" value={command} onChange={(event) => {
            setCommand(event.target.value);
            setUnsupported(false);
          }} aria-describedby={unsupported ? 'command-guidance' : undefined} placeholder="What do you need to do?" required maxLength={180} /></div>
          <button className="run-button" type="submit">Run task <span className="key-icon" aria-hidden="true">↵</span></button>
        </form>
        <div role="status" id="command-guidance" className="command-guidance">{unsupported ? 'This request has no matching workspace. Try one of the tasks below.' : ''}</div>
        <div className="command-examples">{taskList.map((task) => <button type="button" key={task} onClick={() => openTask(task, taskExamples[task])}>{taskExamples[task]}</button>)}</div>
      </section>

      {choices && <section className="choose-task" aria-label="Choose a task">
        <div><strong>Which workspace should open?</strong><p>{activePhrase ? 'Your choice is saved for this request.' : 'Choose a workspace to continue.'}</p></div>
        <div className="choice-buttons">{choices.map((task) => <button className="secondary" key={task} onClick={() => chooseTask(task)}>{taskNames[task]}</button>)}
          <button className="text-button" onClick={() => { setChoices(null); setFeedback(''); }}>Cancel</button></div>
      </section>}
      {view !== 'overview' && <div className="task-strip"><span className="active-task"><span className="clock-dot" /><strong>{taskNames[view]}</strong></span><button className="text-button" onClick={() => {
        setChoices(choices ? null : taskList);
        setUnsupported(false);
      }} aria-expanded={choices !== null}>Change task</button></div>}
      <div role="status" className={feedback || storageWarning ? 'feedback' : 'feedback empty'}>{storageWarning ? 'Browser storage is unavailable. Changes last until refresh.' : feedback}</div>

      {view === 'overview' && <div className="stats" aria-label="Fulfillment summary">
        <div><span className="mono">Open orders</span><strong>{orders.length}</strong></div>
        <div><span className="mono">At risk</span><strong className="warning-text">{riskOrders.length}</strong></div>
        <div><span className="mono">Blocked by stock</span><strong>{stockBlocked.size}</strong></div>
      </div>}

      <section className="workspace" aria-labelledby="workspace-title">
        <div className="workspace-heading"><h2 id="workspace-title">{workTitles[view]}</h2><span className="mono">{workspaceCounts[view]}</span></div>
        {view === 'overview' && <OrderTable prioritized={workspace.prioritized} />}
        {view === 'shipping' && <ShippingWorkspace prioritized={workspace.prioritized} selected={selectedOrder} onSelect={setSelectedOrder}
          onPriorityChange={(id, prioritized) => {
            setWorkspace((current) => {
              if (current.prioritized.includes(id) === prioritized) return current;
              return {
                ...current,
                prioritized: prioritized ? [...current.prioritized, id] : current.prioritized.filter((orderId) => orderId !== id),
              };
            });
            setFeedback(prioritized
              ? 'Order #' + id + ' moved to the top of the queue.'
              : 'Priority removed from order #' + id + '.');
          }}
          onRestock={(sku) => {
            setExpandedProduct(sku);
            openTask('restock', taskExamples.restock);
          }} />}
        {view === 'restock' && <RestockWorkspace expanded={expandedProduct} onExpand={setExpandedProduct} restock={workspace.restock} onRestockChange={(sku, quantity) => {
          setWorkspace((current) => {
            const restock = { ...current.restock };
            if (quantity === undefined) delete restock[sku];
            else restock[sku] = quantity;
            return { ...current, restock };
          });
          const productName = inventoryBySku.get(sku)?.name;
          setFeedback(quantity === undefined
            ? productName + ' removed from the restock list.'
            : quantity + ' units of ' + productName + ' added to the restock list.');
        }} />}
        {view === 'payments' && <PaymentWorkspace period={paymentPeriod} onPeriodChange={setPaymentPeriod} reviewed={workspace.reviewedPayments} onReview={(id) => {
          setWorkspace((current) => current.reviewedPayments.includes(id) ? current : { ...current, reviewedPayments: [...current.reviewedPayments, id] });
          setFeedback('Review recorded for ' + id + '.');
        }} />}
      </section>
    </main>
  </>;
}

createRoot(document.getElementById('root')!).render(<App />);
