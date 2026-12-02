import { getCourseVisualPreset, type StudentCourse } from "../../../components/ui/CourseLibrary/courses.data";
import type { StudentCourseItem } from "../api/studentCoursesApi";
import type { StudentProgressSnapshotDto } from "../api/studentLearningApi";

export function toReferenceCourse(course: StudentCourseItem, progress?: StudentProgressSnapshotDto): StudentCourse {
  const record = progress?.courses.find((item) => item.courseId === course.courseId);
  const activity = progress?.recentActivity.find((item) => item.courseId === course.courseId);
  const visual = getCourseVisualPreset(course);
  const completed = course.access.enrollmentStatus === "completed" || (record?.completionPercent ?? 0) >= 100;
  const recentLessonTitle = activity?.lessonTitle?.trim();
  return {
    id: course.courseId, slug: course.courseId, title: course.title,
    subtitle: `${course.academicInstitution.name} · ${course.academicLevel.title} · ${course.academicSemester.title}`,
    category: course.unitLabel, categoryId: course.unitLabel.toLowerCase(), level: course.academicLevel.title,
    progress: progress ? record?.completionPercent ?? 0 : null,
    completedLessons: record?.completedLessons ?? 0, totalLessons: record?.totalLessons ?? course.lessonCount,
    lessonLabel: recentLessonTitle ? "Recent lesson" : "Course content",
    lessonText: recentLessonTitle ?? (course.lessonCount === 0 ? "No lessons available yet" : course.lessonCount === 1 ? "1 lesson available" : `${course.lessonCount} lessons available`),
    opened: activity ? `Last studied ${new Intl.DateTimeFormat(undefined, {dateStyle: "medium"}).format(new Date(activity.occurredAt))}` : "No lesson activity yet",
    art: visual.art, image: visual.image, heroOverlay: visual.heroOverlay, Icon: visual.Icon,
    status: completed ? "completed" : "in-progress", instructor: null,
    summary: course.code, access: course.access,
  };
}

/** Subject cards represent sections of an assigned module, never separate enrollments. */
export function toSubjectCards(course: StudentCourseItem): StudentCourse[] {
  if (course.cataloguePresentation !== "module_based") return [];
  return (course.subjectSections ?? []).map(subject => {
    const parent = toReferenceCourse({ ...course, title: subject.title });
    return { ...parent, id: subject.id, slug: course.courseId, subjectId: subject.id, title: subject.title,
      subtitle: `${course.title} · ${course.academicSemester.title}`, category: "Subject", categoryId: "subject",
      progress: null, completedLessons: 0, totalLessons: 0, lessonText: "", opened: "Open subject details", status: "in-progress" };
  });
}
