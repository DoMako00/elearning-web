import { useQuery } from "@tanstack/react-query";
import type { DashboardEnrollmentState } from "../../../app/config/env";
import { useAuth } from "../../../app/providers/AuthProvider";
import { canViewCourseDetails, type StudentCourseItem } from "../api/studentCoursesApi";
import { fetchScopedCourseList, studentCourseKeys, useStudentCourseList } from "../api/useStudentCourses";
import { classifyStudentApiError, type ClassifiedStudentApiError } from "../api/studentApiErrors";
import { useStudentScope } from "../scope/StudentScopeProvider";

export interface DashboardEnrollment {
  id: string;
}

export interface DashboardEnrollmentViewModel {
  status: DashboardEnrollmentState;
  enrolledCourses: DashboardEnrollment[];
  courses: StudentCourseItem[];
  error?: ClassifiedStudentApiError;
}

function isEnrolledCourse(course: StudentCourseItem): boolean {
  return canViewCourseDetails(course);
}

function toEnrollment(course: StudentCourseItem): DashboardEnrollment {
  return { id: course.courseId };
}

export function useDashboardEnrollment(): DashboardEnrollmentViewModel & { retry: () => void } {
  const auth = useAuth();
  const enrollment = useStudentCourseList("mine");
  const retry = () => {
    if (auth.status === "authenticated") void enrollment.refetch();
  };

  if (auth.status === "loading") return { status: "loading", courses: [], enrolledCourses: [], retry };
  if (auth.status !== "authenticated") return { status: "empty", courses: [], enrolledCourses: [], retry };

  if (enrollment.data === undefined) {
    if (enrollment.isError) {
      return { status: "error", courses: [], enrolledCourses: [], error: classifyStudentApiError(enrollment.error), retry };
    }
    return { status: "loading", courses: [], enrolledCourses: [], retry };
  }

  const courses = enrollment.data;
  const enrolledCourses = courses.filter(isEnrolledCourse).map(toEnrollment);
  return { status: enrolledCourses.length ? "enrolled" : "empty", courses, enrolledCourses, retry };
}

/** Explore is a separate real catalogue read: the enrolled-course list cannot supply recommendations. */
export function useStudentExploreCourses() {
  const auth = useAuth();
  const scope = useStudentScope();
  return useQuery({
    queryKey: studentCourseKeys.list("explore", scope.brand),
    queryFn: ({ signal }) => fetchScopedCourseList(scope, "explore", signal),
    enabled: auth.status === "authenticated",
  });
}
