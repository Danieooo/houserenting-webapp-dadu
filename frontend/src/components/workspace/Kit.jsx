import { useId, useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, ReceiptText, Search, Star, X } from 'lucide-react';
import { formatCurrency, formatDate, formatMonth, ROOM_STATUS_LABELS } from '../../lib/utils';
import './workspace.css';

export function Heading({ title, back, count, children }) {
  return (
    <header className="desk-heading">
      <div>
        {back && <Link className="round-action" to={back} aria-label="Quay lại"><ArrowLeft size={20} /></Link>}
        <h1>{title}</h1>
        {count != null && <span className="desk-count">{count}</span>}
      </div>
      {children && <div className="desk-tools">{children}</div>}
    </header>
  );
}

export function Panel({ title, icon: Icon, tone = 'blue', children, className = '' }) {
  return (
    <section className={`desk-panel ${className}`}>
      <h2>{Icon && <span className={`bubble ${tone}`}><Icon size={20} /></span>}{title}</h2>
      {children}
    </section>
  );
}

export function Empty({ icon: Icon, title, children }) {
  return <section className="desk-empty"><span className="bubble blue"><Icon size={26} /></span><h2>{title}</h2>{children && <p>{children}</p>}</section>;
}

export function DetailList({ items }) {
  return <dl className="desk-facts">{items.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>;
}

export function SearchBox({ value, onChange, label }) {
  return (
    <label className="desk-search"><span className="bubble pink"><Search size={16} /></span>
      <input type="search" value={value} onChange={event => onChange(event.target.value)} aria-label={label} placeholder={`${label}…`} />
    </label>
  );
}

export function RoomBadge({ status }) {
  const tone = { AVAILABLE: 'sage', OCCUPIED: 'pink', MAINTENANCE: 'gold' }[status];
  return <span className={`tag ${tone}`}>{ROOM_STATUS_LABELS[status] || status}</span>;
}

export function Representative({ tenant, onSelect }) {
  const label = tenant.isRepresentative ? 'Đại diện phòng' : 'Chọn làm đại diện phòng';
  return <button className="rep" aria-pressed={tenant.isRepresentative} title={label} aria-label={label} onClick={() => onSelect(tenant.id)}>
    <Star size={18} fill={tenant.isRepresentative ? '#ffda58' : 'none'} />
  </button>;
}

export function InvoiceHistory({ invoices = [] }) {
  return (
    <Panel title="Lịch sử hóa đơn" icon={ReceiptText} tone="gold" className="sand-panel">
      {!invoices.length && <p className="desk-note">Chưa có hóa đơn nào được tạo</p>}
      {invoices.map(inv => (
        <Link key={inv.id} to={`/invoices/${inv.id}`} className="desk-history">
          <span>{formatMonth(inv.month, inv.year)}{inv.createdAt && <small>{formatDate(inv.createdAt)}</small>}</span>
          <span className={`tag ${inv.paid ? 'sage' : 'gold'}`}>{inv.paid ? 'Đã tất toán' : 'Chưa thu'}</span>
          <strong>{formatCurrency(inv.totalAmount)}</strong><ArrowUpRight size={17} />
        </Link>
      ))}
    </Panel>
  );
}

export function Dialog({ title, onClose, busy, children, wide }) {
  const ref = useRef(null);
  const titleId = useId();
  useLayoutEffect(() => {
    const modal = ref.current;
    modal.showModal();
    return () => modal.close();
  }, []);
  return (
    <dialog ref={ref} className={`desk-dialog${wide ? ' wide' : ''}`} aria-labelledby={titleId}
      onCancel={e => { e.preventDefault(); if (!busy) onClose(); }}>
      <header><h2 id={titleId}>{title}</h2>
        <button type="button" className="round-action" aria-label="Đóng" disabled={busy} onClick={onClose}><X size={18} /></button>
      </header>
      {children}
    </dialog>
  );
}

export function FormActions({ onClose, busy, children, testId, disabled }) {
  return <footer className="desk-actions">
    <button type="button" className="dadu-pill" disabled={busy} onClick={onClose}>Hủy</button>
    <button type="submit" className="dadu-pill dark" disabled={busy || disabled} data-testid={testId}>{children}</button>
  </footer>;
}

export function FormField({ label, name, register, errors, prefix, children, ...props }) {
  const control = { ...register(name), id: `${prefix}-${name}`, 'data-testid': `${prefix}-${name}`, ...props };
  return <div className="desk-field">
    <label htmlFor={control.id}>{label}</label>
    {children ? <select {...control}>{children}</select> : <input {...control} />}
    {errors[name] && <small role="alert">{errors[name].message}</small>}
  </div>;
}
