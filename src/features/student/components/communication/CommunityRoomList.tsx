import { useMemo, useState } from "react";
import { BookOpen, Plus, Search, UsersRound } from "lucide-react";
import { StudentPanelSkeleton } from "../StudentFeedback";
import type { StudentCommunityRoomDto } from "../../api/studentCommunityApi";

interface CommunityRoomListProps {
  rooms: StudentCommunityRoomDto[];
  activeRoomId: string | null;
  isLoading: boolean;
  hasError: boolean;
  onRetry: () => void;
  onSelect: (room: StudentCommunityRoomDto) => void;
  onStartDiscussion: () => void;
}

function roomContext(room: StudentCommunityRoomDto) {
  if (room.kind === "community") return "Institution community";
  return [room.code, room.semesterTitle].filter(Boolean).join(" · ") || "Course room";
}

export function CommunityRoomList({
  rooms,
  activeRoomId,
  isLoading,
  hasError,
  onRetry,
  onSelect,
  onStartDiscussion,
}: CommunityRoomListProps) {
  const [query, setQuery] = useState("");
  const visibleRooms = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return rooms;
    return rooms.filter((room) =>
      [room.title, room.code, room.semesterTitle].some((value) => value?.toLowerCase().includes(normalizedQuery)),
    );
  }, [query, rooms]);

  return (
    <section className="flex h-full min-h-0 flex-col bg-white" aria-label="Community rooms">
      <div className="shrink-0 border-b border-[#edf1ef] px-3.5 pb-3 pt-3">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900">Communities</h2>
            <p className="mt-0.5 text-[11px] text-slate-500">Institution and course rooms</p>
          </div>
          <button
            type="button"
            onClick={onStartDiscussion}
            disabled={rooms.length === 0 || isLoading || hasError}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[#20a862] px-2.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#16894e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20a862]/40 disabled:cursor-not-allowed disabled:opacity-45"
            aria-label="Start a discussion"
            title="Start a discussion"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Discuss</span>
          </button>
        </div>
        <label className="relative block">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <span className="sr-only">Search communities and rooms</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search communities..."
            className="h-9 w-full rounded-lg border border-[#e5ebe7] bg-[#fbfdfc] pl-9 pr-3 text-xs text-slate-800 outline-none placeholder:text-slate-400 focus:border-[#20a862] focus:bg-white focus:ring-2 focus:ring-[#20a862]/10"
          />
        </label>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
        {isLoading ? <StudentPanelSkeleton label="Loading community rooms" rows={4} /> : null}
        {hasError ? (
          <div className="m-2 rounded-lg border border-rose-100 bg-rose-50 p-3 text-xs text-rose-700" role="alert">
            <p>Community rooms could not be loaded.</p>
            <button type="button" onClick={onRetry} className="mt-2 font-semibold underline underline-offset-2">Try again</button>
          </div>
        ) : null}
        {!isLoading && !hasError && rooms.length === 0 ? (
          <p className="px-3 py-8 text-center text-xs leading-5 text-slate-500">No community rooms are available for your current course access.</p>
        ) : null}
        {!isLoading && !hasError && rooms.length > 0 && visibleRooms.length === 0 ? (
          <p className="px-3 py-8 text-center text-xs text-slate-500">No rooms match “{query}”.</p>
        ) : null}
        {visibleRooms.map((room) => {
          const isActive = room.id === activeRoomId;
          const Icon = room.kind === "course" ? BookOpen : UsersRound;
          return (
            <button
              key={room.id}
              type="button"
              onClick={() => onSelect(room)}
              aria-pressed={isActive}
              className={`mb-1 flex w-full min-w-0 items-center gap-3 rounded-lg border-l-[3px] px-2.5 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#20a862]/40 ${
                isActive
                  ? "border-l-[#20a862] bg-[#f0f9f4]"
                  : "border-l-transparent hover:bg-slate-50"
              }`}
            >
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${isActive ? "bg-white text-[#16894e]" : "bg-[#f3f7f5] text-slate-500"}`}>
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold text-slate-900">{room.title}</span>
                <span className="mt-0.5 block truncate text-[11px] text-slate-500">{roomContext(room)}</span>
              </span>
              {room.discussionCount > 0 ? (
                <span className="shrink-0 text-[10px] text-slate-400" aria-label={`${room.discussionCount} discussions`}>
                  {room.discussionCount}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </section>
  );
}
