import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BookOpen, Check, ChevronLeft, ChevronRight, Layers3, Plus, UserRound, Users, UsersRound } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import type { BrandFilter } from "../types/adminV2.types";
import { listAllAdminStudents } from "../api/adminOperationsApi";
import { createSemesterOfferingOrder, type CreateSemesterOfferingOrderInput, type SemesterOfferingPaymentMethod } from "../api/adminCommercialApi";
import { listSemesterOfferings, getSemesterOffering, type SemesterOffering } from "../api/semesterOfferingsApi";
import type { AdminStudentListItem } from "../api/adminStudentsApi";
import { isAdminTestStudentName, toEnglishStudentName } from "../api/studentDisplay";
import { extractApiErrorMessage } from "../../../app/api/client";
import { BrandBadge, Drawer, FormActions, FormField } from "../shared/AdminV2Primitives";
import { OperationsDrawer, OperationsSearch } from "../shared/OperationsWorkspace";
import { createInstructorPurchaseRequest, getInstructorSemesterOffering, listInstructorSemesterOfferings, listInstructorStudents } from "../api/instructorWorkspaceApi";
import { formatMoney, paymentMethodName, paymentMethods } from "../api/commercialDisplay";

type Capacity = 1 | 3 | 5;
type Step = 1 | 2 | 3 | 4;

const plans: ReadonlyArray<{
  capacity: Capacity;
  name: string;
  description: string;
  icon: typeof UserRound;
}> = [
  { capacity: 1, name: "Individual", description: "One Student in a selected Semester Offering.", icon: UserRound },
  { capacity: 3, name: "Team", description: "Up to three Students in one selected Offering.", icon: Users },
  { capacity: 5, name: "Group", description: "Up to five Students in one selected Offering.", icon: UsersRound },
];

const planCode = (capacity: Capacity) => `semester_offering_${capacity}` as const;
const formatDate = (value: string) => new Date(value).toLocaleDateString();

function offeringIsForSale(offering: SemesterOffering, now = Date.now()) {
  return offering.status === "active"
    && new Date(offering.startsAt).getTime() <= now
    && new Date(offering.endsAt).getTime() > now
    && (!offering.salesOpenAt || new Date(offering.salesOpenAt).getTime() <= now)
    && (!offering.salesCloseAt || new Date(offering.salesCloseAt).getTime() > now)
    && offering.includedCourseCount > 0;
}

function studentMatchesOffering(student: AdminStudentListItem, offering: SemesterOffering) {
  return student.platform?.platformCode?.trim().toLowerCase() === offering.brand.code.trim().toLowerCase()
    && student.academicInstitutionId === offering.institution.id
    && student.academicLevelId === offering.academicLevel.id
    && student.academicSemesterId === offering.academicSemester.id;
}

function unavailableReason(offering: SemesterOffering, now = Date.now()) {
  if (offering.status !== "active") return `Offering is ${offering.status}.`;
  if (new Date(offering.startsAt).getTime() > now) return "Offering term has not started.";
  if (new Date(offering.endsAt).getTime() <= now) return "Offering term has ended.";
  if (offering.salesOpenAt && new Date(offering.salesOpenAt).getTime() > now) return "Sales have not opened.";
  if (offering.salesCloseAt && new Date(offering.salesCloseAt).getTime() <= now) return "Sales have closed.";
  if (offering.includedCourseCount < 1) return "Offering has no included Courses.";
  return "Unavailable for purchase.";
}

export function PurchaseFlow({ brand, mode = "admin", compact = false, onInstructorOrderCreated }: { brand: BrandFilter; mode?: "admin" | "instructor"; compact?: boolean; onInstructorOrderCreated?: (order: { orderId: string }) => void }) {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const client = useQueryClient();
  const autoOpenHandled = useRef("");
  const optionsRequest = useRef(0);
  const offeringRequest = useRef(0);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const [open, setOpen] = useState(false);
  const [capacity, setCapacity] = useState<Capacity>(1);
  const [step, setStep] = useState<Step>(1);
  const [students, setStudents] = useState<AdminStudentListItem[]>([]);
  const [offerings, setOfferings] = useState<SemesterOffering[]>([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [selectedOfferingId, setSelectedOfferingId] = useState("");
  const [offeringDetail, setOfferingDetail] = useState<SemesterOffering | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<SemesterOfferingPaymentMethod>("bank_transfer");
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentEvidenceNote, setPaymentEvidenceNote] = useState("");
  const [priceConfirmed, setPriceConfirmed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [offeringLoading, setOfferingLoading] = useState(false);
  const [optionsFailed, setOptionsFailed] = useState(false);
  const [mutating, setMutating] = useState(false);
  const [error, setError] = useState("");
  const [studentSearch, setStudentSearch] = useState("");

  const close = useCallback(() => {
    if (mutating) return;
    optionsRequest.current += 1;
    offeringRequest.current += 1;
    setOpen(false);
    setError("");
  }, [mutating]);

  const loadOptions = useCallback(async () => {
    const request = ++optionsRequest.current;
    setLoading(true);
    setOptionsFailed(false);
    setError("");
    try {
      const [studentRows, offeringResult] = await Promise.all(mode === "instructor"
        ? [listInstructorStudents(), listInstructorSemesterOfferings()] as const
        : [listAllAdminStudents(brand), listSemesterOfferings(brand === "all" ? {} : { brand })] as const);
      if (optionsRequest.current !== request) return;
      setStudents(studentRows);
      setOfferings(offeringResult.items);
    } catch (cause) {
      if (optionsRequest.current !== request) return;
      setOptionsFailed(true);
      setError(extractApiErrorMessage(cause, "Purchase options could not be loaded."));
    } finally {
      if (optionsRequest.current === request) setLoading(false);
    }
  }, [brand, mode]);

  const startPurchase = useCallback((nextCapacity: Capacity, preselectedStudentId?: string | null) => {
    offeringRequest.current += 1;
    setCapacity(nextCapacity);
    setStep(1);
    setSelectedStudentIds(preselectedStudentId ? [preselectedStudentId] : []);
    setSelectedOfferingId("");
    setOfferingDetail(null);
    setOfferingLoading(false);
    setStudents([]);
    setOfferings([]);
    setPaymentMethod("bank_transfer");
    setPaymentReference("");
    setPaymentEvidenceNote("");
    setPriceConfirmed(false);
    setStudentSearch("");
    setOpen(true);
    void loadOptions();
  }, [loadOptions]);

  const autoStart = params.get("startPurchase") === "1";
  const autoStudentId = params.get("purchaseStudent");
  const rawCapacity = Number(params.get("capacity"));
  const autoCapacity: Capacity = rawCapacity === 3 || rawCapacity === 5 ? rawCapacity : 1;
  useEffect(() => {
    if (!autoStart) { autoOpenHandled.current = ""; return; }
    if (mutating) return;
    const request = `${autoCapacity}/${autoStudentId ?? ""}`;
    if (autoOpenHandled.current === request) return;
    autoOpenHandled.current = request;
    startPurchase(autoCapacity, autoStudentId);
    setParams((current) => {
      const clean = new URLSearchParams(current);
      clean.delete("startPurchase");
      clean.delete("purchaseStudent");
      clean.delete("capacity");
      if (mode === "admin") clean.delete("subscription");
      return clean;
    }, { replace: true });
  }, [autoCapacity, autoStart, autoStudentId, mode, mutating, setParams, startPurchase]);

  useEffect(() => {
    if (open && step > 1) stepHeading.current?.focus();
  }, [open, step]);

  const selectedStudents = useMemo(
    () => selectedStudentIds.map((id) => students.find((student) => student.id === id)).filter((student): student is AdminStudentListItem => Boolean(student)),
    [selectedStudentIds, students],
  );
  const selectedOffering = offeringDetail?.id === selectedOfferingId
    ? offeringDetail
    : offerings.find((offering) => offering.id === selectedOfferingId) ?? null;
  const compatibleOfferings = useMemo(() => offerings.filter((offering) =>
    selectedStudents.length > 0 && selectedStudents.every((student) => studentMatchesOffering(student, offering))), [offerings, selectedStudents]);
  const eligibleStudents = useMemo(() => students.filter((student) => {
    const statusAllowed = student.status === "active" || student.status === "pending";
    // Student eligibility is academic/brand compatibility. Saleability is a
    // separate Offering state and must not hide valid persisted Students from
    // the first wizard step when an Offering is still draft or closed.
    const hasCompatibleOffering = offerings.some((offering) => studentMatchesOffering(student, offering));
    return statusAllowed && !isAdminTestStudentName(student.displayName) && hasCompatibleOffering;
  }), [students, offerings]);
  const hasSaleableOfferingForEligibleStudents = useMemo(() => offerings.some((offering) =>
    offeringIsForSale(offering) && eligibleStudents.some((student) => studentMatchesOffering(student, offering))), [eligibleStudents, offerings]);
  const eligibleIds = new Set(eligibleStudents.map((student) => student.id));
  const invalidSelection = selectedStudentIds.some((id) => !eligibleIds.has(id));
  const compatibleStudents = useMemo(() => {
    const query = studentSearch.trim().toLocaleLowerCase();
    return eligibleStudents.filter((student) => selectedStudentIds.includes(student.id) || (
      (!selectedStudents.length || compatibleOfferings.some((offering) => studentMatchesOffering(student, offering)))
      && (!query || `${toEnglishStudentName(student.displayName)} ${student.academicInstitution ?? ""}`.toLocaleLowerCase().includes(query))));
  }, [compatibleOfferings, eligibleStudents, selectedStudentIds, selectedStudents, studentSearch]);
  const orderTotalMinor = selectedOffering ? selectedOffering.priceMinor * capacity : 0;
  const validOrderTotal = Number.isSafeInteger(orderTotalMinor) && orderTotalMinor > 0;
  const currentPlan = plans.find((plan) => plan.capacity === capacity)!;

  const toggleStudent = (studentId: string) => {
    offeringRequest.current += 1;
    setSelectedStudentIds((current) => {
      if (current.includes(studentId)) return current.filter((id) => id !== studentId);
      if (current.length >= capacity) return current;
      return [...current, studentId];
    });
    setSelectedOfferingId("");
    setOfferingDetail(null);
    setOfferingLoading(false);
    setPriceConfirmed(false);
    setError("");
  };

  const chooseOffering = async (offering: SemesterOffering) => {
    if (!offeringIsForSale(offering)) return;
    const request = ++offeringRequest.current;
    setSelectedOfferingId(offering.id);
    setOfferingDetail(null);
    setPriceConfirmed(false);
    setError("");
    setOfferingLoading(true);
    try {
      const result = mode === "instructor" ? await getInstructorSemesterOffering(offering.id) : await getSemesterOffering(offering.id);
      if (offeringRequest.current === request) setOfferingDetail(result);
    } catch (cause) {
      if (offeringRequest.current === request) setError(extractApiErrorMessage(cause, "Offering details could not be loaded. Select the offering to retry."));
    } finally {
      if (offeringRequest.current === request) setOfferingLoading(false);
    }
  };

  const createOrder = async () => {
    if (mutating || !selectedOffering || !offeringIsForSale(selectedOffering) || !validOrderTotal || !priceConfirmed || selectedStudentIds.length < 1 || selectedStudentIds.length > capacity
      || selectedStudents.length !== selectedStudentIds.length
      || invalidSelection || !selectedStudents.every((student) => studentMatchesOffering(student, selectedOffering))) return;
    setMutating(true);
    setError("");
    try {
      const input: CreateSemesterOfferingOrderInput = {
        semesterOfferingId: selectedOffering.id,
        planCode: planCode(capacity),
        selectedStudentProfileIds: selectedStudentIds,
        paymentMethod,
        ...(paymentReference.trim() ? { paymentReference: paymentReference.trim() } : {}),
        ...(paymentEvidenceNote.trim() ? { paymentEvidenceNote: paymentEvidenceNote.trim() } : {}),
      };
      const order = mode === "instructor"
        ? await createInstructorPurchaseRequest(input)
        : await createSemesterOfferingOrder(input);
      if (order.status !== "pending_review") throw new Error("The server did not return a pending-review Order.");
      setOpen(false);
      if (mode === "instructor") onInstructorOrderCreated?.({ orderId: order.orderId });
      else {
        void client.invalidateQueries({ queryKey: ["admin", "payment-orders"] });
        navigate(`/admin/payments?payment=${encodeURIComponent(order.orderId)}`);
      }
    } catch (cause) {
      setError(extractApiErrorMessage(cause, "The manual payment Order could not be created."));
    } finally {
      setMutating(false);
    }
  };

  const canContinue = step === 1
    ? selectedStudentIds.length > 0 && selectedStudentIds.length <= capacity && selectedStudents.length === selectedStudentIds.length
      && !invalidSelection && compatibleOfferings.length > 0
    : step === 2
      ? Boolean(selectedOffering && offeringDetail?.id === selectedOffering.id && offeringIsForSale(selectedOffering))
      : Boolean(selectedOffering && validOrderTotal && priceConfirmed);

  const next = () => {
    if (!canContinue) return;
    if (step < 4) setStep((current) => (current + 1) as Step);
    else void createOrder();
  };
  const PurchaseDrawer = mode === "instructor" ? Drawer : OperationsDrawer;

  return <>
    {compact ? <button type="button" className="admin-v2__button is-primary" onClick={() => startPurchase(1)}><Plus size={17} aria-hidden="true" /> Start purchase</button>
    : <section className="admin-v2__table-card admin-v2__plans" aria-labelledby="admin-v2-plans-title">
      <header>
        <div><h2 id="admin-v2-plans-title">{mode === "instructor" ? "Student purchase options" : "Plans & Packages"}</h2><p>{mode === "instructor" ? "Submit the selected plan for Super Admin payment review." : "Each purchase is tied to one real Semester Offering."}</p></div>
      </header>
      <div className="admin-v2__plan-grid">
        {plans.map((plan) => {
          const Icon = plan.icon;
          const priceCopy = "Price set by the selected Offering";
          return <article key={plan.capacity} className={plan.capacity === 1 ? "is-featured" : ""}>
            <span className="admin-v2__plan-icon"><Icon size={17} aria-hidden="true" /></span>
            <div className="admin-v2__plan-title"><h3>{plan.name}</h3>{plan.capacity === 1 && <small>STANDARD</small>}</div>
            <p>{plan.capacity} Seat{plan.capacity === 1 ? "" : "s"} · {plan.description}</p>
            <strong>{plan.capacity}<small> seat{plan.capacity === 1 ? "" : "s"}</small></strong>
            <ul>
              <li><Check size={13} />Access to included courses in the selected Offering</li>
              <li><Check size={13} />{priceCopy}</li>
              {plan.capacity > 1 && <li><Check size={13} />Friend pricing is eligibility-based, never automatic</li>}
            </ul>
            <button type="button" onClick={() => startPurchase(plan.capacity)}>{mode === "instructor" ? "Prepare request" : "Start purchase"}</button>
          </article>;
        })}
      </div>
    </section>}

    {open && <PurchaseDrawer
      title={mode === "instructor" ? "Prepare student purchase" : "New purchase"}
      subtitle={`${currentPlan.name} · ${capacity} ${capacity === 1 ? "seat" : "seats"}`}
      onClose={close}
      busy={mutating}
      footer={<FormActions>
        {step > 1 ? <button type="button" className="admin-v2__button" disabled={mutating} onClick={() => { setError(""); setStep((current) => (current - 1) as Step); }}><ChevronLeft size={14} aria-hidden="true" /> Back</button>
          : <button type="button" className="admin-v2__button" disabled={mutating} onClick={close}>Cancel</button>}
        <button type="button" className="admin-v2__button is-primary" disabled={mutating || loading || !canContinue} onClick={next}>
          {mutating ? "Submitting…" : step === 4 ? "Submit for payment review" : ["Choose offering", "Enter payment details", "Review order"][step - 1]}{step < 4 && <ChevronRight size={14} aria-hidden="true" />}
        </button>
      </FormActions>}
    >
      <div className="admin-v2__purchase-steps" aria-label="Purchase steps">
        {["Students", "Offering", "Payment", "Review"].map((label, index) => <span key={label} aria-current={step === index + 1 ? "step" : undefined} className={step === index + 1 ? "is-active" : step > index + 1 ? "is-complete" : ""}><i aria-hidden="true">{step > index + 1 ? <Check size={11} /> : index + 1}</i>{label}</span>)}
      </div>
      {error && <div className="admin-v2__purchase-error" role="alert">{error} {optionsFailed && <button type="button" className="admin-v2__button" onClick={() => void loadOptions()}>Retry</button>}</div>}
      {loading && <p className="admin-v2__purchase-status" role="status">Loading students and offerings…</p>}

      {!loading && !optionsFailed && step === 1 && <div className="admin-v2__purchase-step">
        <h3 ref={stepHeading} tabIndex={-1}>Choose students and seats</h3>
        <p>{capacity === 1 ? "Select one student for this purchase." : `Select up to ${capacity} students who share a brand and academic placement.`}</p>
        {invalidSelection && <div className="admin-v2__purchase-error" role="status">The preselected student is unavailable for this purchase. <button type="button" className="admin-v2__button" onClick={() => setSelectedStudentIds((current) => current.filter((id) => eligibleIds.has(id)))}>Remove unavailable selection</button></div>}
        {eligibleStudents.length > 0 && !hasSaleableOfferingForEligibleStudents && <div className="admin-v2__purchase-status" role="status">No matching offering is open for purchase. {mode === "admin" && "Check the dates and status in Semester offerings."}</div>}
        <FormField label="Plan" wide><select value={capacity} onChange={(event) => {
          const value = Number(event.target.value) as Capacity;
          if (selectedStudentIds.length > value) { setError("Remove students before selecting a smaller plan."); return; }
          setCapacity(value); setPriceConfirmed(false); setError("");
        }}><option value={1}>Individual · 1 seat</option><option value={3}>Team · 3 seats</option><option value={5}>Group · 5 seats</option></select></FormField>
        <OperationsSearch label="Search purchase students" placeholder="Find a student" value={studentSearch} onChange={setStudentSearch} />
        <div className="admin-v2__purchase-students" role="group" aria-label="Students for this purchase">
          {compatibleStudents.map((student) => {
            const checked = selectedStudentIds.includes(student.id);
            const fullName = student.displayName ?? "Student";
            return <label key={student.id} className={checked ? "is-selected" : ""}>
              <input type="checkbox" checked={checked} disabled={!checked && selectedStudentIds.length >= capacity} onChange={() => toggleStudent(student.id)} />
              <span><strong>{fullName}</strong><small>{student.academicInstitution ?? "Institution unavailable"} · {student.academicLevel ?? "Level unavailable"} · {student.academicSemester ?? "Semester unavailable"}</small></span>
              <small>{student.platform?.platformDisplayName ?? "Brand"}</small>
            </label>;
          })}
          {!eligibleStudents.length && <p className="admin-v2__empty">No active or pending students match an offering in this brand.</p>}
          {eligibleStudents.length > 0 && !compatibleStudents.length && <p className="admin-v2__empty">No eligible students match this search.</p>}
        </div>
        <p className="admin-v2__purchase-count">{selectedStudentIds.length} of {capacity} selected. {capacity > 1 && "The price includes every seat in the plan."}</p>
      </div>}

      {!loading && step === 2 && <div className="admin-v2__purchase-step">
        <h3 ref={stepHeading} tabIndex={-1}>Choose a semester offering</h3>
        <p>Choose an open offering that matches the selected students.</p>
        <div className="admin-v2__purchase-offerings">
          {compatibleOfferings.map((offering) => {
            const available = offeringIsForSale(offering);
            const selected = offering.id === selectedOfferingId;
            return <button type="button" key={offering.id} className={selected ? "is-selected" : ""} aria-pressed={selected} disabled={!available} onClick={() => void chooseOffering(offering)}>
              <span><strong>{offering.title}</strong><small>{offering.institution.name} · Year {offering.academicLevel.number} · Semester {offering.academicSemester.number}</small></span>
              <BrandBadge brand={offering.brand.code as "medway" | "elite" | "nexus"} />
              <small>{formatDate(offering.startsAt)} → {formatDate(offering.endsAt)}</small>
              <small>{offering.includedCourseCount} included Course{offering.includedCourseCount === 1 ? "" : "s"} · {formatMoney(offering.priceMinor, offering.currency)} / student</small>
              {!available && <em>{unavailableReason(offering)}</em>}
            </button>;
          })}
          {!compatibleOfferings.length && <p className="admin-v2__empty">No Semester Offering matches the selected Students’ Brand and academic placement.</p>}
        </div>
        {offeringLoading && <p className="admin-v2__purchase-status" role="status">Loading offering details…</p>}
        {offeringDetail && selectedOffering && <section className="admin-v2__purchase-included"><h4><BookOpen size={14} aria-hidden="true" /> Included courses</h4>{offeringDetail.includedCourses?.filter((course) => !course.removedAt).map((course) => <span key={course.courseId}>{course.title}</span>) ?? <span>{selectedOffering.includedCourseCount} included {selectedOffering.includedCourseCount === 1 ? "course" : "courses"}</span>}</section>}
      </div>}

      {!loading && step === 3 && selectedOffering && <div className="admin-v2__purchase-step">
        <h3 ref={stepHeading} tabIndex={-1}>Record payment details</h3>
        <div className="admin-v2__purchase-price"><span>Price per seat</span><strong>{formatMoney(selectedOffering.priceMinor, selectedOffering.currency)}</strong><span>Order total · {capacity} {capacity === 1 ? "seat" : "seats"}</span><strong>{formatMoney(orderTotalMinor, selectedOffering.currency)}</strong></div>
        <FormField label="Payment method" wide><select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value as SemesterOfferingPaymentMethod)}>{Object.entries(paymentMethods).map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select></FormField>
        <FormField label="Payment reference (optional)" wide><input value={paymentReference} onChange={(event) => setPaymentReference(event.target.value)} maxLength={500} placeholder="Reference supplied by the payer" /></FormField>
        <FormField label="Payment note (optional)" wide><textarea value={paymentEvidenceNote} onChange={(event) => setPaymentEvidenceNote(event.target.value)} maxLength={1000} placeholder="Add details that help verify this payment" /></FormField>
        <label className="admin-v2__purchase-confirm"><input type="checkbox" checked={priceConfirmed} onChange={(event) => setPriceConfirmed(event.target.checked)} /><span>I confirm the order amount.</span></label>
      </div>}

      {!loading && step === 4 && selectedOffering && <div className="admin-v2__purchase-step">
        <h3 ref={stepHeading} tabIndex={-1}>Review order</h3>
        <div className="admin-v2__purchase-review">
          <div><small>Plan</small><strong>{currentPlan.name} · {capacity} Seat{capacity === 1 ? "" : "s"}</strong></div>
          <div><small>Offering</small><strong>{selectedOffering.title}</strong><span>{selectedOffering.brand.name} · {selectedOffering.institution.name} · Year {selectedOffering.academicLevel.number} · Semester {selectedOffering.academicSemester.number}</span></div>
          <div><small>Term</small><strong>{formatDate(selectedOffering.startsAt)} → {formatDate(selectedOffering.endsAt)}</strong></div>
          <div><small>Students</small><strong>{selectedStudents.map((student) => student.displayName ?? "Student").join(", ")}</strong></div>
          <div><small>Payment method</small><strong>{paymentMethodName(paymentMethod)}</strong><span>{paymentReference.trim() || "No reference supplied"}</span>{paymentEvidenceNote.trim() && <span>{paymentEvidenceNote.trim()}</span>}</div>
          <div><small>Order total</small><strong>{formatMoney(orderTotalMinor, selectedOffering.currency)}</strong></div>
        </div>
        <p className="admin-v2__purchase-pending-note"><Layers3 size={14} aria-hidden="true" />Student access begins after payment approval.</p>
      </div>}
    </PurchaseDrawer>}
  </>;
}
