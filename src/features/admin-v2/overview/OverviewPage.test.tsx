import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getAdminNavigation } from "../../../app/pages/admin/adminNavigation";
import { OverviewPage } from "./OverviewPage";

const hooks = vi.hoisted(() => ({ useAdminV2: vi.fn(), useAdminSupportConversations: vi.fn() }));
vi.mock("../layout/AdminV2Layout", () => ({ useAdminV2: hooks.useAdminV2, AdminV2DomainStatus: () => null }));
vi.mock("../api/useAdminSupport", () => ({ useAdminSupportConversations: hooks.useAdminSupportConversations }));

const counts = { totalStudents: 22, activeStudents: 18, publishedCourses: 12, activeSubscriptions: 14, expiredSubscriptions: 2, activeSessions: 6,
  activeDevices: 8, pendingPaymentReviews: 3, contentAwaitingRelease: 0, suspiciousSecurityEvents: 2 };
const refreshServerDomains = vi.fn();
const refetch = vi.fn();

const mount = () => render(<MemoryRouter><OverviewPage /></MemoryRouter>);

describe("admin overview", () => {
  beforeEach(() => {
    hooks.useAdminV2.mockReturnValue({ brand: "all", overview: { brand: "all", counts }, domainLoading: false, domainError: "",
      workspace: { workspace: "super_admin", displayRole: "Super Admin" }, refreshServerDomains });
    hooks.useAdminSupportConversations.mockReturnValue({ isSuccess: true, isPending: false, data: [{ conversationId: "request/7", unreadCount: 2 }], refetch });
  });

  it("provides the workspace's admin destinations and shortcuts to the matching queues", () => {
    mount();
    const tools = within(screen.getByRole("region", { name: "Admin tools" }));
    expect(tools.getAllByRole("link").map((link) => link.getAttribute("href")).sort()).toEqual(
      getAdminNavigation("super_admin").filter((item) => item.path !== "/admin").map((item) => item.path).sort(),
    );
    expect(screen.getByRole("link", { name: /payment review.*3 pending/i }).getAttribute("href")).toBe("/admin/payments?status=pending_review");
    expect(screen.getByRole("link", { name: /security flags.*2 flagged/i }).getAttribute("href")).toBe("/admin/security?tab=flagged");
    expect(screen.getByRole("link", { name: /unread support.*1 unread/i }).getAttribute("href")).toBe("/admin/support?conversation=request%2F7");
    expect(screen.getByRole("link", { name: /active subscriptions/i }).getAttribute("href")).toBe("/admin/subscriptions?status=active");
    expect(screen.getByRole("link", { name: /add student/i }).getAttribute("href")).toBe("/admin/students?add=1");
    fireEvent.click(screen.getByRole("button", { name: "Refresh overview" }));
    expect(refreshServerDomains).toHaveBeenCalled();
    expect(refetch).toHaveBeenCalled();
  });

  it("uses the brand admin's destinations and treats counts from a different brand as unavailable", () => {
    hooks.useAdminV2.mockReturnValue({ brand: "elite", overview: { brand: "medway", counts }, domainLoading: false, domainError: "",
      workspace: { workspace: "brand_admin", displayRole: "Brand Admin" }, refreshServerDomains });
    hooks.useAdminSupportConversations.mockReturnValue({ isSuccess: true, isPending: false, data: [], refetch });
    mount();
    const tools = within(screen.getByRole("region", { name: "Admin tools" }));
    expect(tools.getAllByRole("link").map((link) => link.getAttribute("href")).sort()).toEqual(
      getAdminNavigation("brand_admin").filter((item) => item.path !== "/admin").map((item) => item.path).sort(),
    );
    expect(screen.queryByRole("link", { name: /published courses/i })).toBeNull();
    const queues = within(screen.getByRole("region", { name: "Needs your attention" }));
    expect(queues.getAllByText("Unavailable")).toHaveLength(3);
    expect(queues.queryByText("All caught up")).toBeNull();
  });
});
