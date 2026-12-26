"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Search, type LucideIcon } from "lucide-react";

type Column<Row> = {
  key: string;
  heading: string;
  cell: (row: Row) => ReactNode;
  align?: "right";
};

type Props<Row> = {
  title: string;
  rows: readonly Row[];
  columns: readonly Column<Row>[];
  rowKey: (row: Row) => string;
  matches?: (row: Row, query: string) => boolean;
  emptyMessage?: string;
  searchPlaceholder?: string;
  actions?: ReactNode;
  printAll?: boolean;
};

const PAGE_SIZE = 6;

export function DeskDataTable<Row>({
  title, rows, columns, rowKey, matches, searchPlaceholder = "Search records",
  emptyMessage = "No records found.", actions, printAll = false,
}: Props<Row>) {
  const [query, setQuery] = useState("");
  const [requestedPage, setPage] = useState(1);
  const term = query.trim().toLowerCase();
  const filtered = term && matches ? rows.filter((row) => matches(row, term)) : rows;
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(pages, requestedPage);
  const first = (page - 1) * PAGE_SIZE;
  const current = filtered.slice(first, first + PAGE_SIZE);
  return (
    <section className="desk-datatable" aria-label={title}>
      <header className="desk-table-toolbar">
        <div className="desk-table-title"><h2>{title}</h2><span>{filtered.length}</span></div>
        <div className="desk-table-controls">
          {matches && <label className="desk-table-search">
            <Search size={16} aria-hidden="true" />
            <input type="search" aria-label={searchPlaceholder} placeholder={searchPlaceholder}
              value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} />
          </label>}
          {actions}
        </div>
      </header>
      <div className="desk-table-scroll" tabIndex={0} role="region" aria-label={`${title} table`}>
        <table>
          <thead><tr>{columns.map(({ key, heading, align }) => (
            <th key={key} scope="col" className={align === "right" ? "desk-table-right" : undefined}>{heading}</th>
          ))}</tr></thead>
          <tbody className={printAll && filtered.length ? "desk-table-screen" : undefined}>
            {current.length ? current.map((row) => (
              <tr key={rowKey(row)}>
                {columns.map(({ key, cell, align }) => (
                <td key={key} className={align === "right" ? "desk-table-right" : undefined}>{cell(row)}</td>
              ))}</tr>
            )) : <tr><td colSpan={columns.length} className="desk-table-empty">{emptyMessage}</td></tr>}
          </tbody>
          {printAll && filtered.length > 0 && <tbody className="desk-table-print">{filtered.map((row) => (
            <tr key={rowKey(row)}>{columns.map(({key, cell, align}) => (
              <td key={key} className={align === "right" ? "desk-table-right" : undefined}>{cell(row)}</td>
            ))}</tr>
          ))}</tbody>}
        </table>
      </div>
      <footer className="desk-table-footer">
        <span role="status">{filtered.length ? `${first + 1}–${Math.min(first + PAGE_SIZE, filtered.length)} of ${filtered.length}` : "0 records"}</span>
        <div className="desk-table-pagination" aria-label={`${title} pagination`}>
          <button type="button" aria-label="Previous page" disabled={page === 1} onClick={() => setPage(page - 1)}><ChevronLeft size={17} aria-hidden="true" /></button>
          <span>{page} / {pages}</span>
          <button type="button" aria-label="Next page" disabled={page === pages} onClick={() => setPage(page + 1)}><ChevronRight size={17} aria-hidden="true" /></button>
        </div>
      </footer>
    </section>
  );
}


type RowAction = { label: string; icon: LucideIcon; onSelect: () => void; danger?: boolean };

export function DeskRowActions({ label, actions }: { label: string; actions: RowAction[] }) {
  const id = useId();
  const popover = useRef<HTMLDivElement>(null);
  return (
    <>
      <button className="desk-table-action desk-action-trigger" type="button" popoverTarget={id}
        aria-label={`Actions for ${label}`}
        onClick={(event) => {
          const bounds = event.currentTarget.getBoundingClientRect();
          if (!popover.current) return;
          const menuHeight = actions.length * 38 + 12;
          popover.current.style.left = `${Math.max(8, bounds.right - 168)}px`;
          popover.current.style.top = `${bounds.bottom + menuHeight < window.innerHeight ? bounds.bottom + 5 : Math.max(8, bounds.top - menuHeight)}px`;
        }}>
        Actions <ChevronDown size={14} aria-hidden="true" />
      </button>
      <div className="desk-action-popover" id={id} popover="auto" ref={popover} aria-label={`Actions for ${label}`}>
        {actions.map(({label: actionLabel, icon: Icon, onSelect, danger}) => (
          <button key={actionLabel} type="button" className={danger ? "desk-table-danger" : undefined}
            onClick={() => { popover.current?.hidePopover(); onSelect(); }}>
            <Icon size={16} aria-hidden="true" />{actionLabel}
          </button>
        ))}
      </div>
    </>
  );
}
