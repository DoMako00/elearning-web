import { HomeCourseFollowUp, HomeProgress, HomeShortcuts, HomeUpcomingAssignments, HomeWeeklyGoal } from "../../../features/student/components/DashboardBento/HomePanels";
import { YourStreak } from "../../../features/student/components/YourStreak";
import { SearchBar } from "../../ui/SearchBar";
import { useNextSessions } from "../../../features/student/hooks/useNextSessions";
import { SessionContentCard } from "../../../features/student/components/DashboardBento/SessionContentCard";
import { getCourseVisualPreset } from "../../ui/CourseLibrary/courses.data";
import { RecommendedSessions } from "../../ui/RecommendedCourses/RecommendedSessions";
import { studentUiAssets } from "../../../features/student/ui/studentUiAssets";
import ContinueLearning from "../../ui/Continue_Learning/continue_learning";
import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { TopAppBar } from "../TopAppBar";
import { useScreenStack } from "../ScreenStack";
import {
  SectionHeader,
  QuickActionTile,
  CourseCard,
  DocumentListRow,
  type DocumentItem,
} from "../shared";
import {
  FileText,
  FileQuestion,
  HelpCircle,
} from "lucide-react";

// Reusable screen stubs
import { AssignmentsScreen } from "./AssignmentsScreen";
import { HelpCenterScreen } from "./HelpCenterScreen";
import { useStudentCourseList } from "../../../features/student/api/useStudentCourses";
import { useStudentProfile, useStudentProgress } from "../../../features/student/api/useStudentLearning";
import { mapStudentCourseToCard } from "../shared/mapStudentCourse";

export const HomeScreen: React.FC = () => {
  const { push } = useScreenStack();
  const navigate = useNavigate();
  const profileQuery = useStudentProfile();
  const progressQuery = useStudentProgress();
  const coursesQuery = useStudentCourseList("mine");
  const progress = progressQuery.data;
  const courses = useMemo(() => (coursesQuery.data ?? []).map((course) => ({ ...mapStudentCourseToCard(course, progress?.courses.find((item) => item.courseId === course.courseId)), imageSrc: getCourseVisualPreset(course).image })), [coursesQuery.data, progress]);
  const recentActivity = progress?.recentActivity ?? [];
  const currentActivity = recentActivity[0];
  const nextSessions = useNextSessions(coursesQuery.data ?? []);
  const preferredCourseId = nextSessions.find((item) => item.course.courseId === currentActivity?.courseId)?.course.courseId
    ?? nextSessions[0]?.course.courseId;
  const [activeCourseId, setActiveCourseId] = useState("");
  const active = nextSessions.find((item) => item.course.courseId === (activeCourseId || preferredCourseId)) ?? nextSessions[0];
  const activeLesson = active?.next?.lesson;
  const activeProgress = progress?.courses.find((course) => course.courseId === active?.course.courseId);
  const lessonProgress = activeProgress && activeProgress.totalLessons > 0
    ? `${activeProgress.completedLessons} of ${activeProgress.totalLessons} lessons completed` : undefined;

  const activityCourse = currentActivity ? coursesQuery.data?.find((course) => course.courseId === currentActivity.courseId) : undefined;
  const activeSession = active && activeLesson && active.next ? {
    courseId: active.course.courseId,
    lessonId: activeLesson.lessonId,
    number: active.next.number,
    title: activeLesson.title,
    canStart: active.course.access.canOpen && activeLesson.playbackAvailable,
  } : null;
  const handleOpenNotes = () => {
    if (currentActivity && activityCourse?.access.canOpen) {
      navigate(`/my-courses/${currentActivity.courseId}/lessons/${currentActivity.lessonId}`);
      return;
    }
    navigate("/my-courses");
  };
  const recentRows: DocumentItem[] = recentActivity.slice(0, 3).map((activity) => ({
    id: activity.lessonId,
    filename: activity.lessonTitle,
    extension: "lesson",
    courseTitle: activity.courseTitle,
    fileSize: activity.status === "completed" ? "Completed lesson" : "In progress",
    timestamp: new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(new Date(activity.occurredAt)),
  }));

  // Navigation handlers
  const handleOpenAssignments = () => {
    push({
      id: "assignments",
      title: "Assignments",
      tabRoot: "home", // Keeps Home tab visually active in BottomNav
      variant: "main",
      component: <AssignmentsScreen />,
    });
  };

  const handleOpenHelp = () => {
    push({
      id: "help-center",
      title: "Help Center",
      tabRoot: "home",
      variant: "main",
      component: <HelpCenterScreen />,
    });
  };

  return (
    <div className="mobile-home flex-1 flex flex-col min-h-0 w-full">
      <TopAppBar variant="main" title="Home" />
      <div className="mobile-home__scroll flex-1 overflow-y-auto">
        <div className="mobile-home__content">
          <ContinueLearning
            courses={coursesQuery.data}
            progress={progress}
            activeSession={activeSession}
            preferredCourseId={preferredCourseId}
            onActiveCourseChange={setActiveCourseId}
            welcome={{
              name: profileQuery.data?.fullName,
              coursesLoading: coursesQuery.isPending,
              coursesError: coursesQuery.isError,
              onCoursesRetry: () => void coursesQuery.refetch(),
            }}
          />

          <HomeProgress courses={coursesQuery.data} progress={progress} loading={progressQuery.isLoading} error={progressQuery.isError} onRetry={() => void progressQuery.refetch()} />
          <HomeShortcuts onOpenAssignments={handleOpenAssignments} />
          <div className="home-search"><SearchBar /></div>

          {nextSessions.some(({ course }) => course.cataloguePresentation === "module_based") ? (
            <HomeCourseFollowUp courses={coursesQuery.data ?? []} sessions={nextSessions} currentCourseId={active?.course.courseId} progress={progress} />
          ) : <section aria-label="My Courses">
            <SectionHeader
              title="My Courses"
              actionLabel="View all"
              onAction={() => navigate("/my-courses")}
            />
            <div className="mobile-home__courses">
              {coursesQuery.isLoading ? <p role="status" className="text-xs text-slate-500">Loading your courses…</p> : coursesQuery.isError ? <p role="alert" className="text-xs text-rose-700">Courses could not be loaded.</p> : courses.slice(0, 2).map((course) => (
                <CourseCard
                  key={course.id}
                  course={course}
                  layout="full"
                  progressAvailable={Boolean(progress?.courses.some((item) => item.courseId === course.id && item.totalLessons > 0))}
                  onClick={() => navigate(`/my-courses/${course.id}`)}
                />
              ))}
              {!coursesQuery.isLoading && !coursesQuery.isError && courses.length === 0 && <p className="text-xs text-slate-500">No enrolled courses yet.</p>}
            </div>
          </section>}

          <HomeWeeklyGoal mobile progress={progress} loading={progressQuery.isLoading} error={progressQuery.isError} retry={() => void progressQuery.refetch()} />
          <div className="home-streak"><YourStreak title="Study Streak" activityDays={progress?.weekDays} trophySrc={studentUiAssets.features.trophy} flameSrc={studentUiAssets.features.flame} /></div>
          <HomeUpcomingAssignments />
          <SessionContentCard lessonProgress={lessonProgress} course={active?.course} lesson={activeLesson} number={active?.next?.number} loading={coursesQuery.isPending || Boolean(active?.query.isPending)} error={coursesQuery.isError || Boolean(active?.query.isError)} />
          <RecommendedSessions courses={coursesQuery.data ?? []} loading={coursesQuery.isPending} error={coursesQuery.isError} />

          {/* 3. Quick Actions Section */}
          <section aria-label="Quick Actions">
            <SectionHeader
              title="Learning tools"
            />
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <QuickActionTile
                icon={<FileText className="w-5 h-5" strokeWidth={2} />}
                title="Recent Lesson"
                subtitle="Open your latest activity"
                onPress={handleOpenNotes}
              />
              <QuickActionTile
                icon={<FileQuestion className="w-5 h-5" strokeWidth={2} />}
                title="Assessments"
                subtitle="Quizzes & exams"
                onPress={() => navigate("/assessments")}
              />
              <QuickActionTile
                icon={<HelpCircle className="w-5 h-5" strokeWidth={2} />}
                title="Help Center"
                subtitle="Get support"
                onPress={handleOpenHelp}
              />
            </div>
          </section>

          {/* Recent learning remains available below the dashboard. */}
          <section aria-label="Recent Documents">
            <SectionHeader
              title="Recent Learning"
              actionLabel="View courses"
              onAction={() => navigate("/my-courses")}
            />
            <div className="space-y-2.5">
              {recentRows.map((doc) => (
                <DocumentListRow
                  key={doc.id}
                  document={doc}
                  onClick={() => { const activity = recentActivity.find((item) => item.lessonId === doc.id); if (activity) navigate(`/my-courses/${activity.courseId}/lessons/${activity.lessonId}`); }}
                  onMoreClick={() => {
                    const activity = recentActivity.find((item) => item.lessonId === doc.id);
                    if (activity) navigate(`/my-courses/${activity.courseId}/lessons/${activity.lessonId}`);
                  }}
                  moreActionLabel="Open lesson"
                />
              ))}
              {progressQuery.isError && !progress ? <p role="alert" className="text-xs text-rose-700">Recent learning couldn&apos;t be loaded.</p> : null}
              {progressQuery.isSuccess && recentRows.length === 0 && <p className="text-xs text-slate-500">No persisted learning activity yet.</p>}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

export default HomeScreen;
