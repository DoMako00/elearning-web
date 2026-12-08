import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, BookOpen, UsersRound } from "lucide-react";
import { useToast } from "../../../../hooks/useToast";
import { ToastNotification } from "../../../../components/ui/ToastNotification";
import { StudentPanelSkeleton } from "../StudentFeedback";
import {
  useCreateStudentCommunityComment,
  useCreateStudentCommunityPost,
  useSetStudentCommunityReaction,
  useStudentCommunityComments,
  useStudentCommunityPosts,
} from "../../api/useStudentCommunity";
import type { StudentCommunityRoomDto, StudentCommunityCategoryKey } from "../../api/studentCommunityApi";
import { mapCommunityPost } from "../../api/studentCommunityMapper";
import type { DiscussionPost, TopicCategory } from "../../../community/types/community";
import { DiscussionDetailModal } from "../../../community/components/DiscussionDetailModal";
import { DiscussionFeed } from "../../../community/components/DiscussionFeed";
import { CreateThreadModal } from "../../../community/components/CreateThreadModal";
import { SearchAndFilterToolbar } from "../../../community/components/SearchAndFilterToolbar";
import "../../../community/community.css";

interface CommunityContentProps {
  room: StudentCommunityRoomDto | null;
  roomsPending: boolean;
  roomsError: boolean;
  selectedPostId: string | null;
  onSelectedPostChange: (postId: string | null) => void;
  onBack?: () => void;
  showHeaderAction: boolean;
  createRequestToken: number;
  onCreateRequestConsumed: () => void;
}

function roomMetadata(room: StudentCommunityRoomDto) {
  return room.kind === "community"
    ? "Institution community"
    : [room.code, room.semesterTitle].filter(Boolean).join(" · ") || "Course room";
}

export function CommunityContent({
  room,
  roomsPending,
  roomsError,
  selectedPostId,
  onSelectedPostChange,
  onBack,
  showHeaderAction,
  createRequestToken,
  onCreateRequestConsumed,
}: CommunityContentProps) {
  const { toastMessage, toastTone, showToast } = useToast();
  const [selectedCategory, setSelectedCategory] = useState<TopicCategory>("all");
  const [selectedDropdownTopic, setSelectedDropdownTopic] = useState("All categories");
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const postsQuery = useStudentCommunityPosts(room?.id ?? null);
  const posts = postsQuery.data ?? [];
  const discussions = posts.map((post) => mapCommunityPost(post));
  const selectedPostIsInRoom = Boolean(selectedPostId && posts.some((post) => post.id === selectedPostId));
  const commentsQuery = useStudentCommunityComments(selectedPostIsInRoom ? selectedPostId : null);
  const createPostMutation = useCreateStudentCommunityPost();
  const createCommentMutation = useCreateStudentCommunityComment(selectedPostIsInRoom ? selectedPostId! : "");
  const reactionMutation = useSetStudentCommunityReaction();

  const activeDiscussion = useMemo(() => {
    if (!selectedPostId || !selectedPostIsInRoom) return null;
    const post = posts.find((discussion) => discussion.id === selectedPostId);
    return post ? mapCommunityPost(post, commentsQuery.data) : null;
  }, [posts, selectedPostId, selectedPostIsInRoom, commentsQuery.data]);

  const filteredDiscussions = useMemo(() => discussions.filter((item) => {
    const query = searchQuery.trim().toLowerCase();
    if (query && !item.title.toLowerCase().includes(query)
      && !item.author.name.toLowerCase().includes(query)
      && !item.category.label.toLowerCase().includes(query)
      && !(item.content ?? "").toLowerCase().includes(query)) return false;

    if (selectedDropdownTopic !== "All categories") {
      const topicKeys: Record<string, string> = {
        "General discussion": "general",
        "Course question": "react",
        "Clinical case": "design",
        "Exam preparation": "datascience",
        "Study resources": "backend",
      };
      if (topicKeys[selectedDropdownTopic] && item.category.key.toLowerCase() !== topicKeys[selectedDropdownTopic]) return false;
    }
    if (selectedCategory === "all" || selectedCategory === "discussions") return true;
    if (selectedCategory === "qa") return item.title.includes("?");
    return false;
  }), [discussions, searchQuery, selectedDropdownTopic, selectedCategory]);

  useEffect(() => {
    if (createRequestToken <= 0) return;
    setCreateError(null);
    setIsCreateModalOpen(true);
    onCreateRequestConsumed();
  }, [createRequestToken, onCreateRequestConsumed]);

  const openCreateModal = () => {
    setCreateError(null);
    setIsCreateModalOpen(true);
  };

  const handleCreatePost = async (post: { title: string; body: string; categoryKey: string }) => {
    setCreateError(null);
    if (!room) {
      const message = "No discussion room is available for your account.";
      setCreateError(message);
      throw new Error(message);
    }
    try {
      await createPostMutation.mutateAsync({
        id: crypto.randomUUID(),
        title: post.title,
        body: post.body,
        categoryKey: post.categoryKey as StudentCommunityCategoryKey,
        roomId: room.id,
      });
      showToast("Your discussion has been published in this room.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Discussion could not be published.";
      setCreateError(message);
      throw error;
    }
  };

  const handleLikePost = async (postId: string) => {
    const post = posts.find((item) => item.id === postId);
    if (!post) return;
    try {
      await reactionMutation.mutateAsync({ postId, active: !post.reacted });
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Reaction could not be saved.", "error");
    }
  };

  const handleAddReply = async (_postId: string, body: string) => {
    if (!selectedPostIsInRoom || !selectedPostId) return;
    try {
      await createCommentMutation.mutateAsync({ id: crypto.randomUUID(), body });
      showToast("Reply saved.");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Reply could not be saved.", "error");
    }
  };

  const hasDiscussionFilters = Boolean(searchQuery.trim()) || selectedCategory !== "all" || selectedDropdownTopic !== "All categories";
  const hasUnavailablePost = Boolean(selectedPostId && !postsQuery.isPending && !postsQuery.isError && room && !selectedPostIsInRoom);

  return (
    <section className="flex h-full min-h-0 min-w-0 flex-col bg-white" aria-label="Community discussions">
      <ToastNotification message={toastMessage} tone={toastTone} position="absolute" />

      <header className="flex min-h-16 shrink-0 items-center gap-3 border-b border-[#e8ecef] bg-white px-4 py-3 sm:px-5">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to communication list"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-slate-500 transition-colors hover:bg-slate-50 hover:text-[#16894e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20a862]/40"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[#eff9f2] text-[#16894e]">
          {room?.kind === "community" ? <UsersRound className="h-5 w-5" aria-hidden="true" /> : <BookOpen className="h-5 w-5" aria-hidden="true" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[#16894e]">
            {room?.kind === "community" ? "Institution community" : "Course room"}
          </p>
          <h1 className="truncate text-[15px] font-bold text-slate-900 sm:text-base">
            {roomsPending ? "Loading communities…" : room?.title ?? (roomsError ? "Communities unavailable" : "No community selected")}
          </h1>
          {room ? <p className="truncate text-[11px] text-slate-500">{roomMetadata(room)}</p> : null}
        </div>
        {showHeaderAction && room ? (
          <button type="button" onClick={openCreateModal} className="shrink-0 rounded-lg border border-[#d7e8dd] px-3 py-2 text-[11px] font-semibold text-[#16894e] transition-colors hover:bg-[#eff9f2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20a862]/40">
            Start discussion
          </button>
        ) : null}
      </header>

      {room ? (
        <div className="flex min-h-0 flex-1 flex-col px-3 pb-3 pt-3 sm:px-5 sm:pb-4 sm:pt-4">
          <div className="shrink-0 border-b border-[#edf1ef] pb-3">
            <SearchAndFilterToolbar
              searchPlaceholder="Search this room..."
              showCreateButton={false}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              selectedCategory={selectedCategory}
              onCategorySelect={setSelectedCategory}
              selectedDropdownTopic={selectedDropdownTopic}
              onDropdownTopicSelect={setSelectedDropdownTopic}
            />
          </div>
          <div className="min-h-0 flex-1 pt-3">
            {hasUnavailablePost ? (
              <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800" role="status">
                This discussion is unavailable in the selected community.
              </p>
            ) : null}
            <DiscussionFeed
              discussions={filteredDiscussions}
              onPostClick={(post: DiscussionPost) => onSelectedPostChange(post.id)}
              isLoading={postsQuery.isPending}
              errorMessage={postsQuery.isError ? "Discussions in this room could not be loaded." : null}
              onRetry={() => void postsQuery.refetch()}
              showHeading={false}
              onStartDiscussion={openCreateModal}
              emptyTitle={hasDiscussionFilters ? "No discussions match your filters" : "Start the conversation"}
              emptyDescription={hasDiscussionFilters ? "Try a different search or category." : "Ask a question or share something useful with your community."}
              showEmptyAction={!hasDiscussionFilters}
              showEmptyIllustration={false}
            />
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 items-center justify-center p-8 text-center">
          {roomsPending ? (
            <StudentPanelSkeleton label="Loading community rooms" rows={3} />
          ) : roomsError ? (
            <p className="text-sm text-slate-500">Community access could not be loaded. Try again from the Communities list.</p>
          ) : (
            <p className="max-w-sm text-sm leading-6 text-slate-500">No discussion rooms are available for your current course access.</p>
          )}
        </div>
      )}

      <CreateThreadModal
        isOpen={isCreateModalOpen}
        onClose={() => { setIsCreateModalOpen(false); setCreateError(null); }}
        onSubmit={handleCreatePost}
        isSubmitting={createPostMutation.isPending}
        errorMessage={createError}
      />
      <DiscussionDetailModal
        post={activeDiscussion}
        isOpen={Boolean(activeDiscussion)}
        onClose={() => onSelectedPostChange(null)}
        onLike={(postId) => void handleLikePost(postId)}
        onAddReply={handleAddReply}
        isLoadingReplies={commentsQuery.isPending}
        repliesError={commentsQuery.isError ? "Replies could not be loaded." : null}
        onRetryReplies={() => void commentsQuery.refetch()}
        isSubmittingReply={createCommentMutation.isPending}
      />
    </section>
  );
}
