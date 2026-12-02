import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { mapInstitutionsToCurriculum } from "../api/adminV2Mappers";
import { CurriculumPage } from "./CurriculumPage";

const mapped = mapInstitutionsToCurriculum([
  {
    id: "inst-delta",
    code: "delta",
    displayName: "Delta University",
    status: "active",
    levels: [
      {
        id: "lvl-1",
        levelNumber: 1,
        displayTitle: "Year 1",
        status: "active",
        semesters: [
          {
            id: "sem-1",
            semesterNumber: 1,
            displayTitle: "Semester 1",
            status: "active",
            modules: [
              {
                id: "mod-1",
                code: "DELTA-Y1-S1-BASICS1",
                sourceDisplayLabel: "Basic of Health and Life 1",
                sourceType: "admin",
                displayTitle: "Basic of Health and Life 1",
                description: "Foundations module",
                credits: null,
                sortOrder: 1,
                reviewStatus: "unreviewed",
                resourceCount: 6,
                chapters: [
                  { id: "ch-2", code: "PHYS-1", title: "Physiology", sortOrder: 2, status: "active" },
                  { id: "ch-1", code: "ANAT-1", title: "Human Anatomy", sortOrder: 1, status: "active" },
                  { id: "ch-old", code: "OLD-1", title: "Retired Subject", sortOrder: 3, status: "retired" },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
]);

vi.mock("../layout/AdminV2Layout", () => ({
  AdminV2DomainStatus: () => null,
  useAdminV2: () => ({
    brand: "nexus",
    domainLoading: false,
    refreshServerDomains: vi.fn(),
    data: {
      ...mapped,
      courses: [
        {
          id: "crs-1",
          title: "Basics 1 (Nexus)",
          brand: "nexus",
          scope: "Curriculum",
          curriculumUnitId: "mod-1",
          status: "Published",
          updated: "2026-01-01",
          instructors: [],
        },
      ],
    },
  }),
}));

describe("CurriculumPage module subjects dropdown", () => {
  it("preserves sorted chapters and resourceCount in mapInstitutionsToCurriculum", () => {
    expect(mapped.curriculumUnits[0]?.resourceCount).toBe(6);
    expect(mapped.curriculumUnits[0]?.chapters?.map((c) => c.title)).toEqual([
      "Human Anatomy",
      "Physiology",
      "Retired Subject",
    ]);
  });

  it("expands a module dropdown to show its active subjects and mapped courses", () => {
    render(<CurriculumPage />);

    const moduleButton = screen.getByRole("button", { name: /Basic of Health and Life 1/i });
    expect(moduleButton.getAttribute("aria-expanded")).toBe("false");
    expect(moduleButton.textContent).toContain("2 subjects");

    fireEvent.click(moduleButton);

    expect(moduleButton.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getAllByText("Human Anatomy").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Physiology").length).toBeGreaterThan(0);
    expect(screen.queryByText("Retired Subject")).toBeNull();
    expect(screen.getByText("Basics 1 (Nexus)")).toBeTruthy();
  });
});
