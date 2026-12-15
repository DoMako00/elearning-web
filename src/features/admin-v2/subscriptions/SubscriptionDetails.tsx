import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Users } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { extractApiErrorMessage } from "../../../app/api/client";
import { cancelSubscription, getSubscription, listSubscriptionSeats, mutateSeat, type Subscription, type SubscriptionSeat } from "../api/adminCommercialApi";
import { listAllAdminStudents } from "../api/adminOperationsApi";
import { getSemesterOffering } from "../api/semesterOfferingsApi";
import { BrandBadge, FormActions, FormField, StatusBadge } from "../shared/AdminV2Primitives";
import { InspectorFields } from "../shared/AdminV2Table";
import { OperationIdentity, OperationsDrawer, OperationsNotice, OperationsSearch } from "../shared/OperationsWorkspace";
import type { BrandFilter, RecordStatus } from "../types/adminV2.types";

export const subscriptionStatusLabel: Record<Subscription["status"], RecordStatus> = { active: "Active", cancelled: "Cancelled", expired: "Expired" };
export const subscriptionDate = (value?: string | null) => value ? new Date(value).toLocaleDateString() : "—";

type SeatAction = "assign" | "release" | "replace" | "revoke";
type Panel = { kind: "details" } | { kind: "seats" } | { kind: "cancel" } | { kind: "seat-action"; seat: SubscriptionSeat; action: SeatAction };
const seatLabels: Record<SubscriptionSeat["status"], string> = { assigned: "Assigned", available: "Available", released: "Released", revoked: "Revoked" };
const seatActions: Record<SubscriptionSeat["status"], readonly SeatAction[]> = {
  assigned: ["replace", "release", "revoke"], available: ["assign", "revoke"], released: ["assign", "revoke"], revoked: [],
};
const actionLabels: Record<SeatAction, string> = { assign: "Assign", release: "Release", replace: "Replace", revoke: "Revoke" };
const completedActions: Record<SeatAction, string> = { assign: "assigned", release: "released", replace: "transferred", revoke: "revoked" };
const actionDetail: Record<SeatAction, string> = {
  assign: "Give a student access through this seat.",
  release: "Remove the current student’s access and make this seat available again.",
  replace: "Transfer this seat and its access to a different student.",
  revoke: "Remove access through this seat and retire it permanently.",
};

export function SubscriptionDetails({ id, brand, onClose }: { id: string; brand: BrandFilter; onClose: () => void }) {
  const client = useQueryClient();
  const [panel, setPanel] = useState<Panel>({ kind: "details" });
  const [reason, setReason] = useState("");
  const [studentId, setStudentId] = useState("");
  const [studentSearch, setStudentSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [cancelled, setCancelled] = useState(false);

  const detail = useQuery({ queryKey: ["admin", "subscriptions", "detail", brand, id], queryFn: () => getSubscription(id), retry: false });
  const subscription = detail.data;
  const inScope = !subscription || brand === "all" || brand === subscription.brandCode;
  const offeringId = inScope ? subscription?.semesterOfferingId : undefined;
  const active = subscription?.status === "active" && !cancelled;
  const seats = useQuery({ queryKey: ["admin", "subscriptions", "seats", brand, id], queryFn: () => listSubscriptionSeats(id), enabled: Boolean(offeringId), retry: false });
  const offering = useQuery({
    queryKey: ["admin", "subscription-offerings", "detail", offeringId],
    queryFn: () => getSemesterOffering(offeringId!), enabled: Boolean(offeringId), retry: false,
  });
  const action = panel.kind === "seat-action" ? panel.action : null;
  const needsStudent = action === "assign" || action === "replace";
  const students = useQuery({ queryKey: ["admin", "students", "list", subscription?.brandCode],
    queryFn: () => listAllAdminStudents(subscription!.brandCode), enabled: needsStudent && Boolean(subscription) && inScope, retry: false });
  const seatRows = seats.data?.seats ?? [];
  const assigned = seatRows.filter((seat) => seat.status === "assigned" && seat.student);
  const candidates = (students.data ?? []).filter((student) => student.status === "active" && student.platform?.platformCode === subscription?.brandCode
    && (panel.kind !== "seat-action" || student.id !== panel.seat.student?.studentProfileId)
    && (!offering.data || (student.academicInstitutionId === offering.data.institution.id && student.academicLevelId === offering.data.academicLevel.id && student.academicSemesterId === offering.data.academicSemester.id)));
  const studentTerm = studentSearch.trim().toLocaleLowerCase();
  const visibleCandidates = candidates.filter((student) => student.id === studentId || !studentTerm || `${student.displayName ?? ""} ${student.emailMasked ?? ""}`.toLocaleLowerCase().includes(studentTerm));
  const needsReason = panel.kind === "cancel" || Boolean(action && action !== "assign");
  const canSubmit = active && inScope && (!needsReason || Boolean(reason.trim())) && (!needsStudent || candidates.some((student) => student.id === studentId));

  const openPanel = (next: Panel) => {
    setError("");
    setReason("");
    setStudentId("");
    setStudentSearch("");
    setPanel(next);
  };

  const submit = async () => {
    if (!canSubmit || busy || (panel.kind !== "cancel" && panel.kind !== "seat-action")) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (panel.kind === "cancel") {
        await cancelSubscription(id, reason.trim());
        setCancelled(true);
        openPanel({ kind: "details" });
        setNotice("Subscription cancelled. Access through this subscription was revoked.");
      } else {
        await mutateSeat(id, panel.seat.seatId, panel.action, {
          expectedVersion: panel.seat.version,
          ...(panel.action === "assign" ? { studentProfileId: studentId } : {}),
          ...(panel.action === "replace" ? { newStudentProfileId: studentId } : {}),
          ...(needsReason ? { reason: reason.trim() } : {}),
        });
        openPanel({ kind: "seats" });
        setNotice(`Seat ${panel.seat.seatIndex} ${completedActions[panel.action]}.`);
      }
      await client.invalidateQueries({ queryKey: ["admin", "subscriptions"] });
    } catch (cause) {
      setError(extractApiErrorMessage(cause, panel.kind === "cancel" ? "The subscription could not be cancelled." : "The seat change could not be saved."));
    } finally {
      setBusy(false);
    }
  };

  const title = panel.kind === "seat-action" ? `${actionLabels[panel.action]} seat ${panel.seat.seatIndex}`
    : panel.kind === "cancel" ? "Cancel subscription?" : panel.kind === "seats" ? "Manage seats" : "Subscription details";
  const offeringName = offering.data?.title ?? (offeringId ? "Semester offering" : "Legacy subscription");
  const confirmLabel = panel.kind === "seat-action" ? `${actionLabels[panel.action]} seat` : "Cancel subscription";

  return <OperationsDrawer title={title} subtitle={subscription?.studentName || undefined} onClose={onClose} busy={busy} guideTarget="subscriptions-inspector"
    footer={panel.kind === "cancel" || panel.kind === "seat-action" ? <FormActions>
      <button type="button" className="admin-v2__button" disabled={busy} onClick={() => openPanel({ kind: panel.kind === "cancel" ? "details" : "seats" })}>{panel.kind === "cancel" ? "Keep subscription" : "Back to seats"}</button>
      <button type="submit" className={`admin-v2__button ${panel.kind === "cancel" || action === "revoke" ? "is-danger" : "is-primary"}`} form="ops-subscription-action" disabled={!canSubmit || busy}>{busy ? "Saving…" : confirmLabel}</button>
    </FormActions> : subscription && inScope && <div data-admin-guide-target="subscriptions-actions"><FormActions>
      {panel.kind === "seats" ? <button type="button" className="admin-v2__button" disabled={busy} onClick={() => openPanel({ kind: "details" })}>Back to subscription</button> : <>
        {subscription.studentProfileId && <Link className="admin-v2__button" to={`/admin/students?student=${encodeURIComponent(subscription.studentProfileId)}`}>View owner</Link>}
        {active && offeringId && <button type="button" className="admin-v2__button is-primary" disabled={busy || detail.isError} onClick={() => openPanel({ kind: "seats" })}><Users size={16} aria-hidden="true" /> Manage seats</button>}
      </>}
    </FormActions></div>}>
    <div className="ops-stack">
      {detail.isLoading && <p className="ops-help" role="status">Loading subscription details…</p>}
      {detail.isError && <OperationsNotice action={<button type="button" className="admin-v2__button" onClick={() => void detail.refetch()}>Retry</button>}>{extractApiErrorMessage(detail.error, "Subscription details could not be loaded.")}</OperationsNotice>}
      {!inScope && <OperationsNotice>This subscription belongs to another brand. Switch brands to manage it.</OperationsNotice>}
      {notice && <OperationsNotice tone="success">{notice}</OperationsNotice>}
      {subscription && inScope && <>
        {panel.kind === "details" && <>
          <div className="ops-detail-heading"><OperationIdentity name={subscription.studentName || "Student account"} detail={offeringName} /><BrandBadge brand={subscription.brandCode} /><StatusBadge status={cancelled ? "Cancelled" : subscriptionStatusLabel[subscription.status]} /></div>
          <section className="ops-section"><h3>Seats and access</h3>
            <InspectorFields fields={[
              ["Assigned seats", `${subscription.assignedSeatCount} of ${subscription.capacity}`], ["Available seats", subscription.availableSeatCount],
              ["Active grants", subscription.activeGrantCount],
            ]} />
            {offeringId ? <>
              {seats.isLoading && <p className="ops-help" role="status">Loading assigned students…</p>}
              {seats.isError && <OperationsNotice action={<button type="button" className="admin-v2__button" onClick={() => void seats.refetch()}>Retry</button>}>{extractApiErrorMessage(seats.error, "The seat roster could not be loaded.")}</OperationsNotice>}
              {assigned.length > 0 && <ul className="ops-links ops-section-links">{assigned.map((seat) => seat.student && <li key={seat.seatId}>
                <Link to={`/admin/students?student=${encodeURIComponent(seat.student.studentProfileId)}`}><span>Seat {seat.seatIndex} · {seat.student.fullName || "Student"}</span><ChevronRight size={15} aria-hidden="true" /></Link>
              </li>)}</ul>}
              {seats.isSuccess && !assigned.length && <p>No students are currently assigned.</p>}
            </> : <p>Seat management is unavailable for this legacy subscription.</p>}
          </section>
          <section className="ops-section"><h3>Subscription term</h3><InspectorFields fields={[
            ["Started", subscriptionDate(subscription.startsAt)], ["Ends", subscriptionDate(subscription.endsAt)],
            ...(offering.data ? [["Institution", offering.data.institution.name], ["Academic level", offering.data.academicLevel.title], ["Semester", offering.data.academicSemester.title]] as const : []),
            ["Subscription ID", subscription.id],
            ...(subscription.cancellationReason ? [["Cancellation reason", subscription.cancellationReason] as const] : []),
          ]} />
            <div className="ops-inline-actions">
              {subscription.sourceOrderId && <Link className="admin-v2__button" to={`/admin/payments?payment=${encodeURIComponent(subscription.sourceOrderId)}`}>View payment <ChevronRight size={15} aria-hidden="true" /></Link>}
              {active && <button type="button" className="admin-v2__button is-danger" disabled={busy || detail.isError} onClick={() => openPanel({ kind: "cancel" })}>Cancel subscription</button>}
            </div>
          </section>
          {subscription.courses.length > 0 && <section className="ops-section"><h3>Included courses</h3><ul className="ops-course-list">{subscription.courses.map((course) => <li key={course.id}>{course.title}</li>)}</ul></section>}
        </>}

        {panel.kind === "seats" && <>
          <p className="ops-help">{subscription.assignedSeatCount} of {subscription.capacity} seats assigned · {subscription.availableSeatCount} available</p>
          {seats.isLoading && <p className="ops-help" role="status">Loading seats…</p>}
          {seats.isError && <OperationsNotice action={<button type="button" className="admin-v2__button" onClick={() => void seats.refetch()}>Retry</button>}>{extractApiErrorMessage(seats.error, "Seats could not be loaded.")}</OperationsNotice>}
          {seats.isSuccess && !seatRows.length && <p className="ops-help">No seats are listed for this subscription.</p>}
          <ul className="ops-seat-list">{seatRows.map((seat) => <li className="ops-section" key={seat.seatId}>
            <div className="ops-seat-list__heading"><h3>Seat {seat.seatIndex}</h3><span data-status={seat.status}>{seatLabels[seat.status]}</span></div>
            <p>{seat.student?.fullName || (seat.status === "revoked" ? "Seat retired" : "Unassigned")}</p>
            {active && seatActions[seat.status].length > 0 && <div className="ops-inline-actions">{seatActions[seat.status].map((seatAction) => (
              <button key={seatAction} type="button" className={`admin-v2__button${seatAction === "assign" ? " is-primary" : seatAction === "revoke" ? " is-danger" : ""}`}
                disabled={busy || seats.isFetching || seats.isError} aria-label={`${actionLabels[seatAction]} seat ${seat.seatIndex}`} onClick={() => openPanel({ kind: "seat-action", seat, action: seatAction })}>{actionLabels[seatAction]}</button>
            ))}</div>}
          </li>)}</ul>
        </>}

        {(panel.kind === "seat-action" || panel.kind === "cancel") && <form id="ops-subscription-action" className="ops-reason" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          <p className="ops-help">{panel.kind === "cancel" ? "Cancelling revokes the course access granted by this subscription. The payment and subscription stay in history." : actionDetail[panel.action]}</p>
          {needsStudent && <>
            {students.isLoading && <p className="ops-help" role="status">Loading students…</p>}
            {students.isError && <OperationsNotice action={<button type="button" className="admin-v2__button" onClick={() => void students.refetch()}>Retry</button>}>{extractApiErrorMessage(students.error, "Students could not be loaded.")}</OperationsNotice>}
            {candidates.length > 0 && <OperationsSearch label="Search seat candidates" placeholder="Find a student" value={studentSearch} onChange={setStudentSearch} />}
            <FormField label={action === "replace" ? "Replacement student" : "Student to assign"}>
              <select required value={studentId} disabled={busy || !visibleCandidates.length} onChange={(event) => setStudentId(event.target.value)}>
                <option value="">{visibleCandidates.length ? "Select a student" : "No students available"}</option>
                {visibleCandidates.map((student) => <option key={student.id} value={student.id}>{[student.displayName || "Student", student.emailMasked || student.academicLevel].filter(Boolean).join(" · ")}</option>)}
              </select>
            </FormField>
            {students.isSuccess && !candidates.length && <p className="ops-help">No active students match this subscription’s placement.</p>}
          </>}
          {needsReason && <FormField label={panel.kind === "cancel" ? "Cancellation reason" : "Reason for the change"}><textarea data-ops-autofocus required rows={3} value={reason} disabled={busy} onChange={(event) => setReason(event.target.value)} /></FormField>}
          {error && <OperationsNotice action={<button type="button" className="admin-v2__button" onClick={() => {
            openPanel({ kind: panel.kind === "cancel" ? "details" : "seats" });
            void client.invalidateQueries({ queryKey: ["admin", "subscriptions"] });
          }}>Refresh details</button>}>{error}</OperationsNotice>}
        </form>}
      </>}
    </div>
  </OperationsDrawer>;
}
