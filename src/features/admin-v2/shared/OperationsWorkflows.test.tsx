import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { AcademicInstitution, BrandAccess } from "../api/adminAcademicApi";
import type { SemesterOfferingOrder, Subscription, SubscriptionSeat } from "../api/adminCommercialApi";
import type { AdminStudentDetail } from "../api/adminStudentsApi";
import type { SemesterOffering } from "../api/semesterOfferingsApi";
import { PaymentsPage } from "../payments/PaymentsPage";
import { StudentsPage } from "../students/StudentsPage";
import { SubscriptionsPage } from "../subscriptions/SubscriptionsPage";

const api = vi.hoisted(() => ({
  listBrandAccess: vi.fn(), listInstitutions: vi.fn(), listAllAdminStudents: vi.fn(),
  createAdminStudent: vi.fn(), getAdminStudent: vi.fn(), getAdminEffectiveRole: vi.fn(), listPendingAccountDeletions: vi.fn(),
  listSemesterOfferingOrders: vi.fn(), getSemesterOfferingOrder: vi.fn(), reviewSemesterOfferingOrder: vi.fn(), createSemesterOfferingOrder: vi.fn(),
  listSubscriptions: vi.fn(), getSubscription: vi.fn(), listSubscriptionSeats: vi.fn(), mutateSeat: vi.fn(),
  listSemesterOfferings: vi.fn(), getSemesterOffering: vi.fn(),
}));

vi.mock("../layout/AdminV2Layout", () => ({ useAdminV2: () => ({ brand: "all", globalSearch: "" }) }));
vi.mock("../api/adminAcademicApi", () => api);
vi.mock("../api/adminCommercialApi", () => api);
vi.mock("../api/adminOperationsApi", () => ({ ...api, clearAdminOperationsCache: vi.fn() }));
vi.mock("../api/adminStudentsApi", () => api);
vi.mock("../api/adminRolesApi", () => api);
vi.mock("../api/adminAccountDeletionApi", () => api);
vi.mock("../api/semesterOfferingsApi", () => api);

const student: AdminStudentDetail = {
  id: "student-1", displayName: "Nour Hassan", emailMasked: "n***@example.edu", phoneMasked: null,
  createdAt: "2026-11-04T10:00:00Z", lastSeenAt: null, version: 4, status: "active", claimStatus: "claimed",
  platform: { platformCode: "medway" }, academicInstitution: "BUC", academicInstitutionId: "uni-1",
  academicLevel: "Year 1", academicLevelId: "year-1", academicSemester: "Semester 1", academicSemesterId: "sem-1",
  activeDeviceCount: 0, activeSessionCount: 0,
};
const otherStudent = { ...student, id: "student-2", displayName: "Omar Fawzy" };
const institution: AcademicInstitution = {
  id: "uni-1", code: "buc", displayName: "BUC", status: "active",
  levels: [{ id: "year-1", levelNumber: 1, displayTitle: "Year 1", status: "active", semesters: [
    { id: "sem-1", semesterNumber: 1, displayTitle: "Semester 1", status: "active", modules: [] },
    { id: "sem-2", semesterNumber: 2, displayTitle: "Semester 2", status: "active", modules: [] },
  ] }],
};
const brands: BrandAccess[] = [
  { id: "brand-1", code: "medway", name: "Medway", status: "active", allowedAcademicInstitutions: [institution] },
  { id: "brand-2", code: "elite", name: "Elite", status: "active", allowedAcademicInstitutions: [institution] },
];
const offering: SemesterOffering = {
  id: "offering-1", code: "buc-med-1", title: "Medicine first semester", description: null, status: "active", currency: "EGP",
  priceMinor: 100000, startsAt: "2020-01-01T00:00:00Z", endsAt: "2099-01-01T00:00:00Z", salesOpenAt: null, salesCloseAt: null,
  version: 1, includedCourseCount: 1, brand: brands[0], institution: { ...institution, name: "BUC" },
  academicLevel: { id: "year-1", number: 1, title: "Year 1" }, academicSemester: { id: "sem-1", number: 1, title: "Semester 1" },
};
const pending: SemesterOfferingOrder = {
  orderId: "pending-1", status: "pending_review", version: 3, planCode: "semester_offering_1", capacity: 1,
  pricePerStudentMinor: 100000, priceTotalMinor: 100000, currency: "EGP", paymentMethod: "instapay", paymentReference: "DEMO-REF",
  createdAt: "2026-11-04T10:00:00Z", brandCode: "medway", semesterOfferingId: offering.id, semesterOfferingCode: offering.code,
  semesterOfferingTitle: offering.title, institutionCode: "buc", academicLevelNumber: 1, academicSemesterNumber: 1, selectedStudentCount: 1,
  students: [{ studentProfileId: student.id, fullName: student.displayName! }],
};
const approved: SemesterOfferingOrder = { ...pending, orderId: "approved-1", status: "approved", subscriptionId: "sub-1", paymentReference: "ALREADY-PAID" };
const subscription: Subscription = {
  id: "sub-1", studentName: student.displayName!, studentProfileId: student.id, brandId: brands[0].id, brandCode: "medway", status: "active",
  capacity: 3, startsAt: "2026-01-01T00:00:00Z", endsAt: null, createdAt: "2026-01-01T00:00:00Z", semesterOfferingId: offering.id,
  version: 1, assignedSeatCount: 1, availableSeatCount: 2, activeGrantCount: 1, revokedGrantCount: 0, courses: [],
};
const assigned: SubscriptionSeat = {
  seatId: "seat-1", seatIndex: 1, status: "assigned", version: 7, replacementCount: 0, assignedAt: null, releasedAt: null,
  student: { studentProfileId: student.id, fullName: student.displayName!, accountStatus: "active" },
};
const empty: SubscriptionSeat = { ...assigned, seatId: "seat-2", seatIndex: 2, status: "available", version: 9, student: null };

function openRoute(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/admin/students" element={<StudentsPage />} />
    <Route path="/admin/payments" element={<PaymentsPage />} />
    <Route path="/admin/subscriptions" element={<SubscriptionsPage />} />
  </Routes></MemoryRouter></QueryClientProvider>);
}

describe("admin student and commercial workflows", () => {
  beforeAll(() => {
    if (!HTMLDialogElement.prototype.showModal) {
      HTMLDialogElement.prototype.showModal = function () { this.open = true; };
      HTMLDialogElement.prototype.close = function () { this.open = false; };
    }
  });

  beforeEach(() => {
    vi.clearAllMocks();
    api.listBrandAccess.mockResolvedValue(brands);
    api.listInstitutions.mockResolvedValue([institution]);
    api.listAllAdminStudents.mockResolvedValue([student, otherStudent]);
    api.getAdminStudent.mockResolvedValue(student);
    api.getAdminEffectiveRole.mockResolvedValue({ roleCodes: ["platform_owner"] });
    api.listPendingAccountDeletions.mockResolvedValue([]);
    api.createAdminStudent.mockResolvedValue({ studentProfileId: "new-student", accountIdentifier: "LEARN-001", setupCode: "CODE-321", setupExpiresAt: null });
    api.listSemesterOfferingOrders.mockResolvedValue({ items: [pending, approved] });
    api.getSemesterOfferingOrder.mockImplementation(async (id: string) => id === approved.orderId ? approved : { ...pending, version: 5 });
    api.listSubscriptions.mockResolvedValue({ items: [subscription] });
    api.getSubscription.mockResolvedValue(subscription);
    api.listSubscriptionSeats.mockResolvedValue({ subscriptionId: subscription.id, seats: [assigned, empty] });
    api.mutateSeat.mockResolvedValue({ ...empty, status: "assigned" });
    api.listSemesterOfferings.mockResolvedValue({ items: [offering] });
    api.getSemesterOffering.mockResolvedValue(offering);
  });

  it("opens the correct student, then creates with an explicit placement and shows setup credentials", async () => {
    openRoute("/admin/students");
    fireEvent.click(await screen.findByRole("button", { name: "View Nour Hassan" }));
    const profile = await screen.findByRole("dialog", { name: "Nour Hassan" });
    await within(profile).findByRole("button", { name: "Edit profile" });
    expect(api.getAdminStudent).toHaveBeenCalledWith("student-1", "medway");
    fireEvent.click(within(profile).getByRole("button", { name: "Close" }));

    fireEvent.click(screen.getByRole("button", { name: "Add student" }));
    const form = within(screen.getByRole("dialog", { name: "Add student" }));
    await form.findByRole("option", { name: "Elite" });
    const brand = form.getByLabelText("Brand") as HTMLSelectElement;
    expect(brand.value).toBe("");
    fireEvent.change(form.getByLabelText("Full name"), { target: { value: "Mariam Adel" } });
    fireEvent.change(brand, { target: { value: "elite" } });
    const semester = form.getByLabelText("Semester") as HTMLSelectElement;
    expect(semester.value).toBe("");
    fireEvent.change(semester, { target: { value: "sem-2" } });
    fireEvent.click(form.getByRole("button", { name: "Create student" }));

    expect(await screen.findByText("CODE-321")).toBeTruthy();
    expect(screen.getByText("LEARN-001")).toBeTruthy();
    expect(api.createAdminStudent.mock.calls[0]?.[0]).toEqual({ fullName: "Mariam Adel", brandCode: "elite", academicInstitutionCode: "buc", academicLevelNumber: 1, academicSemesterNumber: 2 });
  });

  it("opens the student creation form from a dashboard shortcut and returns to the directory on cancel", async () => {
    openRoute("/admin/students?add=1");
    const form = within(await screen.findByRole("dialog", { name: "Add student" }));
    fireEvent.click(form.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog", { name: "Add student" })).toBeNull();
    expect(await screen.findByRole("region", { name: "Student directory filters and results" })).toBeTruthy();
  });

  it("honors a reviewed payment link on the pending queue and submits the version from the review details", async () => {
    api.reviewSemesterOfferingOrder.mockResolvedValue({ orderId: pending.orderId, status: "approved", subscriptionId: "sub-new" });
    openRoute(`/admin/payments?payment=${approved.orderId}`);
    expect(await screen.findByText("ALREADY-PAID")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Approve payment" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Back to review queue" }));
    fireEvent.click(await screen.findByRole("button", { name: "Review order pending-" }));
    fireEvent.click(await screen.findByRole("button", { name: "Approve payment" }));
    fireEvent.change(screen.getByLabelText("Review note"), { target: { value: "Transfer verified" } });
    fireEvent.click(screen.getByRole("button", { name: "Approve payment" }));
    await waitFor(() => expect(api.reviewSemesterOfferingOrder).toHaveBeenCalledWith(pending.orderId, "approve", 5, "Transfer verified"));
    const link = await screen.findByRole("link", { name: "View subscription" });
    expect(link.getAttribute("href")).toBe("/admin/subscriptions?subscription=sub-new");
  });

  it("clears a cancelled seat draft and submits the selected seat's version", async () => {
    openRoute("/admin/subscriptions?subscription=sub-1");
    fireEvent.click(await screen.findByRole("button", { name: "Manage seats" }));
    fireEvent.click(await screen.findByRole("button", { name: "Release seat 1" }));
    fireEvent.change(screen.getByLabelText("Reason for the change"), { target: { value: "Abandoned draft" } });
    fireEvent.click(screen.getByRole("button", { name: "Back to seats" }));
    fireEvent.click(screen.getByRole("button", { name: "Assign seat 2" }));
    await screen.findByRole("option", { name: /Omar Fawzy/ });
    fireEvent.change(screen.getByLabelText("Student to assign"), { target: { value: otherStudent.id } });
    fireEvent.click(screen.getByRole("button", { name: "Assign seat" }));
    await waitFor(() => expect(api.mutateSeat).toHaveBeenCalledWith(subscription.id, empty.seatId, "assign", { expectedVersion: 9, studentProfileId: otherStudent.id }));
    expect(await screen.findByText("Seat 2 assigned.")).toBeTruthy();
  });

  it("keeps the student selected when purchase search text changes", async () => {
    openRoute("/admin/subscriptions?startPurchase=1&purchaseStudent=student-1");
    const dialog = within(await screen.findByRole("dialog", { name: "New purchase" }));
    const checked = await dialog.findByRole("checkbox", { name: /Nour Hassan/ }) as HTMLInputElement;
    expect(checked.checked).toBe(true);
    fireEvent.change(dialog.getByLabelText("Search purchase students"), { target: { value: "Something else" } });
    fireEvent.click(dialog.getByRole("button", { name: "Choose offering" }));
    expect(await dialog.findByRole("heading", { name: "Choose a semester offering" })).toBeTruthy();
  });
});
