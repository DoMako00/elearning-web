export interface YourStreakProps {
  title?: string;
  streakDays?: number;
  completedMilestones?: number;
  totalMilestones?: number;
  activityDays?: ReadonlyArray<{ date: string; completedLessons: number }>;
  message?: string;
  trophySrc?: string;
  flameSrc?: string;
  onViewBadges?: () => void;
}
