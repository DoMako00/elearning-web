import { ArrowLeft, ArrowRight, BookOpen, CalendarDays, ChevronDown, Clock3, Layers3, Sparkles, TrendingUp } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Area, AreaChart, ResponsiveContainer, Tooltip, YAxis } from "recharts";
import { useAuth } from "../../../app/providers/AuthProvider";
import { CourseLibrary } from "../../../components/ui/CourseLibrary";
import { MyCoursesSkeleton } from "../../../components/ui/Skeleton";
import heroBackground from "../../../Assets/dashboard/my-courses-hero-background.webp";
import "./MyCoursesCards.css";
import { useStudentCourseList } from "../api/useStudentCourses";
import { useStudentProgress, useStudentSavedCourses, useToggleStudentSavedCourse } from "../api/useStudentLearning";
import { classifyStudentApiError } from "../api/studentApiErrors";
import type { StudentCourse } from "../../../components/ui/CourseLibrary/courses.data";
import { toReferenceCourse, toSubjectCards } from "./referenceCourseMapper";
export type { StudentCourse };

function PaceCustomTooltip({ active, payload }: { active?: boolean; payload?: Array<{value: number}> }) {
  return active && payload?.length ? <div className="pace-tooltip">{payload[0].value} lessons</div> : null;
}

export function MyCoursesPage() {
  const navigate = useNavigate();
  const auth = useAuth();
  const mine = useStudentCourseList("mine");
  const explore = useStudentCourseList("explore");
  const progressQuery = useStudentProgress();
  const saved = useStudentSavedCourses();
  const save = useToggleStudentSavedCourse();
  const [statusFilter, setStatusFilter] = useState<"in-progress" | "completed" | "saved">("in-progress");
  const [sortBy, setSortBy] = useState<"opened" | "progress" | "title">("opened");
  const [isSortOpen, setIsSortOpen] = useState(false);
  const sortRef = useRef<HTMLDivElement>(null);
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [selectedModuleIndex, setSelectedModuleIndex] = useState(0);
  const [isCarouselHovered, setIsCarouselHovered] = useState(false);
  const [isCarouselFocused, setIsCarouselFocused] = useState(false);
  const [isPaceMonthly, setIsPaceMonthly] = useState(false);
  const bookmarked = useMemo(() => Object.fromEntries((saved.data ?? []).map((item) => [item.courseId, true])), [saved.data]);
  const enrolledCourses = useMemo(() => [...(mine.data ?? [])].sort((a,b) => {
    const activity = (id: string) => progressQuery.data?.courses.find(item => item.courseId === id)?.lastActivityAt ?? "";
    return activity(b.courseId).localeCompare(activity(a.courseId));
  }).map(course => toReferenceCourse(course, progressQuery.data)), [mine.data, progressQuery.data]);
  const moduleIds = useMemo(() => new Set((mine.data ?? []).filter(course => course.cataloguePresentation === "module_based").map(course => course.courseId)), [mine.data]);
  const moduleCourses = useMemo(() => enrolledCourses.filter(course => moduleIds.has(course.id)), [enrolledCourses, moduleIds]);
  const activeModuleIndex = moduleCourses.length ? selectedModuleIndex % moduleCourses.length : 0;
  const activeModule = moduleCourses[activeModuleIndex] ?? null;
  const recommendedCourses = useMemo(() => (explore.data ?? []).filter(course => !mine.data?.some(item => item.courseId === course.courseId)).map(course => toReferenceCourse(course, progressQuery.data)), [explore.data, mine.data, progressQuery.data]);
  const activeModuleItem = mine.data?.find(course => course.courseId === activeModule?.id);
  const isModuleBased = Boolean(activeModule);
  const moduleSubjects = useMemo(() => activeModuleItem ? toSubjectCards(activeModuleItem) : [], [activeModuleItem]);
  const libraryRecommendations = isModuleBased ? [] : recommendedCourses;
  const recommendedCourseIds = libraryRecommendations.map(course => course.id);
  const inProgressCount = enrolledCourses.filter(course => course.status === "in-progress").length;
  const completedCount = enrolledCourses.filter(course => course.status === "completed").length;
  const savedCount = [...enrolledCourses, ...libraryRecommendations].filter(course => bookmarked[course.id]).length;
  const isCoursesLoading = auth.status !== "unauthenticated" && mine.isPending;
  const coursesError = mine.isError ? classifyStudentApiError(mine.error).message : null;
  const canRetry = !mine.isError || ["unavailable", "unknown"].includes(classifyStudentApiError(mine.error).kind);
  const toggleBookmark = (courseId: string) => save.mutate({ courseId, saved: !bookmarked[courseId] });
  useEffect(() => {
    const close = (event: MouseEvent) => { if (!sortRef.current?.contains(event.target as Node)) setIsSortOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  useEffect(() => {
    if (moduleCourses.length < 2 || isCarouselHovered || isCarouselFocused) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      setSelectedModuleIndex(current => (current + 1) % moduleCourses.length);
    }, 7000);
    return () => window.clearInterval(timer);
  }, [activeModuleIndex, isCarouselFocused, isCarouselHovered, moduleCourses.length]);
  // The API provides a seven-day window only; a monthly series is never invented.
  const pacePoints = isPaceMonthly ? [] : (progressQuery.data?.weekDays ?? []).map(day => ({value: day.completedLessons}));
  const sortLabel = { opened: "Last opened", progress: "Progress: High to Low", title: "Title: A–Z" }[sortBy];
  const showLibraryRow = !isCoursesLoading && auth.status === "authenticated" && !coursesError && (
    (enrolledCourses.length > 0 && (!isModuleBased || moduleSubjects.length > 0)) ||
    (isModuleBased && moduleSubjects.length === 0)
  );
  if (isCoursesLoading) return <MyCoursesSkeleton />;

  return (
    <section className="student-page student-page--courses" aria-labelledby="my-courses-title">
      <div className="my-courses-workspace">
        <div className={`my-courses-content-grid${showLibraryRow ? " my-courses-content-grid--with-library" : ""}`}>
          <section className="my-courses-main-column">
            {auth.status !== "authenticated" ? (
              <div className="dashboard-feedback" role="status">
                <strong>Sign in to view your courses.</strong>
                <button type="button" onClick={() => navigate("/auth/sign-in", { state: { from: "/" } })}>Sign in</button>
              </div>
            ) : coursesError ? (
              <div className="dashboard-feedback dashboard-feedback--error" role="alert">
                <span>{coursesError}</span>
                {canRetry ? <button type="button" onClick={() => void mine.refetch()}>Try again</button> : null}
              </div>
            ) : enrolledCourses.length === 0 ? (
              <div className="dashboard-feedback" role="status">No enrolled courses or modules are available for this student yet.</div>
            ) : (
              <div className="my-courses-overview">
                {activeModule ? (
                  <article
                    className="course-focus-card course-focus-card--carousel"
                    aria-label="Enrolled modules"
                    aria-roledescription="carousel"
                    onPointerEnter={() => setIsCarouselHovered(true)}
                    onPointerLeave={() => setIsCarouselHovered(false)}
                    onFocusCapture={() => setIsCarouselFocused(true)}
                    onBlurCapture={(event) => {
                      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsCarouselFocused(false);
                    }}
                    style={{ backgroundImage: `url(${heroBackground})` }}
                  >
                    <div className="course-focus-card__art" aria-hidden="true">
                      {activeModule.heroOverlay ? <img key={activeModule.id} src={activeModule.heroOverlay} alt="" /> : null}
                    </div>

                    <div
                      key={activeModule.id}
                      className="course-focus-card__content course-focus-card__content--module"
                      role="group"
                      aria-roledescription="slide"
                      aria-label={`Module ${activeModuleIndex + 1} of ${moduleCourses.length}`}
                      aria-live="off"
                    >
                      <span className="course-focus-card__status"><Layers3 size={14} aria-hidden="true" /> Module {activeModuleIndex + 1} of {moduleCourses.length}</span>
                      <h2>{activeModule.title}</h2>
                      <p className="course-focus-card__subtitle">{activeModule.subtitle}</p>
                      <div className="module-activity">
                        <BookOpen size={20} aria-hidden="true" />
                        <div>
                          <small>{activeModule.lessonLabel ?? "Course content"}</small>
                          <strong>{activeModule.lessonText}</strong>
                        </div>
                      </div>
                      <p className="course-focus-card__availability">
                        <Clock3 aria-hidden="true" />
                        <span>{activeModule.opened}</span>
                      </p>
                    </div>

                    {moduleCourses.length > 1 ? (
                      <div className="course-focus-card__carousel-controls" role="group" aria-label="Module carousel controls">
                        <button type="button" aria-label="Previous module" onClick={() => setSelectedModuleIndex((activeModuleIndex - 1 + moduleCourses.length) % moduleCourses.length)}>
                          <ArrowLeft aria-hidden="true" />
                        </button>
                        <button type="button" aria-label="Next module" onClick={() => setSelectedModuleIndex((activeModuleIndex + 1) % moduleCourses.length)}>
                          <ArrowRight aria-hidden="true" />
                        </button>
                      </div>
                    ) : null}

                    <footer className="course-focus-card__footer">
                      <div>
                        <small>Module code</small>
                        <b>{activeModule.summary}</b>
                      </div>
                      {moduleCourses.length > 1 ? (
                        <div className="course-focus-card__carousel-indicators" role="group" aria-label="Choose a module">
                          <span>{activeModuleIndex + 1} / {moduleCourses.length}</span>
                          {moduleCourses.map((module, index) => (
                            <button
                              key={module.id}
                              type="button"
                              className={index === activeModuleIndex ? "is-active" : ""}
                              aria-label={`Show module ${index + 1}: ${module.title}`}
                              aria-current={index === activeModuleIndex ? "true" : undefined}
                              onClick={() => setSelectedModuleIndex(index)}
                            />
                          ))}
                        </div>
                      ) : null}
                    </footer>
                  </article>
                ) : (
                  <article className="course-focus-card course-focus-card--empty" aria-label="No modules available" style={{ backgroundImage: `url(${heroBackground})` }}>
                    <div className="course-focus-card__content">
                      <span className="course-focus-card__status">Modules</span>
                      <h2>No modules to show</h2>
                      <p className="course-focus-card__subtitle">Your enrolled modules will appear here.</p>
                    </div>
                  </article>
                )}

              </div>
            )}

          </section>
          <aside className="my-courses-side-column">
            <header className="my-courses-heading">
              <div className="my-courses-heading__controls" aria-label="Course status controls">
                <div className="course-status-tabs" role="tablist" aria-label="Course status">
                  <button
                    type="button"
                    className={`course-status-tabs__tab ${statusFilter === "in-progress" ? "is-active" : ""}`}
                    role="tab"
                    aria-selected={statusFilter === "in-progress"}
                    onClick={() => setStatusFilter("in-progress")}
                  >
                    In progress <b>{inProgressCount}</b>
                  </button>
                  <button
                    type="button"
                    className={`course-status-tabs__tab ${statusFilter === "completed" ? "is-active" : ""}`}
                    role="tab"
                    aria-selected={statusFilter === "completed"}
                    onClick={() => setStatusFilter("completed")}
                  >
                    Completed <b>{completedCount}</b>
                  </button>
                  <button
                    type="button"
                    className={`course-status-tabs__tab ${statusFilter === "saved" ? "is-active" : ""}`}
                    role="tab"
                    aria-selected={statusFilter === "saved"}
                    onClick={() => setStatusFilter("saved")}
                  >
                    Saved <b>{savedCount}</b>
                  </button>
                </div>

                <div className="relative" ref={sortRef}>
                  <button
                    type="button"
                    className="course-sort cursor-pointer inline-flex items-center gap-2"
                    aria-label="Sort courses"
                    aria-haspopup="listbox"
                    aria-expanded={isSortOpen}
                    onClick={() => setIsSortOpen(!isSortOpen)}
                  >
                    <Clock3 aria-hidden="true" />
                    <span>{sortLabel}</span>
                    <ChevronDown aria-hidden="true" className={`size-3.5 transition-transform ${isSortOpen ? "rotate-180" : ""}`} />
                  </button>

                  {isSortOpen && (
                    <ul
                      className="absolute top-[calc(100%+6px)] right-0 z-30 min-w-47.5 p-1.5 list-none bg-white border border-[#dfe9e3] rounded-xl shadow-lg"
                      role="listbox"
                      aria-label="Sort options"
                    >
                      <li
                        role="option"
                        aria-selected={sortBy === "opened"}
                        tabIndex={0}
                        onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSortBy("opened"); setIsSortOpen(false); } }}
                        className={`px-3 py-2 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
                          sortBy === "opened" ? "bg-[#eefaf2] text-[#15803d]" : "text-[#334155] hover:bg-[#f8faf9]"
                        }`}
                        onClick={() => {
                          setSortBy("opened");
                          setIsSortOpen(false);
                        }}
                      >
                        Last opened
                      </li>
                      <li
                        role="option"
                        aria-selected={sortBy === "progress"}
                        tabIndex={0}
                        onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSortBy("progress"); setIsSortOpen(false); } }}
                        className={`px-3 py-2 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
                          sortBy === "progress" ? "bg-[#eefaf2] text-[#15803d]" : "text-[#334155] hover:bg-[#f8faf9]"
                        }`}
                        onClick={() => {
                          setSortBy("progress");
                          setIsSortOpen(false);
                        }}
                      >
                        Progress: High to Low
                      </li>
                      <li
                        role="option"
                        aria-selected={sortBy === "title"}
                        tabIndex={0}
                        onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSortBy("title"); setIsSortOpen(false); } }}
                        className={`px-3 py-2 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
                          sortBy === "title" ? "bg-[#eefaf2] text-[#15803d]" : "text-[#334155] hover:bg-[#f8faf9]"
                        }`}
                        onClick={() => {
                          setSortBy("title");
                          setIsSortOpen(false);
                        }}
                      >
                        Title: A–Z
                      </li>
                    </ul>
                  )}
                </div>
              </div>
            </header>
            {!isCoursesLoading && auth.status === "authenticated" && !coursesError && enrolledCourses.length > 0 ? (
              <div className="my-courses-overview__summaries">
                <article className="course-summary course-summary--week">
                  <header>
                    <h2>This week</h2>
                    <CalendarDays aria-hidden="true" />
                  </header>
                  <div className="week-days" role="status">
                    <p>{progressQuery.isLoading ? "Loading your activity…" : progressQuery.isError ? "Your activity could not be loaded." : `${progressQuery.data?.weeklyCompletedLessons ?? 0} lessons completed this week.`}</p>
                  </div>
                  <footer>
                    <Clock3 aria-hidden="true" />
                    <b>Weekly activity</b>
                    <span>{progressQuery.data ? "Based on recorded lesson activity." : "Activity is currently unavailable."}</span>
                  </footer>
                </article>

                <article className="course-summary course-summary--pace">
                  <header className="flex justify-between items-start">
                    <div>
                      <h2>Your pace</h2>
                      <strong className="pace-completion">
                        {progressQuery.data ? `${progressQuery.data.completionPercent}%` : "—"}
                        {progressQuery.data && (
                          <svg viewBox="0 0 36 36" aria-hidden="true" className="pace-completion__ring">
                            <circle cx="18" cy="18" r="14" fill="none" stroke="#daede4" strokeWidth="4" />
                            <circle cx="18" cy="18" r="14" fill="none" stroke="currentColor" strokeWidth="4"
                              pathLength="100" strokeDasharray={`${Math.min(100, Math.max(0, progressQuery.data.completionPercent))} 100`}
                              transform="rotate(-90 18 18)" />
                          </svg>
                        )}
                      </strong>
                      <small>Overall completion</small>
                    </div>
                    <div className="pace-header-actions">
                      <div className="pace-switch" role="group" aria-label="Pace timeframe selector">
                        <button
                          type="button"
                          className={`pace-switch__btn ${!isPaceMonthly ? "is-active" : ""}`}
                          onClick={() => setIsPaceMonthly(false)}
                          aria-pressed={!isPaceMonthly}
                        >
                          Weekly
                        </button>
                        <button
                          type="button"
                          className={`pace-switch__btn ${isPaceMonthly ? "is-active" : ""}`}
                          onClick={() => setIsPaceMonthly(true)}
                          aria-pressed={isPaceMonthly}
                        >
                          Monthly
                        </button>
                      </div>
                      <TrendingUp aria-hidden="true" />
                    </div>
                  </header>
                  <div className="pace-chart-container" role="status" aria-label={isPaceMonthly ? "Monthly activity is unavailable" : "Recorded weekly lesson activity"}>
                    {isPaceMonthly || progressQuery.isError ? <p>{isPaceMonthly ? "Monthly activity is not available." : "Activity could not be loaded."}</p> : null}
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={pacePoints}
                        margin={{ top: 8, right: 4, bottom: 0, left: 4 }}
                      >
                        <defs>
                          <linearGradient id="paceFillGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#24ad68" stopOpacity={0.25} />
                            <stop offset="100%" stopColor="#24ad68" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <YAxis domain={[0, "auto"]} hide width={0} />
                        <Tooltip content={<PaceCustomTooltip />} cursor={false} />
                        <Area
                          type="monotone"
                          dataKey="value"
                          stroke="#24ad68"
                          strokeWidth={2.5}
                          fill="url(#paceFillGradient)"
                          dot={false}
                          activeDot={{
                            r: 5,
                            fill: "#24ad68",
                            stroke: "#fff",
                            strokeWidth: 2,
                          }}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                  <p>
                    <Sparkles aria-hidden="true" />
                    {isPaceMonthly ? "Select Weekly to see recorded activity" : "Based on your completed activities"}
                  </p>
                </article>
              </div>
            ) : null}
          </aside>
          {showLibraryRow ? (
            <section className="my-courses-library-row" aria-label="Course library">
              {!isModuleBased || moduleSubjects.length > 0 ? (
                <CourseLibrary courses={isModuleBased ? moduleSubjects : [...enrolledCourses, ...libraryRecommendations]} unitLabel={isModuleBased ? "subject" : "course"} statusFilter={statusFilter} sortBy={sortBy}
                  bookmarked={bookmarked} selectedCourseId={selectedCourseId} onSelectCourse={setSelectedCourseId}
                  lockedCourseIds={recommendedCourseIds}
                  onToggleBookmark={toggleBookmark} />
              ) : null}
              {isModuleBased && moduleSubjects.length === 0 ? <p className="module-subjects__catalogue-note" role="status">Subjects will appear here when they are added to your modules.</p> : null}
            </section>
          ) : null}
        </div>
      </div>
    </section>
  );
}
