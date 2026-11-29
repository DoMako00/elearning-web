import { useState } from "react";
import { Sparkles, X } from "lucide-react";
import robotAsset from "../../../../Assets/dashboard/doctor-robot.webp";
import { AILearningGuide } from "../../../../components/ui/AILearningGuide";
import ContinueLearning from "../../../../components/ui/Continue_Learning/continue_learning";
import { HomeCourseFollowUp, HomeProgress, HomeShortcuts, HomeUpcomingAssignments, HomeWeeklyGoal } from "./HomePanels";
import { studentUiAssets } from "../../ui/studentUiAssets";
import { useNextSessions } from "../../hooks/useNextSessions";
import { YourStreak } from "../YourStreak";
import { useStudentProfile, useStudentProgress } from "../../api/useStudentLearning";

import type { StudentCourseItem } from "../../api/studentCoursesApi";
import "./DashboardBento.css";

export interface DashboardBentoProps {
  courses?: readonly StudentCourseItem[];
}

export function DashboardBento({ courses = [] }: DashboardBentoProps) {
  const [isAIOpen, setIsAIOpen] = useState(false);
  const progress = useStudentProgress();
  const profile = useStudentProfile();

  const [activeCourseId,setActiveCourseId] = useState("");
  const nextSessions = useNextSessions(courses);
  const active = nextSessions.find(item => item.course.courseId === activeCourseId) ?? nextSessions[0];
  const activeLesson = active?.next?.lesson;
  const activeSession = activeLesson && active ? {courseId:active.course.courseId,lessonId:activeLesson.lessonId,title:activeLesson.title,number:active.next!.number,canStart:active.course.access.canOpen && activeLesson.playbackAvailable} : null;
  const progressDays = progress.data?.weekDays;

  return (
    <section className="dashboard-bento home-bento" aria-label="Learning dashboard">
      <div className="home-bento__primary">
        <div className="home-bento__welcome">
          <ContinueLearning courses={courses} progress={progress.data} progressLoading={progress.isLoading}
            progressError={progress.isError} onActiveCourseChange={setActiveCourseId} activeSession={activeSession}
            welcome={{ name: profile.data?.fullName }} />
        </div>
        <HomeProgress courses={courses} progress={progress.data} loading={progress.isLoading} error={progress.isError} onRetry={() => void progress.refetch()} />
      </div>

      <HomeShortcuts />
      <HomeCourseFollowUp courses={courses} sessions={nextSessions} currentCourseId={active?.course.courseId} progress={progress.data}
        actions={
          <button
            type="button"
            className="ai-guide-floating-btn"
            onClick={() => setIsAIOpen((prev) => !prev)}
            aria-label="Open AI Learning Guide"
            aria-expanded={isAIOpen}
          >
            <span className="ai-guide-floating-sparkle" aria-hidden="true">
              <Sparkles />
            </span>
            <img
              src={robotAsset}
              alt=""
              aria-hidden="true"
              className="ai-guide-floating-robot"
            />
            <span className="ai-guide-floating-badge">AI Guide</span>
          </button>
        } />

      <div className="home-bento__metrics">
        <HomeWeeklyGoal progress={progress.data} loading={progress.isLoading} error={progress.isError} retry={() => void progress.refetch()} />
        <div className="home-streak"><YourStreak title="Study Streak" activityDays={progressDays} trophySrc={studentUiAssets.features.trophy} flameSrc={studentUiAssets.features.flame} /></div>
        <HomeUpcomingAssignments limit={2} />
      </div>

      {isAIOpen && (
        <div className="ai-guide-modal-overlay" onClick={() => setIsAIOpen(false)}>
          <div className="ai-guide-modal-content" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="ai-guide-modal-close"
              onClick={() => setIsAIOpen(false)}
              aria-label="Close AI Learning Guide"
            >
              <X aria-hidden="true" />
            </button>
            <div className="ai-guide-modal-inner">
              <AILearningGuide />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
