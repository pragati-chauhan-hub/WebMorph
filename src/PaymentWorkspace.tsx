import { useRef, useState } from 'react';
import { formatAmount, periodLabels } from './payments';
import type { FailedPayment, PaymentPeriod } from './payments';
import { timeLabel } from './store';

const periods: PaymentPeriod[] = ['all', 'today', 'yesterday'];

export function PaymentWorkspace({ period, onPeriodChange, reviewed, onReview, failures, saving }: {
  period: PaymentPeriod;
  onPeriodChange: (period: PaymentPeriod) => void;
  reviewed: string[];
  onReview: (id: string) => void;
  failures: FailedPayment[];
  saving: boolean;
}) {
  const [selectedId, setSelectedId] = useState<string>();
  const investigation = useRef<HTMLElement>(null);
  const selected = failures.find((payment) => payment.id === selectedId) ?? failures[0];

  return <div className="payments-workspace">
    <div className="payment-toolbar">
      <p>Simulated payments · times in IST</p>
      <label>Period <select value={period} onChange={(event) => onPeriodChange(event.target.value as PaymentPeriod)}>
        {periods.map((option) => <option key={option} value={option}>{periodLabels[option]}</option>)}
      </select></label>
    </div>
    {failures.length ? <>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Failed payments table">
        <table className="payment-table">
          <thead><tr><th scope="col">Transaction</th><th scope="col">Failure reason</th><th scope="col">Amount</th><th scope="col">Failed at</th><th scope="col">Review</th></tr></thead>
          <tbody>{failures.map((payment) => <tr className={payment.id === selected?.id ? 'selected' : undefined} key={payment.id}>
            <th scope="row"><button type="button" className="text-button mono payment-id" aria-pressed={payment.id === selected?.id} onClick={() => {
              setSelectedId(payment.id);
              investigation.current?.focus();
            }}>{payment.id}</button><small>{payment.method}</small></th>
            <td><span className="status warning">{payment.reason}</span></td>
            <td className="mono">{formatAmount(payment.amount)}</td>
            <td className="mono">{periodLabels[payment.day]}, {timeLabel(payment.minutes)}</td>
            <td><span className={reviewed.includes(payment.id) ? 'status success' : 'status'}>{reviewed.includes(payment.id) ? 'Reviewed' : 'Needs review'}</span></td>
          </tr>)}</tbody>
        </table>
      </div>
      {selected && <section className="payment-detail" tabIndex={-1} ref={investigation} aria-labelledby="investigation-title">
        <div className="panel-heading">
          <h3 id="investigation-title">Investigation <span className="mono">{selected.id}</span></h3>
          <span className="status warning">Failed</span>
        </div>
        <nav className="payment-nav mono" aria-label="Investigation sections">
          <a href="#payment-cause">Root cause</a><a href="#payment-events">Related events</a><a href="#payment-resolution">Resolution</a>
        </nav>
        <div className="payment-detail-grid">
          <section id="payment-cause" aria-labelledby="cause-title">
            <h4 id="cause-title">Root cause</h4><p><strong>{selected.reason}</strong></p>
            <p>{selected.detail}</p><code>{selected.code}</code>
          </section>
          <section id="payment-events" aria-labelledby="events-title">
            <h4 id="events-title">Related events</h4>
            <ol className="timeline">
              {selected.events.map((event, i) => <li key={event.minutes + event.label} className={i === selected.events.length - 1 ? 'current' : undefined}>
                <span><strong>{event.label}</strong><small className="mono">{timeLabel(event.minutes)}{event.reference && ' · ' + event.reference}</small></span>
              </li>)}
            </ol>
          </section>
          <section id="payment-resolution" aria-labelledby="resolution-title">
            <h4 id="resolution-title">Resolution</h4>
            <p>{selected.nextStep}</p>
            <button className="primary" disabled={saving || reviewed.includes(selected.id)} onClick={() => onReview(selected.id)}>
              {reviewed.includes(selected.id) ? 'Reviewed' : 'Mark reviewed'}
            </button>
          </section>
        </div>
      </section>}
    </> : <p className="payment-empty">No failed payments in this period.</p>}
  </div>;
}
