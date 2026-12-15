import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CalendarDays, CheckCircle2, Layers3, UserPlus, Users } from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { extractApiErrorMessage } from "../../../app/api/client";
import { listSubscriptions, type Subscription } from "../api/adminCommercialApi";
import { listSemesterOfferings } from "../api/semesterOfferingsApi";
import { useAdminV2 } from "../layout/AdminV2Layout";
import { BrandBadge, StatusBadge } from "../shared/AdminV2Primitives";
import {
  OperationIdentity, OperationMetric, OperationRowAction, OperationsEmpty, OperationsFilters, OperationsList,
  OperationsNotice, OperationsSearch, OperationsTable, useOperationsPagination, withOperationsParam,
} from "../shared/OperationsWorkspace";
import { PurchaseFlow } from "./PurchaseFlow";
import { SemesterOfferingsPanel } from "./SemesterOfferingsPanel";
import { SubscriptionDetails, subscriptionStatusLabel, subscriptionDate } from "./SubscriptionDetails";
import "./subscriptions.css";

const statuses = [
  { value: "all", label: "All subscriptions" }, { value: "active", label: "Active" },
  { value: "cancelled", label: "Cancelled" }, { value: "expired", label: "Expired" },
] as const;
type StatusFilter = typeof statuses[number]["value"];

export function SubscriptionsPage() {
  const { brand, globalSearch } = useAdminV2();
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState<string | null>(null);
  const status = statuses.find((item) => item.value === params.get("status"))?.value ?? "all";
  const setStatus = (next: StatusFilter) => setParams((current) => withOperationsParam(current, "status", next === "all" ? null : next), { replace: true });
  const selectedId = params.get("subscription");
  const ownerId = params.get("student");
  const managingOfferings = params.get("view") === "offerings";
  const list = useQuery({ queryKey: ["admin", "subscriptions", "list", brand], queryFn: () => listSubscriptions({ brand }), retry: false });
  const scoped = useQuery({
    queryKey: ["admin", "subscriptions", "filtered", brand, status, ownerId],
    queryFn: () => listSubscriptions({ brand, status: status === "all" ? undefined : status, studentProfileId: ownerId ?? undefined }),
    enabled: status !== "all" || Boolean(ownerId),
    retry: false,
  });
  const offerings = useQuery({
    queryKey: ["admin", "subscription-offerings", brand],
    queryFn: () => listSemesterOfferings(brand === "all" ? {} : { brand }),
    retry: false,
  });
  const currentList = status === "all" && !ownerId ? list : scoped;
  const offered = new Map(offerings.data?.items.map((offering) => [offering.id, offering]));
  const offeringName = (item: Subscription) => item.semesterOfferingId ? offered.get(item.semesterOfferingId)?.title ?? "Semester offering" : "Legacy subscription";
  const fullList = list.data?.items ?? [];
  const items = currentList.data?.items ?? [];
  const active = fullList.filter((item) => item.status === "active");
  const sum = (key: "assignedSeatCount" | "availableSeatCount") => list.data ? active.reduce((total, item) => total + (Number(item[key]) || 0), 0).toLocaleString() : "—";
  const searchText = search ?? globalSearch;
  const term = searchText.trim().toLocaleLowerCase();
  const rows = items.filter((item) => (brand === "all" || item.brandCode === brand)
    && (!ownerId || item.studentProfileId === ownerId)
    && (status === "all" || item.status === status)
    && (!term || [item.id, item.studentName, offeringName(item), ...item.courses.map((course) => course.title)].some((value) => value.toLocaleLowerCase().includes(term))))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const pagination = useOperationsPagination(rows.length, JSON.stringify([brand, ownerId, status, term]));
  const start = (pagination.page - 1) * pagination.pageSize;
  const ownName = [...items, ...fullList].find((item) => item.studentProfileId === ownerId)?.studentName;
  const select = (id?: string) => setParams((current) => withOperationsParam(current, "subscription", id), { replace: true });
  const clearScope = () => setParams((current) => withOperationsParam(current, "student"), { replace: true });
  const openOfferings = (open: boolean) => {
    if (!open) void client.invalidateQueries({ queryKey: ["admin", "subscription-offerings"] });
    setParams((current) => withOperationsParam(current, "view", open ? "offerings" : null), { replace: true });
  };
  const filtersActive = Boolean(term || status !== "all" || ownerId);

  return <section className="admin-v2__page ops-workspace">
    {managingOfferings ? <div className="ops-stack ops-offerings">
      <div><button type="button" className="admin-v2__button" onClick={() => openOfferings(false)}><ArrowLeft size={16} aria-hidden="true" /> Back to subscriptions</button></div>
      <div className="ops-offerings__scroll" role="region" aria-label="Semester offering management" tabIndex={0}>
        <SemesterOfferingsPanel brand={brand} />
      </div>
    </div> : <>
      <div className="ops-metrics" data-admin-guide-target="subscriptions-metrics">
        <OperationMetric label="Total subscriptions" value={list.data ? fullList.length.toLocaleString() : "—"} icon={CalendarDays} />
        <OperationMetric label="Active" value={list.data ? active.length.toLocaleString() : "—"} icon={CheckCircle2} />
        <OperationMetric label="Seats assigned" value={sum("assignedSeatCount")} icon={Users} tone="blue" />
        <OperationMetric label="Seats available" value={sum("availableSeatCount")} icon={UserPlus} tone="amber" />
      </div>

      <OperationsList title="Subscription records" count={currentList.isLoading ? "Loading…" : `${rows.length.toLocaleString()} ${rows.length === 1 ? "subscription" : "subscriptions"}`}
        actions={<div className="ops-list__actions" data-admin-guide-target="subscriptions-purchase">
          <button type="button" className="admin-v2__button" aria-label="Semester offerings" onClick={() => openOfferings(true)}><Layers3 size={16} aria-hidden="true" /> Offerings</button>
          <PurchaseFlow brand={brand} compact />
        </div>}
        pagination={pagination} busy={currentList.isLoading}
        filters={<>
          <div className="ops-tools" data-admin-guide-target="subscriptions-tools">
            <OperationsFilters label="Subscription status" value={status} options={statuses} onChange={setStatus} compactSelect />
            <div className="ops-tools__search"><OperationsSearch label="Search subscriptions" placeholder="Owner, offering, or subscription ID" value={searchText} onChange={setSearch} /></div>
          </div>
          {ownerId && <div className="ops-scope"><span>Owned by {ownName ? <strong>{ownName}</strong> : <Link to={`/admin/students?student=${encodeURIComponent(ownerId)}`}>selected student</Link>}</span><button type="button" className="admin-v2__button" onClick={clearScope}>Clear student filter</button></div>}
        </>}>
        {currentList.isError && <div className="ops-list-message"><OperationsNotice action={<button type="button" className="admin-v2__button" onClick={() => void currentList.refetch()}>Retry</button>}>{extractApiErrorMessage(currentList.error, "Subscriptions could not be loaded.")}</OperationsNotice></div>}
        {currentList.isLoading ? <p className="ops-loading" role="status">Loading subscriptions…</p>
        : rows.length > 0 ? <OperationsTable title="Subscriptions" guideTarget="subscriptions-table" items={rows.slice(start, start + pagination.pageSize)} itemKey={(item) => item.id} onOpen={(item) => select(item.id)} columns={[
          { label: "Owner", render: (item) => <OperationIdentity name={item.studentName || "Student"} detail={<BrandBadge brand={item.brandCode} />} /> },
          { label: "Offering", compact: "wide", render: (item) => <div className="ops-cell"><strong>{offeringName(item)}</strong><small>#{item.id.slice(0, 8)}</small></div> },
          { label: "Seats", render: (item) => <div className="ops-cell"><strong>{item.assignedSeatCount} / {item.capacity}</strong><small>{item.availableSeatCount} available</small></div> },
          { label: "Status", render: (item) => <StatusBadge status={subscriptionStatusLabel[item.status]} /> },
          { label: "Ends", compact: "hidden", render: (item) => subscriptionDate(item.endsAt) },
          { label: "Actions", render: (item) => <div className="ops-row-actions"><OperationRowAction label={item.status === "active" ? "Manage" : "View"} name={`subscription for ${item.studentName || "student"}`} onClick={() => select(item.id)} /></div> },
        ]} /> : !currentList.isError && <OperationsEmpty icon={CalendarDays} title={filtersActive ? "No matching subscriptions" : "No subscriptions yet"}
          detail={filtersActive ? "Adjust your search or filters to see more subscriptions." : "Subscriptions appear here after their payment is approved."}
          action={filtersActive ? <button type="button" className="admin-v2__button" onClick={() => {
            setSearch("");
            setParams((current) => withOperationsParam(withOperationsParam(current, "status"), "student"), { replace: true });
          }}>Clear filters</button>
            : <Link className="admin-v2__button" to="/admin/payments?status=pending_review">Review payments</Link>} />}
      </OperationsList>
      {selectedId && params.get("startPurchase") !== "1" && <SubscriptionDetails key={`${brand}/${selectedId}`} id={selectedId} brand={brand} onClose={() => select()} />}
    </>}
  </section>;
}
