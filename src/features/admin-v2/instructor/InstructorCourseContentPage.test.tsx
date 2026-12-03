import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { InstructorCourseContentPage } from "./InstructorCourseContentPage";

const api = vi.hoisted(() => ({
  listStructure: vi.fn(), createStructureRecord: vi.fn(), updateStructureRecord: vi.fn(), listContentReviewRequests: vi.fn(),
  listLessonResources: vi.fn(), listLessonMedia: vi.fn(), createLessonResource: vi.fn(),
  createMediaAsset: vi.fn(), uploadAndVerifyMedia: vi.fn(), submitContentReview: vi.fn(),
  readVideoDuration: vi.fn(),
}));
vi.mock("../layout/AdminV2Layout", () => ({ useAdminV2: () => ({ workspace: {
  workspace: "instructor", brands: [{ id: "brand", code: "nexus", name: "Nexus" }],
  courses: [{ id: "course", brandId: "brand", code: "C", title: "Course", status: "published", academicInstitutionId: null, academicModuleId: null }],
} }) }));
vi.mock("../api/adminAcademicApi", () => ({ listStructure: api.listStructure, createStructureRecord: api.createStructureRecord, updateStructureRecord: api.updateStructureRecord }));
vi.mock("../api/adminContentApi", () => ({
  listContentReviewRequests: api.listContentReviewRequests, listLessonResources: api.listLessonResources,
  listLessonMedia: api.listLessonMedia, createLessonResource: api.createLessonResource,
  createMediaAsset: api.createMediaAsset, uploadAndVerifyMedia: api.uploadAndVerifyMedia,
  submitContentReview: api.submitContentReview,
}));
vi.mock("../api/uploadFileMetadata", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api/uploadFileMetadata")>()), readVideoDuration: api.readVideoDuration,
}));

function renderBuilder() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/course/course"]}><Routes><Route path="/course/:courseId" element={<InstructorCourseContentPage />} /></Routes></MemoryRouter></QueryClientProvider>);
}

let lessonRows: Array<{ id: string; title: string; status: "draft"|"published"; sortOrder: number; version: number; courseChapterId: string }>;

describe("Instructor lesson uploads", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    lessonRows = [{ id: "lesson", title: "Lesson", status: "draft", sortOrder: 1, version: 1, courseChapterId: "chapter" }];
    api.listStructure.mockImplementation(async () => ({ chapters: [{ id: "chapter", title: "Chapter", status: "draft", sortOrder: 1 }], lessons: lessonRows.map(item => ({ ...item })) }));
    api.updateStructureRecord.mockImplementation(async (_brandId: string, _courseId: string, _entity: string, id: string, body: { sortOrder?: number }) => {
      const row = lessonRows.find(item => item.id === id)!;
      row.sortOrder = body.sortOrder!;
      row.version += 1;
      return { ...row };
    });
    api.listLessonResources.mockResolvedValue([]);
    api.listContentReviewRequests.mockResolvedValue({ items: [] });
    api.listLessonMedia.mockResolvedValue({ assets: [], uploadPolicy: { maxUploadBytes: 1000, multipartThresholdBytes: 500, namespace: "production" } });
    api.createLessonResource.mockResolvedValue("resource");
    api.createMediaAsset.mockResolvedValue({ id: "asset" });
    api.uploadAndVerifyMedia.mockResolvedValue(undefined);
    api.submitContentReview.mockResolvedValue(undefined);
    api.readVideoDuration.mockResolvedValue(42);
  });

  it("uses the filename as title, reads duration automatically, and submits the uploaded file for review", async () => {
    const { container } = renderBuilder();
    await screen.findByText("Upload video or PDF");
    const file = new File(["video"], "lesson.mp4", { type: "video/mp4" });
    fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [file] } });
    expect((screen.getByLabelText("Resource title") as HTMLInputElement).value).toBe("lesson");
    expect(screen.queryByText("Video duration (seconds)")).toBeNull();
    expect((screen.getByRole("button", { name: "Upload file" }) as HTMLButtonElement).disabled).toBe(false);
    fireEvent.submit(container.querySelector("form.instructor-course-builder__upload")!);
    await waitFor(() => expect(api.submitContentReview).toHaveBeenCalledTimes(1));
    expect(api.readVideoDuration).toHaveBeenCalledWith(file);
    expect(api.createMediaAsset).toHaveBeenCalledWith(expect.anything(), "resource", "lesson", file, 42);
    expect(api.uploadAndVerifyMedia).toHaveBeenCalledTimes(1);
    expect((await screen.findByRole("status")).textContent).toMatch(/waiting for administrator review/i);
  });

  it("does not create a resource when video metadata is unreadable", async () => {
    api.readVideoDuration.mockRejectedValue(new Error("Could not read this video's duration."));
    const { container } = renderBuilder();
    await screen.findByText("Upload video or PDF");
    fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [new File(["x"], "broken.mp4", { type: "video/mp4" })] } });
    fireEvent.submit(container.querySelector("form.instructor-course-builder__upload")!);
    expect((await screen.findByRole("alert")).textContent).toContain("Could not read this video's duration.");
    expect(api.createLessonResource).not.toHaveBeenCalled();
  });

  it("submits the selected lesson for administrator review", async () => {
    renderBuilder();
    fireEvent.click(await screen.findByRole("button", { name: "Submit lesson for review" }));
    await waitFor(() => expect(api.submitContentReview).toHaveBeenCalledWith("brand", "course", expect.objectContaining({ targetType: "lesson", targetId: "lesson" })));
    expect(await screen.findByText(/Lesson submitted for administrator review/)).toBeTruthy();
  });

  it("moves a lesson with the arrow controls and confirms the saved server order", async () => {
    lessonRows = [
      { id: "lesson-a", title: "First lesson", status: "draft", sortOrder: 1, version: 1, courseChapterId: "chapter" },
      { id: "lesson-b", title: "Second lesson", status: "published", sortOrder: 2, version: 1, courseChapterId: "chapter" },
      { id: "lesson-c", title: "Third lesson", status: "draft", sortOrder: 3, version: 1, courseChapterId: "chapter" },
    ];
    renderBuilder();
    fireEvent.click(await screen.findByRole("button", { name: "Move Second lesson up" }));
    expect(await screen.findByText("Lesson order saved.")).toBeTruthy();
    expect([...lessonRows].sort((a, b) => a.sortOrder - b.sortOrder).map(item => item.id)).toEqual(["lesson-b", "lesson-a", "lesson-c"]);
    expect(api.updateStructureRecord).toHaveBeenCalledTimes(3);
  });

  it("moves a dragged lesson to the drop position", async () => {
    lessonRows = [
      { id: "lesson-a", title: "First lesson", status: "draft", sortOrder: 1, version: 1, courseChapterId: "chapter" },
      { id: "lesson-b", title: "Second lesson", status: "draft", sortOrder: 2, version: 1, courseChapterId: "chapter" },
      { id: "lesson-c", title: "Third lesson", status: "draft", sortOrder: 3, version: 1, courseChapterId: "chapter" },
    ];
    const { container } = renderBuilder();
    const handle = await screen.findByRole("button", { name: "Drag to reorder First lesson" });
    const data = new Map<string, string>();
    const dataTransfer = { effectAllowed: "", dropEffect: "", setData: (key: string, value: string) => data.set(key, value), getData: (key: string) => data.get(key) ?? "" };
    fireEvent.dragStart(handle, { dataTransfer });
    expect(data.get("text/plain")).toBe("lesson-a");
    expect(container.querySelectorAll(".instructor-course-builder__lesson-row")[0]?.className).toContain("is-dragging");
    const currentRows = container.querySelectorAll(".instructor-course-builder__lesson-row");
    fireEvent.dragOver(currentRows[1], { dataTransfer });
    expect(container.querySelectorAll(".instructor-course-builder__lesson-row")[1]?.className).toContain("is-drop-target");
    const dropRow=container.querySelectorAll(".instructor-course-builder__lesson-row")[1]!;
    fireEvent.drop(dropRow, { dataTransfer });
    await waitFor(() => expect(api.updateStructureRecord).toHaveBeenCalled());
    expect(await screen.findByText("Lesson order saved.")).toBeTruthy();
    expect([...lessonRows].sort((a, b) => a.sortOrder - b.sortOrder).map(item => item.id)).toEqual(["lesson-b", "lesson-a", "lesson-c"]);
  });

  it("shows an existing review when its version is returned as a string", async () => {
    api.listStructure.mockResolvedValue({ chapters: [{ id: "chapter", title: "Chapter", status: "draft", sortOrder: 1 }], lessons: [{ id: "lesson", title: "Lesson", status: "draft", version: 2, sortOrder: 1, courseChapterId: "chapter" }] });
    api.listContentReviewRequests.mockResolvedValue({ items: [{ id: "review", courseId: "course", targetType: "lesson", targetId: "lesson", submittedVersion: "2", status: "submitted" }] });
    renderBuilder();
    expect(await screen.findByText("Waiting for administrator approval.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Submit lesson for review" })).toBeNull();
  });
});
