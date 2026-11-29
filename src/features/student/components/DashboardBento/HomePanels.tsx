import type { ReactNode } from "react";
import { ArrowRight, ChevronRight, Play } from "lucide-react";
import { Link } from "react-router-dom";
import { ProgressRing } from "../../../../components/ui/ProgressRing";
import { canViewCourseDetails, type StudentCourseItem } from "../../api/studentCoursesApi";
import type { StudentProgressSnapshotDto } from "../../api/studentLearningApi";
import { useStudentAssignments } from "../../api/useStudentAssignments";
import { isAssignmentSubmissionWindowOpen, studentAssignmentStatus } from "../../api/studentAssignmentMapper";
import type { useNextSessions } from "../../hooks/useNextSessions";
import { MobileWeeklyStudyGoal } from "../../../../components/mobile/shared/MobileWeeklyStudyGoal";
import { WeeklyGoalCard } from "../WeeklyGoalCard";
import { useSetWeeklyLessonGoal, useStudentLearningPreferences } from "../../api/useStudentLearning";
import { getCourseVisualPreset } from "../../../../components/ui/CourseLibrary/courses.data";

import { toSubjectCards } from "../../pages/referenceCourseMapper";
import { greenStudentUi, studentUiAssets } from "../../ui/studentUiAssets";

const destinations = [
  { title: "My Courses", detail: "Your learning library", to: "/my-courses", tone: "accent" },
  { title: "Assignments", detail: "Review your coursework", to: "/assignments", tone: "amber" },
  { title: "Calendar", detail: "View your schedule", to: "/calendar", tone: "blue" },
  { title: "Explore", detail: "Browse available courses", to: "/explore", tone: "violet" },
] as const;

function HomeArtwork({ src }: { src: string }) {
  return <img className="home-panel-art" src={src} alt="" />;
}

export function HomeShortcuts({ onOpenAssignments }: { onOpenAssignments?: () => void }) {
  return <nav className="home-shortcuts" aria-label="Quick navigation">
    {destinations.map(({ title, detail, to, tone }) => {
      const contents = <><span className="home-shortcut__artwork"><HomeArtwork src={greenStudentUi.actions[to]} /></span><span><strong>{title}</strong><small>{detail}</small></span><ChevronRight size={16} aria-hidden="true" /></>;
      return to === "/assignments" && onOpenAssignments
        ? <button key={to} type="button" className="home-card home-shortcut" data-tone={tone} onClick={onOpenAssignments}>{contents}</button>
        : <Link key={to} className="home-card home-shortcut" data-tone={tone} to={to}>{contents}</Link>;
    })}
  </nav>;
}

export function HomeProgress({ courses, progress, loading, error, onRetry }: {
  courses?: readonly StudentCourseItem[];
  progress?: StudentProgressSnapshotDto;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
}) {
  const completion = progress && progress.totalLessons > 0 ? Math.round(progress.completionPercent) : undefined;
  return <section className="home-card home-progress" aria-labelledby="home-progress-title">
    <header className="home-panel-heading">
      <div><h2 id="home-progress-title">Your Progress</h2><p>Overall lesson completion</p></div>
      <Link className="home-text-link" to="/profile?tab=activity" aria-label="View learning progress"><ArrowRight size={18} aria-hidden="true" /></Link>
    </header>
    <div className="home-progress__body">
      <div className="home-progress__ring">
        <ProgressRing size={156} radius={70} percentage={completion ?? 0} strokeWidth={16}
          trackColor="var(--student-progress-track)" progressColor="var(--student-progress-fill)"
          ariaLabel={completion === undefined ? "Overall progress unavailable" : `Overall completion: ${completion}%`} />
        <div className="home-progress__ring-copy" aria-hidden="true">
          <strong>{completion === undefined ? "—" : `${completion}%`}</strong>
          {completion !== undefined && <small>Completed</small>}
        </div>
      </div>
      {loading && !progress ? <p role="status">Loading progress…</p>
        : error && !progress ? <div role="alert"><p>Progress could not be loaded.</p><button type="button" className="home-text-link" onClick={onRetry}>Try again</button></div>
        : <dl className="home-progress__stats">
          {courses && <div><HomeArtwork src={greenStudentUi.navigation["/my-courses"]} /><dt>Enrolled courses</dt><dd>{courses.filter(canViewCourseDetails).length}</dd></div>}
          {progress && <div><HomeArtwork src={greenStudentUi.navigation["/assignments"]} /><dt>Lessons completed</dt><dd>{progress.totalCompletedLessons}</dd></div>}
          {progress && <div><HomeArtwork src={greenStudentUi.navigation["/calendar"]} /><dt>Lessons this week</dt><dd>{progress.weeklyCompletedLessons}</dd></div>}
        </dl>}
    </div>
  </section>;
}

export function HomeCourseFollowUp({ courses, sessions, currentCourseId, progress, actions }: {
  courses: readonly StudentCourseItem[];
  sessions: ReturnType<typeof useNextSessions>;
  currentCourseId?: string;
  actions?: ReactNode;
  progress?: StudentProgressSnapshotDto;
}) {
  const enrolled = courses.filter(canViewCourseDetails);
  const current = enrolled.find((course) => course.courseId === currentCourseId);
  const ordered = current ? [current, ...enrolled.filter((course) => course !== current)] : enrolled;
  const displayed = ordered.flatMap<{
    key: string;
    title: string;
    subtitle: string;
    image: string;
    art: string;
    approvedArt?: string;
    completion?: number;
    href: string;
    action: string;
    canContinue: boolean;
  }>((course) => {
    const session = sessions.find((item) => item.course.courseId === course.courseId);
    const coursePath = `/my-courses/${course.courseId}`;
    if (course.cataloguePresentation === "module_based") {
      const detail = session?.query.data;
      const subjectSections = detail?.subjectSections ?? course.subjectSections ?? detail?.chapters.map((chapter) => ({
        id: chapter.chapterId, title: chapter.title, sortOrder: chapter.sortOrder,
      }));
      return toSubjectCards({ ...course, subjectSections }).map((subject) => ({
        key: `${course.courseId}:${subject.id}`,
        title: subject.title,
        subtitle: subject.subtitle,
        image: subject.image,
        art: subject.art,
        completion: subject.progress ?? undefined,
        href: `${coursePath}?subject=${encodeURIComponent(subject.id)}`,
        action: "View subject",
        canContinue: false,
      }));
    }

    const record = progress?.courses.find((item) => item.courseId === course.courseId);
    const completion = record && record.totalLessons > 0 ? Math.round(record.completionPercent) : undefined;
    const lesson = session?.next?.lesson;
    const canContinue = Boolean(course !== current && course.access.canOpen && lesson?.playbackAvailable);
    const preset = getCourseVisualPreset(course);
    const approvedArt = preset.key === "cardiology" || preset.key === "histology" ? preset.key : undefined;
    return [{
      key: course.courseId,
      title: course.title,
      subtitle: `${course.academicLevel.title} · ${course.academicSemester.title}`,
      image: approvedArt ? studentUiAssets.modules[approvedArt] : preset.image,
      art: approvedArt ?? preset.key,
      approvedArt,
      completion,
      href: canContinue && lesson ? `${coursePath}/lessons/${lesson.lessonId}` : coursePath,
      action: canContinue ? lesson?.progressStatus === "in_progress" ? "Continue" : "Start session" : "View course",
      canContinue,
    }];
  }).slice(0, 3);
  const modules = sessions.filter(({ course }) => course.cataloguePresentation === "module_based");
  const loadingSubjects = modules.some(({ course, query }) => !course.subjectSections && query.isPending);
  const failedSubjects = modules.some(({ course, query }) => !course.subjectSections && query.isError);
  return <section className="home-follow-up" aria-labelledby="home-follow-up-title">
    <header className="home-panel-heading home-follow-up__heading">
      <h2 id="home-follow-up-title">Continue Learning</h2>
      <div className="home-follow-up__actions">
        <Link className="home-text-link" to="/my-courses">View all courses <ArrowRight size={16} aria-hidden="true" /></Link>
        {actions}
      </div>
    </header>
    {displayed.length === 0 ? (
      <p className="home-card home-card-message" role={failedSubjects ? "alert" : "status"}>
        {loadingSubjects ? "Loading subjects…" : failedSubjects ? "Subjects could not be loaded."
          : modules.length > 0 ? "No subjects have been added to your modules yet." : "No enrolled courses yet."}
      </p>
    ) : <div className="home-follow-up__cards">
      {displayed.map(({ key, title, subtitle, image, art, approvedArt, completion, href, action, canContinue }) => (
        <article className="home-card home-course" key={key}>
          <div className="home-course__image" data-art={art} data-approved-art={approvedArt}>
            <img src={image} alt="" loading="lazy" />
          </div>
          <div className="home-course__copy">
            <h3 title={title}>{title}</h3>
            <p>{subtitle}</p>
            {completion === undefined ? <small>Progress unavailable</small> : <div className="home-course__progress">
              <progress value={completion} max={100} aria-label={`${title} progress`} /><small>{completion}%</small>
            </div>}
            <Link className="home-course__action" to={href} aria-label={`${action}: ${title}`}>
              {canContinue ? <Play size={14} aria-hidden="true" /> : <ChevronRight size={15} aria-hidden="true" />} {action}
            </Link>
          </div>
        </article>
      ))}
    </div>}
  </section>;
}

export function HomeUpcomingAssignments({ limit = 3 }: { limit?: number }) {
  const { data, isLoading, isError } = useStudentAssignments();
  const now = Date.now();
  const upcoming = (data ?? []).flatMap((item) => {
    const dueAt = item.dueAt ? Date.parse(item.dueAt) : Number.NaN;
    const status = studentAssignmentStatus(item);
    return Number.isFinite(dueAt) && dueAt > now && isAssignmentSubmissionWindowOpen(item, now) && (status === "not-started" || status === "in-progress")
      ? [{ id: item.id, title: item.title, subject: item.courseTitle, dueAt }]
      : [];
  }).sort((a, b) => a.dueAt - b.dueAt).slice(0, limit);
  const dateFormat = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });

  return <section className="home-card home-upcoming" aria-labelledby="home-upcoming-title">
    <header className="home-panel-heading">
      <HomeArtwork src={greenStudentUi.navigation["/assignments"]} /><div><h2 id="home-upcoming-title">Upcoming Assignments</h2>
        {!isLoading && upcoming.length > 0 && <p>Next {upcoming.length === 1 ? "deadline" : `${upcoming.length} deadlines`}</p>}
      </div>
      <Link className="home-text-link home-upcoming__all" to="/assignments" aria-label="View assignments"><ArrowRight size={18} aria-hidden="true" /></Link>
    </header>
    {isLoading ? <p role="status">Loading assignments…</p>
      : isError && !data ? <p role="alert">Assignments could not be loaded.</p>
      : upcoming.length === 0 ? <p>No upcoming deadlines.</p>
      : <ul>{upcoming.map((item) => {
        const subject = item.subject ?? "";
        const artwork = /\b(respiratory|pulmonary)\b/i.test(subject) ? studentUiAssets.features.respiratory
          : /\b(neuro\w*|brain)\b/i.test(subject) ? studentUiAssets.features.neuroscience
            : greenStudentUi.navigation["/assignments"];
        return <li key={item.id}>
          <Link to={`/assignments/${item.id}`}><HomeArtwork src={artwork} /><span>{item.title}</span><time dateTime={new Date(item.dueAt).toISOString()}>Due {dateFormat.format(item.dueAt)}</time><ChevronRight size={15} aria-hidden="true" /></Link>
        </li>;
      })}</ul>}
  </section>;
}

export function HomeWeeklyGoal({ progress, loading, error, retry, mobile = false }: {
  progress?: StudentProgressSnapshotDto;
  loading: boolean;
  error: boolean;
  retry: () => void;
  mobile?: boolean;
}) {
  const preferences = useStudentLearningPreferences();
  const save = useSetWeeklyLessonGoal();
  const goal = preferences.data?.weeklyLessonGoal ?? null;
  const completed = progress?.weeklyCompletedLessons;
  const percent = completed !== undefined && goal !== null ? Math.round(100 * completed / goal) : null;
  const loadError = preferences.isError && !preferences.data ? "Your weekly goal couldn't be loaded."
    : error && !progress ? "Weekly learning activity couldn't be loaded." : null;

  return <div className="home-weekly">
    <WeeklyGoalCard
      compact={!mobile}
      headingArtwork={studentUiAssets.features.goal}
      summary={mobile && progress ? <div className="home-weekly__mobile-summary">
        <MobileWeeklyStudyGoal completedLessons={progress.weeklyCompletedLessons}
          targetLessons={goal} weekDays={progress.weekDays}
          currentDate={new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date())} />
      </div> : percent !== null ? <div className="home-weekly__desktop-summary">
        <div><p><strong>{completed}</strong> / {goal} lessons</p>
          <span className={percent >= 100 ? "weekly-goal-ring--pulse" : undefined}>{percent}%</span>
        </div>
        <div className="weekly-goal-progress" role="progressbar" aria-label="Weekly lesson goal progress"
          aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, percent)}>
          <span style={{ width: `${Math.min(100, percent)}%` }} />
        </div>
      </div> : undefined}
      completedLessons={completed}
      targetLessons={goal}
      loading={loading || preferences.isLoading}
      loadError={loadError}
      onRetry={() => { retry(); void preferences.refetch(); }}
      saving={save.isPending}
      error={save.error ? "Weekly goal could not be saved. Refresh and try again." : null}
      onGoalSet={(lessons) => {
        if (preferences.data) save.mutate({ weeklyLessonGoal: lessons, expectedVersion: preferences.data.version });
      }}
    />
  </div>;
}
