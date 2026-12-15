import { AlertCircle, CheckCircle2, ChevronRight, Search, X, type LucideIcon } from "lucide-react";
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Pagination } from "./AdminV2Table";
import "./operations.css";

const PAGE_SIZE = 8;

export function useOperationsPagination(total: number, filterKey: string) {
  const [position, setPosition] = useState({ filterKey, page: 1 });
  if (position.filterKey !== filterKey) setPosition({ filterKey, page: 1 });
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = position.filterKey === filterKey ? Math.min(position.page, pageCount) : 1;
  return {
    page,
    pageCount,
    pageSize: PAGE_SIZE,
    total,
    filterKey,
    onPageChange: (next: number) => setPosition({ filterKey, page: next }),
  };
}

export function withOperationsParam(params: URLSearchParams, name: string, value?: string | null) {
  const next = new URLSearchParams(params);
  if (value) next.set(name, value);
  else next.delete(name);
  return next;
}

export function OperationMetric({ icon: Icon, label, value, tone }: {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  tone?: "amber" | "blue" | "slate";
}) {
  return <article className="ops-metric" data-tone={tone}>
    <span className="ops-metric__icon"><Icon size={20} aria-hidden="true" /></span>
    <div><span>{label}</span><strong>{value}</strong></div>
  </article>;
}

export function OperationsList({ title, count, actions, filters, children, pagination, busy }: {
  title: string;
  count: string;
  actions?: ReactNode;
  filters?: ReactNode;
  children: ReactNode;
  pagination?: ReturnType<typeof useOperationsPagination>;
  busy?: boolean;
}) {
  const titleId = useId();
  const scroll = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (scroll.current) scroll.current.scrollTop = 0;
  }, [pagination?.page, pagination?.filterKey]);

  return <section className="ops-list" aria-labelledby={titleId}>
    <header className="ops-list__header">
      <div><h2 id={titleId}>{title}</h2><span>{count}</span></div>
      {actions && <div className="ops-list__actions">{actions}</div>}
    </header>
    <div ref={scroll} className="ops-list__scroll" role="region" aria-label={`${title} filters and results`} tabIndex={0}>
      {filters}
      <div aria-busy={busy}>{children}</div>
    </div>
    {pagination && pagination.total > 0 && <Pagination {...pagination} compact />}
  </section>;
}

export interface OperationsColumn<T> {
  label: string;
  render: (item: T) => ReactNode;
  compact?: "hidden" | "wide";
}

export function OperationsTable<T>({ title, guideTarget, items, itemKey, columns, onOpen }: {
  title: string;
  guideTarget: string;
  items: readonly T[];
  itemKey: (item: T) => string;
  columns: readonly OperationsColumn<T>[];
  onOpen: (item: T) => void;
}) {
  return <table className="ops-table" data-admin-guide-target={guideTarget} role="table" aria-label={title}>
    <thead role="rowgroup"><tr role="row">{columns.map((column) => (
      <th key={column.label} role="columnheader" scope="col" data-compact={column.compact}>{column.label}</th>
    ))}</tr></thead>
    <tbody role="rowgroup">{items.map((item) => <tr key={itemKey(item)} role="row" onClick={() => onOpen(item)}>
      {columns.map((column, index) => <td key={column.label} role="cell" data-compact={column.compact}>
        {index > 0 && index < columns.length - 1 && <span className="ops-table__mobile-label" aria-hidden="true">{column.label}</span>}
        {column.render(item)}
      </td>)}
    </tr>)}</tbody>
  </table>;
}

export function OperationRowAction({ label, name, onClick }: { label: string; name: string; onClick: () => void }) {
  return <button type="button" className="admin-v2__button ops-open" aria-label={`${label} ${name}`} aria-haspopup="dialog" onClick={(event) => {
    event.stopPropagation();
    onClick();
  }}>{label}<ChevronRight size={15} aria-hidden="true" /></button>;
}

export function OperationIdentity({ name, detail, icon: Icon }: { name: string; detail?: ReactNode; icon?: LucideIcon }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  return <div className="ops-identity">
    <span className="ops-identity__icon" aria-hidden="true">{Icon ? <Icon size={18} /> : initials}</span>
    <div className="ops-cell"><strong>{name}</strong>{detail && <small>{detail}</small>}</div>
  </div>;
}

export function OperationsSearch({ value, onChange, label, placeholder }: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  return <div className="ops-search">
    <Search size={17} aria-hidden="true" />
    <input ref={input} value={value} onChange={(event) => onChange(event.target.value)} aria-label={label} placeholder={placeholder} />
    {value && <button type="button" aria-label={`Clear ${label.toLowerCase()}`} onClick={() => { onChange(""); input.current?.focus(); }}><X size={15} aria-hidden="true" /></button>}
  </div>;
}

export function OperationsFilters<T extends string>({ label, value, options, onChange, compactSelect = false }: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  compactSelect?: boolean;
}) {
  return <div className={`ops-filters${compactSelect ? " ops-filters--responsive" : ""}`} role="group" aria-label={label}>
    {options.map((option) => <button key={option.value} type="button" aria-pressed={value === option.value} onClick={() => onChange(option.value)}>{option.label}</button>)}
    {compactSelect && <select className="ops-filters__select" aria-label={label} value={value} onChange={(event) => onChange(event.target.value as T)}>
      {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>}
  </div>;
}

export function OperationsEmpty({ icon: Icon, title, detail, action }: { icon: LucideIcon; title: string; detail?: string; action?: ReactNode }) {
  return <div className="ops-empty">
    <span><Icon size={23} aria-hidden="true" /></span><h3>{title}</h3>
    {detail && <p>{detail}</p>}{action}
  </div>;
}

export function OperationsNotice({ children, tone = "error", action }: { children: ReactNode; tone?: "error" | "success" | "info"; action?: ReactNode }) {
  const Icon = tone === "success" ? CheckCircle2 : AlertCircle;
  return <div className="ops-notice" data-tone={tone} role={tone === "error" ? "alert" : "status"}>
    <Icon size={17} aria-hidden="true" /><div>{children}</div>{action}
  </div>;
}

export function OperationsDrawer({ title, subtitle, onClose, footer, children, busy = false, dismissOnBackdrop = true, guideTarget }: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
  busy?: boolean;
  dismissOnBackdrop?: boolean;
  guideTarget?: string;
}) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    return () => element.close();
  }, []);

  useLayoutEffect(() => {
    if (body.current) body.current.scrollTop = 0;
    const target = dialog.current?.querySelector<HTMLElement>("[data-ops-autofocus]");
    (target ?? dialog.current?.querySelector<HTMLElement>("h2"))?.focus({ preventScroll: true });
  }, [title]);

  return <dialog ref={dialog} className="admin-v2__drawer ops-drawer" aria-labelledby={titleId} data-admin-guide-target={guideTarget}
    onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}
    onClick={(event) => {
      if (busy || !dismissOnBackdrop || event.currentTarget !== event.target) return;
      const panel = event.currentTarget.getBoundingClientRect();
      if (event.clientX < panel.left || event.clientX > panel.right) onClose();
    }}>
    <header><div><h2 id={titleId} tabIndex={-1}>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
      <button type="button" className="admin-v2__icon-btn" aria-label="Close" disabled={busy} onClick={onClose}><X size={20} aria-hidden="true" /></button>
    </header>
    <div ref={body} className="admin-v2__drawer-body ops-drawer__body">{children}</div>
    {footer && <footer>{footer}</footer>}
  </dialog>;
}
