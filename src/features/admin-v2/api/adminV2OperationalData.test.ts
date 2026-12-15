import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CourseRecord } from "../types/adminV2.types";
import { loadAdminOverviewData } from "./adminV2OperationalData";

const api = vi.hoisted(() => ({ getAdminOverview: vi.fn(), listAllAdminStudents: vi.fn() }));
vi.mock("./adminOperationsApi", () => api);

const brands = [{ code: "medway", status: "active" }, { code: "elite", status: "active" }] as const;
const baseCourse: CourseRecord = { id: "med", brand: "medway", title: "Anatomy", scope: "Standalone", curriculumUnitId: null, status: "Published", updated: "2026-12-01", instructors: [] };
const courses: CourseRecord[] = [baseCourse, { ...baseCourse, id: "elite", brand: "elite" }, { ...baseCourse, id: "draft", status: "Draft" }];

describe("admin overview data", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.listAllAdminStudents.mockResolvedValue([{
      id: "student-1", status: "active", platform: { platformCode: "medway" }, activeDeviceCount: 2, activeSessionCount: 1,
    }]);
    api.getAdminOverview.mockResolvedValue({ counts: { pendingPaymentReviews: 2, contentAwaitingRelease: 0, suspiciousSecurityEvents: 1, activeSubscriptions: 3, expiredSubscriptions: 0 } });
  });

  it("scopes published courses and the snapshot to the selected brand", async () => {
    const { overview } = await loadAdminOverviewData("medway", courses, brands);
    expect(api.getAdminOverview).toHaveBeenCalledTimes(1);
    expect(api.getAdminOverview).toHaveBeenCalledWith("medway");
    expect(overview).toMatchObject({ brand: "medway", counts: { publishedCourses: 1, totalStudents: 1, activeSessions: 1, pendingPaymentReviews: 2 } });
  });

  it("keeps student and course totals when the combined snapshot is unavailable", async () => {
    api.getAdminOverview.mockRejectedValueOnce(new Error("Brand report unavailable"));
    const { overview } = await loadAdminOverviewData("all", courses, brands);
    expect(overview.counts).toMatchObject({ publishedCourses: 2, totalStudents: 1 });
    expect(overview.counts.pendingPaymentReviews).toBeUndefined();
  });
});
