import { lazy, Suspense } from "react";
import { Navigate, useLocation, type RouteObject } from "react-router-dom";
import { RouteErrorBoundary } from "../../components/layout/RouteErrorBoundary";
import { RouteLoadingFallback } from "../../components/layout/RouteLoadingFallback";
import { RequireStudentAuth } from "./RequireStudentAuth";
import { legacyCommunityRedirectTarget } from "./legacyCommunityRedirect";

const StudentShell = lazy(() => import("./StudentShell"));

// Lazy-loaded student pages — all sourced from the canonical feature location
const HomePage = lazy(() => import("../../features/student/pages/HomePage").then((m) => ({ default: m.HomePage })));
const ProfilePage = lazy(() => import("../../features/student/pages/ProfilePage").then((m) => ({ default: m.ProfilePage })));
const InstructorProfilePage = lazy(() => import("../../features/student/pages/InstructorProfilePage").then((m) => ({ default: m.InstructorProfilePage })));
const MyCoursesPage = lazy(() => import("../../features/student/pages/MyCoursesPage").then((m) => ({ default: m.MyCoursesPage })));
const CourseOverviewPage = lazy(() => import("../../features/student/pages/CourseOverviewPage").then((m) => ({ default: m.CourseOverviewPage })));
const LessonPlayerPage = lazy(() => import("../../features/student/pages/LessonPlayerPage").then((m) => ({ default: m.LessonPlayerPage })));
const CalendarPage = lazy(() => import("../../features/student/pages/CalendarPage").then((m) => ({ default: m.CalendarPage })));
const AssignmentsPage = lazy(() => import("../../features/student/pages/AssignmentsPage").then((m) => ({ default: m.AssignmentsPage })));
const AssessmentsPage = lazy(() => import("../../features/student/pages/AssessmentsPage").then((m) => ({ default: m.AssessmentsPage })));
const AssessmentDetailPage = lazy(() => import("../../features/student/pages/AssessmentDetailPage").then((m) => ({ default: m.AssessmentDetailPage })));
const AssignmentDetailPage = lazy(() => import("../../components/ui/Assignments/AssignmentDetailPage").then((m) => ({ default: m.AssignmentDetailPage })));
const MessagesPage = lazy(() => import("../../features/student/pages/MessagesPage").then((m) => ({ default: m.MessagesPage })));
const HelpCenterPage = lazy(() => import("../../features/student/pages/HelpCenterPage").then((m) => ({ default: m.HelpCenterPage })));
const NotificationsPage = lazy(() => import("../../features/student/pages/NotificationsPage").then((m) => ({ default: m.NotificationsPage })));
const SettingsPage = lazy(() => import("../../features/student/pages/SettingsPage").then((m) => ({ default: m.SettingsPage })));

function withSuspense(Component: React.ComponentType) {
  return (
    <RouteErrorBoundary>
      <Suspense fallback={<RouteLoadingFallback />}>
        <Component />
      </Suspense>
    </RouteErrorBoundary>
  );
}

function LegacyCommunityRedirect() {
  const location = useLocation();
  return <Navigate to={legacyCommunityRedirectTarget(location)} replace />;
}

// Dev-only test pages — tree-shaken from production builds
let devRoutes: RouteObject[] = [];
if (import.meta.env.DEV) {
  const { TestInactivityPromptPage } = await import("../../features/student/pages/test-inactivity/TestInactivityPromptPage");
  const { TestStreakPage } = await import("../../features/student/pages/test-streak/TestStreakPage");
  const { TestXPRewardsPage } = await import("../../features/student/pages/test-xp/TestXPRewardsPage");
  const { TestSkeletonPage } = await import("../../features/student/pages/test-skeleton/TestSkeletonPage");
  devRoutes = [
    { path: "test-inactivity", element: <TestInactivityPromptPage /> },
    { path: "test-streak", element: <TestStreakPage /> },
    { path: "test-xp", element: <TestXPRewardsPage /> },
    { path: "test-skeleton", element: <TestSkeletonPage /> },
  ];
}

export const studentRoutes: RouteObject[] = [
  {
    path: "/",
    element: <RequireStudentAuth><Suspense fallback={<RouteLoadingFallback withShell />}><StudentShell /></Suspense></RequireStudentAuth>,
    children: [
      { index: true, element: withSuspense(HomePage) },
      { path: "profile", element: withSuspense(ProfilePage) },
      { path: "instructor-profile", element: withSuspense(InstructorProfilePage) },
      { path: "instructors", element: withSuspense(InstructorProfilePage) },
      { path: "instructors/:instructorId", element: withSuspense(InstructorProfilePage) },
      { path: "my-courses", element: withSuspense(MyCoursesPage) },
      // Shared for regular course details and ?subject=... details. Module-only
      // overview navigation is retired and redirects back to My Courses.
      { path: "my-courses/:slug", element: withSuspense(CourseOverviewPage) },
      { path: "my-courses/:slug/lessons/:lessonId", element: withSuspense(LessonPlayerPage) },
      // Retire the old demo-specific URL aliases. Real course routes use IDs
      // returned by the authenticated course API.
      { path: "my-courses/human-anatomy-i", element: <Navigate to="/my-courses" replace /> },
      { path: "my-courses/human-anatomy-i/lessons/:lessonId", element: <Navigate to="/my-courses" replace /> },
      { path: "calendar", element: withSuspense(CalendarPage) },
      { path: "assignments", element: withSuspense(AssignmentsPage) },
      { path: "assignments/:assignmentId", element: withSuspense(AssignmentDetailPage) },
      { path: "assessments", element: withSuspense(AssessmentsPage) },
      { path: "assessments/:assessmentId", element: withSuspense(AssessmentDetailPage) },
      { path: "messages", element: withSuspense(MessagesPage) },
      { path: "community", element: <LegacyCommunityRedirect /> },
      { path: "community/*", element: <LegacyCommunityRedirect /> },
      { path: "help", element: withSuspense(HelpCenterPage) },
      { path: "settings", element: withSuspense(SettingsPage) },
      { path: "notifications", element: withSuspense(NotificationsPage) },
      ...devRoutes,
    ],
  },
];
