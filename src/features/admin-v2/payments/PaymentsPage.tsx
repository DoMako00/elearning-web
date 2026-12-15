import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronRight, CircleDollarSign, Clock3, CreditCard, Plus, X } from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { extractApiErrorMessage } from "../../../app/api/client";
import { getSemesterOfferingOrder, listSemesterOfferingOrders, reviewSemesterOfferingOrder, type ManualPaymentStatus, type SemesterOfferingOrder } from "../api/adminCommercialApi";
import { formatMoney, paymentMethodName } from "../api/commercialDisplay";
import { useAdminV2 } from "../layout/AdminV2Layout";
import { BrandBadge, FormActions, FormField, StatusBadge } from "../shared/AdminV2Primitives";
import { InspectorFields } from "../shared/AdminV2Table";
import {
  OperationIdentity, OperationMetric, OperationRowAction, OperationsDrawer, OperationsEmpty, OperationsFilters, OperationsList,
  OperationsNotice, OperationsSearch, OperationsTable, useOperationsPagination, withOperationsParam,
} from "../shared/OperationsWorkspace";
import type { BrandFilter, RecordStatus } from "../types/adminV2.types";

const statusLabel: Record<ManualPaymentStatus, RecordStatus> = { pending_review: "Pending Review", approved: "Approved", rejected: "Rejected", cancelled: "Cancelled" };
const statuses = [
  { value: "pending_review", label: "Pending review" }, { value: "all", label: "All orders" },
  { value: "approved", label: "Approved" }, { value: "rejected", label: "Rejected" }, { value: "cancelled", label: "Cancelled" },
] as const;
type StatusFilter = typeof statuses[number]["value"];
const paymentKey = ["admin", "payment-orders"];

function pendingAmounts(items: SemesterOfferingOrder[]) {
  const totals = new Map<string, number>();
  for (const item of items) {
    if (item.status === "pending_review") totals.set(item.currency, (totals.get(item.currency) ?? 0) + item.priceTotalMinor);
  }
  return [...totals].map(([currency, total]) => formatMoney(total, currency).replaceAll("\u00a0", " "));
}

export function PaymentsPage() {
  const { brand, globalSearch } = useAdminV2();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState<string | null>(null);
  const list = useQuery({ queryKey: [...paymentKey, "list", brand], queryFn: () => listSemesterOfferingOrders({ brand }), retry: false });
  const items = list.data?.items ?? [];
  const selectedId = params.get("payment");
  const status = statuses.find((option) => option.value === params.get("status"))?.value ?? "pending_review";
  const setStatus = (value: StatusFilter) => setParams((current) => withOperationsParam(current, "status", value), { replace: true });
  const selectOrder = (value?: string) => setParams((current) => withOperationsParam(current, "payment", value), { replace: true });
  const searchText = search ?? globalSearch;
  const term = searchText.trim().toLocaleLowerCase();
  const rows = items.filter((item) => (brand === "all" || item.brandCode === brand) && (status === "all" || item.status === status) && (!term || [
    item.orderId, item.semesterOfferingTitle, item.paymentReference, paymentMethodName(item.paymentMethod), ...(item.students?.map((student) => student.fullName) ?? []),
  ].some((value) => value?.toLocaleLowerCase().includes(term)))).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const pagination = useOperationsPagination(rows.length, JSON.stringify([brand, status, term]));
  const start = (pagination.page - 1) * pagination.pageSize;
  const pending = pendingAmounts(items);
  const count = (value: ManualPaymentStatus) => list.data ? items.filter((item) => item.status === value).length.toLocaleString() : "—";

  return <section className="admin-v2__page ops-workspace">
    <div className="ops-metrics" data-admin-guide-target="payments-metrics">
      <OperationMetric label="Pending review" value={count("pending_review")} icon={Clock3} tone="amber" />
      <OperationMetric label="Approved" value={count("approved")} icon={Check} />
      <OperationMetric label="Rejected" value={count("rejected")} icon={X} tone="slate" />
      <OperationMetric label="Amount to review" value={list.data ? pending.length ? pending.map((amount) => <small className="ops-metric__amount" key={amount}>{amount}</small>) : "0" : "—"} icon={CircleDollarSign} tone="blue" />
    </div>

    <OperationsList title="Payment orders" count={list.isLoading ? "Loading…" : `${rows.length.toLocaleString()} ${rows.length === 1 ? "order" : "orders"}`}
      actions={<Link className="admin-v2__button is-primary" to="/admin/subscriptions?startPurchase=1"><Plus size={17} aria-hidden="true" /> New purchase</Link>}
      pagination={pagination} busy={list.isLoading}
      filters={<div className="ops-tools" data-admin-guide-target="payments-tools">
        <OperationsFilters label="Payment status" value={status} options={statuses} onChange={setStatus} compactSelect />
        <div className="ops-tools__search"><OperationsSearch label="Search payment orders" placeholder="Order, student, or reference" value={searchText} onChange={setSearch} /></div>
      </div>}>
      {list.isError && <div className="ops-list-message"><OperationsNotice action={<button type="button" className="admin-v2__button" onClick={() => void list.refetch()}>Retry</button>}>{extractApiErrorMessage(list.error, "Payment orders could not be loaded.")}</OperationsNotice></div>}
      {list.isLoading ? <p className="ops-loading" role="status">Loading payment orders…</p>
      : rows.length > 0 ? <OperationsTable title="Payment orders" guideTarget="payments-table" items={rows.slice(start, start + pagination.pageSize)} itemKey={(item) => item.orderId} onOpen={(item) => selectOrder(item.orderId)} columns={[
        { label: "Payment order", render: (order) => <OperationIdentity icon={CreditCard} name={order.students?.[0]?.fullName || order.semesterOfferingTitle} detail={order.students?.[0]?.fullName ? `${order.semesterOfferingTitle} · #${order.orderId.slice(0, 8)}` : `#${order.orderId.slice(0, 8)} · ${order.selectedStudentCount} selected`} /> },
        { label: "Brand", compact: "hidden", render: (order) => <BrandBadge brand={order.brandCode} /> },
        { label: "Amount", render: (order) => <div className="ops-cell"><strong>{formatMoney(order.priceTotalMinor, order.currency)}</strong><small>{paymentMethodName(order.paymentMethod)}</small></div> },
        { label: "Submitted", compact: "hidden", render: (order) => new Date(order.createdAt).toLocaleDateString() },
        { label: "Status", render: (order) => <StatusBadge status={statusLabel[order.status]} /> },
        { label: "Actions", render: (order) => <div className="ops-row-actions"><OperationRowAction label={order.status === "pending_review" ? "Review" : "View"} name={`order ${order.orderId.slice(0, 8)}`} onClick={() => selectOrder(order.orderId)} /></div> },
      ]} /> : !list.isError && <OperationsEmpty icon={CreditCard}
        title={term ? "No matching orders" : status === "pending_review" ? "No payments waiting for review" : "No orders in this view"}
        detail={term ? "Search by order ID, student, offering, or payment reference." : status === "pending_review" ? "New payment orders will appear here when they’re submitted." : undefined}
        action={term ? <button type="button" className="admin-v2__button" onClick={() => setSearch("")}>Clear search</button>
          : status !== "all" && <button type="button" className="admin-v2__button" onClick={() => setStatus("all")}>View all orders</button>} />}
    </OperationsList>
    {selectedId && <PaymentDetails key={`${brand}/${selectedId}`} id={selectedId} brand={brand} onClose={() => selectOrder()} />}
  </section>;
}

function PaymentDetails({ id, brand, onClose }: { id: string; brand: BrandFilter; onClose: () => void }) {
  const client = useQueryClient();
  const [, setParams] = useSearchParams();
  const detailKey = [...paymentKey, "detail", brand, id];
  const detail = useQuery({ queryKey: detailKey, queryFn: () => getSemesterOfferingOrder(id), retry: false });
  const order = detail.data;
  const [decision, setDecision] = useState<{ action: "approve" | "reject"; version: number }>();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reviewed, setReviewed] = useState<{ status: "approved" | "rejected"; subscriptionId?: string }>();
  const inScope = !order || brand === "all" || order.brandCode === brand;
  const canReview = inScope && order?.status === "pending_review" && !reviewed;
  const decisionLabel = decision?.action === "approve" ? "Approve payment" : "Reject payment";
  const subscriptionId = reviewed?.subscriptionId ?? order?.subscriptionId;

  const startReview = (action: "approve" | "reject") => {
    if (!order || !canReview) return;
    setReason("");
    setError("");
    setDecision({ action, version: order.version });
  };
  const review = async () => {
    if (!canReview || !decision || !reason.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      const saved = await reviewSemesterOfferingOrder(id, decision.action, decision.version, reason.trim());
      setReviewed(saved);
      setDecision(undefined);
      setReason("");
      await Promise.all([
        client.invalidateQueries({ queryKey: paymentKey }),
        client.invalidateQueries({ queryKey: ["admin", "subscriptions"] }),
      ]);
    } catch (cause) {
      setError(extractApiErrorMessage(cause, "The payment decision could not be saved."));
    } finally {
      setBusy(false);
    }
  };
  const backToQueue = () => setParams((current) => withOperationsParam(withOperationsParam(current, "payment"), "status", "pending_review"), { replace: true });

  return <OperationsDrawer title={decision ? decisionLabel : "Payment details"} subtitle={`Order #${id.slice(0, 8)}`} onClose={onClose} busy={busy} guideTarget="payments-inspector"
    footer={decision ? <FormActions>
      <button type="button" className="admin-v2__button" disabled={busy} onClick={() => setDecision(undefined)}>Back to order</button>
      <button type="submit" className={`admin-v2__button ${decision.action === "approve" ? "is-primary" : "is-danger"}`} form="ops-payment-review" disabled={busy || !canReview || !reason.trim()}>{busy ? "Saving…" : decisionLabel}</button>
    </FormActions> : canReview ? <div data-admin-guide-target="payments-actions"><FormActions>
      <button type="button" className="admin-v2__button is-danger" disabled={detail.isFetching || detail.isError} onClick={() => startReview("reject")}><X size={15} aria-hidden="true" /> Reject payment</button>
      <button type="button" className="admin-v2__button is-primary" disabled={detail.isFetching || detail.isError} onClick={() => startReview("approve")}><Check size={15} aria-hidden="true" /> Approve payment</button>
    </FormActions></div> : order && inScope && <FormActions>
      <button type="button" className="admin-v2__button" disabled={busy} onClick={backToQueue}>Back to review queue</button>
      {subscriptionId && <Link className="admin-v2__button is-primary" to={`/admin/subscriptions?subscription=${encodeURIComponent(subscriptionId)}`}>View subscription <ChevronRight size={15} aria-hidden="true" /></Link>}
    </FormActions>}>
    <div className="ops-stack">
      {detail.isLoading && <p className="ops-help" role="status">Loading payment details…</p>}
      {detail.isError && <OperationsNotice action={<button type="button" className="admin-v2__button" onClick={() => void detail.refetch()}>Retry</button>}>{extractApiErrorMessage(detail.error, "Payment details could not be loaded.")}</OperationsNotice>}
      {!inScope && <OperationsNotice>This payment belongs to another brand. Switch brands to review it.</OperationsNotice>}
      {reviewed && <OperationsNotice tone="success">{reviewed.status === "approved" ? "Payment approved. The subscription is ready." : "Payment rejected. The review note was saved."}</OperationsNotice>}
      {order && inScope && <>
        <div className="ops-detail-heading"><OperationIdentity name={formatMoney(order.priceTotalMinor, order.currency)} detail={order.semesterOfferingTitle} icon={CreditCard} /><StatusBadge status={statusLabel[reviewed?.status ?? order.status]} /></div>
        {decision ? <form id="ops-payment-review" className="ops-reason" onSubmit={(event) => { event.preventDefault(); void review(); }}>
          <p className="ops-help">{decision.action === "approve" ? "Approve once you’ve confirmed the funds were received. Approval activates the subscription and grants access to the selected students." : "Record why this payment was rejected. The order will stay in payment history."}</p>
          <FormField label="Review note"><textarea data-ops-autofocus required rows={4} value={reason} disabled={busy} onChange={(event) => setReason(event.target.value)} placeholder="Record the reason for your decision" /></FormField>
          {error && <OperationsNotice action={<button type="button" className="admin-v2__button" onClick={() => { setDecision(undefined); void detail.refetch(); }}>Refresh order</button>}>{error}</OperationsNotice>}
        </form> : <>
          <section className="ops-section"><h3>Payment information</h3><InspectorFields fields={[
            ["Method", paymentMethodName(order.paymentMethod)], ["Reference", order.paymentReference || "Not supplied"],
            ...(order.paymentEvidenceNote ? [["Payment note", order.paymentEvidenceNote] as const] : []),
            ["Brand", <BrandBadge brand={order.brandCode} />], ["Submitted", new Date(order.createdAt).toLocaleString()], ["Order ID", order.orderId],
            ...(order.reviewedAt ? [["Reviewed", new Date(order.reviewedAt).toLocaleString()] as const] : []),
            ...(order.reviewReason ? [["Review note", order.reviewReason] as const] : []),
          ]} /></section>
          <section className="ops-section"><h3>Students and seats</h3>
            <p>{order.selectedStudentCount} selected · {order.capacity} {order.capacity === 1 ? "seat" : "seats"} purchased</p>
            {Boolean(order.students?.length) && <ul className="ops-links ops-section-links">{order.students?.map((student) => <li key={student.studentProfileId}>
              <Link to={`/admin/students?student=${encodeURIComponent(student.studentProfileId)}`}>{student.fullName || "View student"}<ChevronRight size={15} aria-hidden="true" /></Link>
            </li>)}</ul>}
          </section>
        </>}
      </>}
    </div>
  </OperationsDrawer>;
}
