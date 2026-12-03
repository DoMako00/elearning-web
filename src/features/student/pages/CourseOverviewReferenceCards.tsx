import { ArrowRight, FolderOpen, Paperclip } from "lucide-react";
import heroBackground from "../../../Assets/dashboard/my-courses-hero-background.webp";
import type { mapCourseResources } from "../../../components/learning-space/learningSpaceMappers";
export { CourseOverviewSkeleton } from "../../../components/ui/Skeleton";

export function CourseHeroArt({ artwork }: { artwork: string }) {
  return (
    <div className="course-overview-hero__art" aria-hidden="true">
      <img src={heroBackground} alt="" className="course-overview-hero__art-bg" />
      {artwork ? <img src={artwork} alt="" className="course-overview-hero__art-anatomy" /> : null}
    </div>
  );
}
interface CourseMaterialsCardProps {
  resources: ReturnType<typeof mapCourseResources>;
  canOpen: boolean;
  onOpenLesson: (lessonId: string, assetId?: string) => void;
  onViewAll: () => void;
}

export function CourseMaterialsCard({ resources, canOpen, onOpenLesson, onViewAll }: CourseMaterialsCardProps) {
  return (
    <article className="course-overview-card course-overview-materials course-overview-materials--primary">
      <header>
        <h2>Recent materials</h2>
        <button type="button" onClick={onViewAll}>View all materials <ArrowRight aria-hidden="true" /></button>
      </header>
      {resources.length ? (
        <div className="course-overview-materials__grid">
          {resources.slice(0, 3).map(resource => (
            <button className="course-overview-material" key={resource.id} disabled={!canOpen || !resource.available} onClick={() => onOpenLesson(resource.lessonId, resource.id)}>
              <span className="course-overview-material__icon"><Paperclip aria-hidden="true" /><small>{resource.extension}</small></span>
              <span className="course-overview-material__copy"><strong>{resource.title}</strong><small>{resource.chapterTitle}</small></span>
            </button>
          ))}
        </div>
      ) : (
        <div className="course-overview-materials__empty"><FolderOpen aria-hidden="true" /><p>No materials are attached yet.</p></div>
      )}
    </article>
  );
}
