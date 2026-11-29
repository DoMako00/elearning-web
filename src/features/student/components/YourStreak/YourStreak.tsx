import { useId, useState, useContext } from "react";
import { Check, Info } from "lucide-react";
import { useNavigate } from "react-router-dom";
import fireAsset from "../../../../Assets/fire.webp";
import trophyAsset from "../../../../Assets/trophy.webp";
import { GamificationContext } from "../../../../app/providers/GamificationProvider";
import type { YourStreakProps } from "./your-streak.types";
import "./YourStreak.css";

export function YourStreak({
  title = "Your Streak",
  streakDays,
  completedMilestones,
  totalMilestones,
  activityDays,
  message = "Consistency is the key to mastery!",
  trophySrc = trophyAsset,
  flameSrc = fireAsset,
  onViewBadges,
}: YourStreakProps) {
  const titleId = useId();
  const weekDay = new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "UTC" });
  const navigate = useNavigate();
  const [showTooltip, setShowTooltip] = useState(false);
  const gamification = useContext(GamificationContext);

  const effectiveStreakDays = streakDays ?? gamification?.currentStreak;
  const safeStreakDays = effectiveStreakDays == null ? null : Math.max(0, Math.floor(effectiveStreakDays));
  const safeTotalMilestones = totalMilestones === undefined ? 0 : Math.max(0, Math.floor(totalMilestones));
  const safeCompletedMilestones = completedMilestones === undefined ? 0 : Math.min(safeTotalMilestones, Math.max(0, Math.floor(completedMilestones)));
  const milestonesLabel = totalMilestones === undefined ? "Streak milestone data unavailable" : `${safeCompletedMilestones} of ${safeTotalMilestones} streak milestones completed`;

  const handleBadgesClick = () => {
    if (onViewBadges) {
      onViewBadges();
    } else {
      navigate('/profile?tab=achievements');
    }
  };

  return (
    <article className="your-streak-card relative" aria-labelledby={titleId}>
      <div className="your-streak-left">
        <header
          className="your-streak-header relative cursor-pointer inline-flex items-center gap-2"
          onMouseEnter={() => setShowTooltip(true)}
          onMouseLeave={() => setShowTooltip(false)}
        >
          <span className="your-streak-fire-frame" aria-hidden="true">
            <img className="your-streak-fire transition-transform hover:scale-110" src={flameSrc} alt="" />
          </span>
          <h2 id={titleId}>{title}</h2>

          {/* Interactive Streak Rules Tooltip */}
          {showTooltip && (
            <div className="absolute left-0 -top-16 z-30 w-64 rounded-xl bg-slate-900 p-2.5 text-xs text-white shadow-xl pointer-events-none animate-in fade-in zoom-in-95 duration-100">
              <div className="flex items-center gap-1.5 font-bold text-amber-400 mb-0.5">
                <Info className="size-3.5" />
                <span>Streak Rules</span>
              </div>
              <p className="text-[11px] text-slate-200 leading-tight">
                {safeStreakDays === null ? "Streak activity is unavailable." : "Streaks use completed lessons recorded by the learning service."}
              </p>
              <div className="absolute -bottom-1.5 left-6 border-4 border-transparent border-t-slate-900" />
            </div>
          )}
        </header>

        <div className="your-streak-stats">
          <strong>{safeStreakDays ?? "—"}</strong>
          <span>{safeStreakDays === null ? "streak unavailable" : "days in a row"}</span>
        </div>

        <div
          className="your-streak-indicators cursor-pointer"
          role="img"
          aria-label={milestonesLabel}
          onMouseEnter={() => setShowTooltip(true)}
          onMouseLeave={() => setShowTooltip(false)}
        >
          {Array.from({ length: safeTotalMilestones }, (_, index) => {
            const isCompleted = index < safeCompletedMilestones;

            return (
              <span
                key={index}
                className={
                  isCompleted
                    ? "your-streak-indicator your-streak-indicator--complete hover:scale-125 transition-transform"
                    : "your-streak-indicator your-streak-indicator--incomplete"
                }
                aria-hidden="true"
              >
                {isCompleted ? <Check strokeWidth={2.4} /> : null}
              </span>
            );
          })}
        </div>

        {activityDays?.length ? (
          <ul className="home-streak__week" aria-label="Recorded learning activity this week">
            {activityDays.map(({ date, completedLessons }) => {
              const label = weekDay.format(new Date(`${date}T00:00:00Z`));
              return <li key={date} aria-label={`${label}: ${completedLessons} completed lessons`}>
                <span className="home-streak__day" data-active={completedLessons > 0} aria-hidden="true">{completedLessons > 0 && <Check />}</span>
                <span aria-hidden="true">{label.slice(0, 1)}</span>
              </li>;
            })}
          </ul>
        ) : <p className="your-streak-message">{message}</p>}
      </div>

      <div className="your-streak-right">
        <img
          className="your-streak-trophy"
          src={trophySrc}
          alt=""
          aria-hidden="true"
          draggable="false"
        />

        <button
          type="button"
          className="your-streak-badges-button cursor-pointer"
          onClick={handleBadgesClick}
        >
          View Badges
        </button>
      </div>
    </article>
  );
}
