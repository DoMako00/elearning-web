import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { UsersRound } from "lucide-react";
import { useToast } from "../../../hooks/useToast";
import { ToastNotification } from "../ToastNotification";
import { ConversationList } from "./ConversationList";
import { ChatWindow } from "./ChatWindow";
import { ChatContextSidebar } from "./ChatContextSidebar";
import { useMessages } from "../../../app/providers/MessagesProvider";
import { useStudentMessageContacts, useStudentConversationMessages, useStudentMessageMutations } from "../../../features/student/api/useStudentMessages";
import { mapStudentMessage } from "../../../features/student/api/studentMessagesMapper";
import { useStudentCommunityRooms } from "../../../features/student/api/useStudentCommunity";
import { CommunityContent } from "../../../features/student/components/communication/CommunityContent";
import { CommunityRoomList } from "../../../features/student/components/communication/CommunityRoomList";
import { CommunicationSectionSwitcher, isCommunicationSection, type CommunicationSection } from "../../../features/student/components/communication/CommunicationSectionSwitcher";
import type { StudentCommunityRoomDto } from "../../../features/student/api/studentCommunityApi";
import type { Conversation } from "../../../types/chat";
import { MEDIA_QUERIES } from "../../../styles/breakpoints";
import "./Messages.css";

function GroupUnavailableState({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`flex flex-col items-center justify-center text-center ${compact ? "px-3 py-8" : "h-full min-h-0 px-8"}`}>
      <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#f3f7f5] text-slate-500">
        <UsersRound className="h-5 w-5" aria-hidden="true" />
      </span>
      <h2 className="mt-3 text-sm font-semibold text-slate-800">Group conversations are unavailable</h2>
      <p className="mt-1.5 max-w-xs text-xs leading-5 text-slate-500">Group messaging is not available for this student account yet.</p>
    </div>
  );
}

export const MessagesLayout: React.FC = () => {
  const { conversations, currentUserId, isPending: conversationsPending, isError: conversationsError, refetchConversations } = useMessages();
  const contactsQuery = useStudentMessageContacts();
  const mutations = useStudentMessageMutations();
  const roomsQuery = useStudentCommunityRooms();
  const [searchParams, setSearchParams] = useSearchParams();

  const requestedConversationId = searchParams.get("conversationId");
  const conversationFromDeepLink = conversations.find((conversation) => conversation.id === requestedConversationId);
  const inferredSection: CommunicationSection = searchParams.has("roomId") || searchParams.has("postId")
    ? "communities"
    : conversationFromDeepLink?.type === "support"
      ? "support"
      : "direct";
  const sectionParam = searchParams.get("section");
  const activeSection: CommunicationSection = isCommunicationSection(sectionParam) ? sectionParam : inferredSection;
  const conversationId = activeSection === "direct" || activeSection === "support" ? requestedConversationId : null;
  const requestedRoomId = activeSection === "communities" ? searchParams.get("roomId") : null;
  const selectedPostId = activeSection === "communities" ? searchParams.get("postId") : null;
  const [isSmallScreen, setIsSmallScreen] = useState(() => typeof window !== "undefined" && window.matchMedia(MEDIA_QUERIES.tabletAndBelow).matches);
  const [isMobileDetailOpen, setIsMobileDetailOpen] = useState(Boolean(conversationId || requestedRoomId));
  const [searchQuery, setSearchQuery] = useState("");
  const [currentFilter, setCurrentFilter] = useState<"all" | "unread">("all");
  const [isNewMessageOpen, setIsNewMessageOpen] = useState(false);
  const [supportSubject, setSupportSubject] = useState("");
  const [supportBody, setSupportBody] = useState("");
  const [recipientProfileId, setRecipientProfileId] = useState("");
  const [isContextOpen, setIsContextOpen] = useState(false);
  const [createDiscussionRequest, setCreateDiscussionRequest] = useState(0);
  const { toastMessage, toastTone, showToast } = useToast();

  useEffect(() => {
    const mediaQuery = window.matchMedia(MEDIA_QUERIES.tabletAndBelow);
    const handler = (event: MediaQueryListEvent) => setIsSmallScreen(event.matches);
    setIsSmallScreen(mediaQuery.matches);
    mediaQuery.addEventListener("change", handler);
    return () => mediaQuery.removeEventListener("change", handler);
  }, []);

  useEffect(() => {
    setIsMobileDetailOpen(Boolean(conversationId || requestedRoomId));
  }, [activeSection, conversationId, requestedRoomId]);

  const updateCommunicationRoute = useCallback((updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(updates)) {
      if (value === null) next.delete(key);
      else next.set(key, value);
    }
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  const changeSection = (section: CommunicationSection) => {
    updateCommunicationRoute({
      section,
      conversationId: null,
      roomId: null,
      postId: null,
    });
    setSearchQuery("");
    setCurrentFilter("all");
    setIsContextOpen(false);
    setCreateDiscussionRequest(0);
  };

  const visibleConversations = useMemo(() => conversations.filter((conversation) =>
    activeSection === "support" ? conversation.type === "support" : activeSection === "direct" ? conversation.type === "direct" : false,
  ), [activeSection, conversations]);

  const unreadCounts = useMemo(() => ({
    direct: conversations.filter((conversation) => conversation.type === "direct").reduce((total, conversation) => total + conversation.unreadCount, 0),
    support: conversations.filter((conversation) => conversation.type === "support").reduce((total, conversation) => total + conversation.unreadCount, 0),
  }), [conversations]);

  const activeConversation: Conversation | null = conversationId
    ? visibleConversations.find((conversation) => conversation.id === conversationId) ?? null
    : null;
  const activeMessagesQuery = useStudentConversationMessages(activeConversation?.id ?? null);
  const messages = (activeMessagesQuery.data ?? []).map((message) => mapStudentMessage(message, activeConversation?.id ?? ""));

  const selectedRoom: StudentCommunityRoomDto | null = requestedRoomId
    ? roomsQuery.data?.find((room) => room.id === requestedRoomId) ?? null
    : roomsQuery.data?.find((room) => room.kind === "course") ?? roomsQuery.data?.[0] ?? null;

  useEffect(() => {
    if (activeConversation?.unreadCount && activeConversation.id) {
      void mutations.markRead.mutateAsync(activeConversation.id).catch(() => undefined);
    }
  }, [activeConversation?.id]);

  useEffect(() => {
    if (!isSmallScreen && (activeSection === "direct" || activeSection === "support") && !conversationId && visibleConversations.length > 0) {
      updateCommunicationRoute({ conversationId: visibleConversations[0]!.id });
    }
  }, [activeSection, conversationId, isSmallScreen, updateCommunicationRoute, visibleConversations]);

  const handleConversationSelect = (conversation: Conversation) => {
    const section = conversation.type === "support" ? "support" : "direct";
    updateCommunicationRoute({ section, conversationId: conversation.id, roomId: null, postId: null });
    setIsMobileDetailOpen(true);
    setIsContextOpen(false);
  };

  const handleRoomSelect = (room: StudentCommunityRoomDto) => {
    updateCommunicationRoute({ section: "communities", roomId: room.id, conversationId: null, postId: null });
    setIsMobileDetailOpen(true);
  };

  const handlePostSelect = (postId: string | null) => {
    updateCommunicationRoute({ postId });
  };

  const handleBackToNavigation = () => {
    updateCommunicationRoute({ conversationId: null, roomId: null, postId: null });
    setIsMobileDetailOpen(false);
    setIsContextOpen(false);
  };

  const handleStartDiscussion = useCallback(() => {
    if (!selectedRoom || roomsQuery.isPending || roomsQuery.isError) return;
    updateCommunicationRoute({ section: "communities", roomId: selectedRoom.id, conversationId: null, postId: null });
    setIsMobileDetailOpen(true);
    setCreateDiscussionRequest((current) => current + 1);
  }, [selectedRoom, roomsQuery.isPending, roomsQuery.isError, updateCommunicationRoute]);

  const handleCreateRequestConsumed = useCallback(() => setCreateDiscussionRequest(0), []);

  const handleSendMessage = (text: string) => {
    if (!activeConversation || !text.trim()) return;
    void mutations.send.mutateAsync({ conversationId: activeConversation.id, body: text.trim() })
      .catch((error: unknown) => showToast(error instanceof Error ? error.message : "Message could not be sent.", "error"));
  };

  const handleStartConversation = async () => {
    const isSupportRequest = activeSection === "support";
    try {
      const result = isSupportRequest
        ? await mutations.startSupport.mutateAsync({ subject: supportSubject, body: supportBody })
        : await mutations.startPeer.mutateAsync(recipientProfileId);
      const section = isSupportRequest ? "support" : "direct";
      updateCommunicationRoute({ section, conversationId: result.id, roomId: null, postId: null });
      setIsMobileDetailOpen(true);
      setIsNewMessageOpen(false);
      setSupportSubject("");
      setSupportBody("");
      setRecipientProfileId("");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Conversation could not be started.", "error");
    }
  };

  const showNavigation = !isSmallScreen || !isMobileDetailOpen;
  const showDetail = !isSmallScreen || isMobileDetailOpen;
  const activeConversationUnavailable = Boolean(conversationId && !activeConversation && !conversationsPending && !conversationsError);

  return (
    <div className="messages-module communication-hub relative flex h-full min-h-0 w-full overflow-hidden bg-white">
      <ToastNotification message={toastMessage} tone={toastTone} position="absolute" />

      {isNewMessageOpen ? (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-900/20 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setIsNewMessageOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="communication-create-title" className="w-full max-w-md rounded-xl border border-[#e5ebe7] bg-white p-5 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="communication-create-title" className="text-base font-bold text-slate-900">{activeSection === "support" ? "Contact Support" : "New Message"}</h2>
                <p className="mt-1 text-xs text-slate-500">{activeSection === "support" ? "Send a request to Admin Support." : "Start a direct conversation with an eligible student."}</p>
              </div>
              <button type="button" onClick={() => setIsNewMessageOpen(false)} className="rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20a862]/40" aria-label="Close">×</button>
            </div>
            {activeSection === "support" ? (
              <div className="mt-4 space-y-3">
                <label className="block text-xs font-semibold text-slate-700" htmlFor="support-subject">Subject</label>
                <input id="support-subject" value={supportSubject} onChange={(event) => setSupportSubject(event.target.value)} maxLength={240} className="-mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#20a862]" />
                <label className="block text-xs font-semibold text-slate-700" htmlFor="support-body">How can we help?</label>
                <textarea id="support-body" value={supportBody} onChange={(event) => setSupportBody(event.target.value)} maxLength={10000} rows={4} className="-mt-2 w-full resize-y rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#20a862]" />
              </div>
            ) : (
              <div className="mt-4">
                <label htmlFor="message-recipient" className="mb-1.5 block text-xs font-semibold text-slate-700">Student</label>
                {contactsQuery.isPending ? <p role="status" className="text-xs text-slate-500">Loading eligible student contacts…</p> : contactsQuery.isError ? <div role="alert" className="text-xs text-rose-600">Student contacts could not be loaded. <button type="button" onClick={() => void contactsQuery.refetch()} className="font-semibold underline">Try again</button></div> : (
                  <select id="message-recipient" value={recipientProfileId} onChange={(event) => setRecipientProfileId(event.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#20a862]">
                    <option value="">Choose a student</option>
                    {(contactsQuery.data ?? []).map((contact) => <option key={contact.studentProfileId} value={contact.studentProfileId}>{contact.fullName}</option>)}
                  </select>
                )}
                {!contactsQuery.isPending && !contactsQuery.isError && contactsQuery.data?.length === 0 ? <p className="mt-2 text-xs text-slate-500">No other active students are available in this institution yet.</p> : null}
              </div>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setIsNewMessageOpen(false)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600">Cancel</button>
              <button
                type="button"
                onClick={() => void handleStartConversation()}
                disabled={mutations.startPeer.isPending || mutations.startSupport.isPending || (activeSection === "support" ? !supportSubject.trim() || !supportBody.trim() : !recipientProfileId || contactsQuery.isPending || contactsQuery.isError)}
                className="rounded-lg bg-[#20a862] px-3 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {mutations.startPeer.isPending || mutations.startSupport.isPending ? "Starting…" : activeSection === "support" ? "Send request" : "Start conversation"}
              </button>
            </div>
          </section>
        </div>
      ) : null}

      {showNavigation ? (
        <aside className={`messages-sidebar-column flex h-full min-h-0 shrink-0 flex-col border-r border-[#e8ecef] bg-white ${isSmallScreen ? "w-full" : "w-[320px]"}`} aria-label="Communication navigation">
          <CommunicationSectionSwitcher activeSection={activeSection} unreadCounts={unreadCounts} onSectionChange={changeSection} />
          <div className="min-h-0 flex-1">
            {activeSection === "communities" ? (
              <CommunityRoomList
                rooms={roomsQuery.data ?? []}
                activeRoomId={selectedRoom?.id ?? null}
                isLoading={roomsQuery.isPending}
                hasError={roomsQuery.isError}
                onRetry={() => void roomsQuery.refetch()}
                onSelect={handleRoomSelect}
                onStartDiscussion={handleStartDiscussion}
              />
            ) : activeSection === "groups" ? (
              <GroupUnavailableState compact />
            ) : (
              <ConversationList
                conversations={visibleConversations}
                activeId={activeConversation?.id ?? null}
                title={activeSection === "support" ? "Support" : "Direct messages"}
                onSelect={handleConversationSelect}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                currentFilter={currentFilter}
                onFilterChange={setCurrentFilter}
                onNewMessageClick={() => setIsNewMessageOpen(true)}
                actionLabel={activeSection === "support" ? "Contact support" : "New message"}
                searchPlaceholder={activeSection === "support" ? "Search support..." : "Search direct messages..."}
                emptyTitle={activeSection === "support" ? "No support conversations" : "No direct conversations"}
                emptyDescription={activeSection === "support" ? "Contact Support to create your first request." : "Start a message with another eligible student."}
                onRetry={() => void refetchConversations()}
                isLoading={conversationsPending}
                hasError={conversationsError}
              />
            )}
          </div>
        </aside>
      ) : null}

      {showDetail ? (
        <main className={`messages-chat-column relative flex h-full min-h-0 min-w-0 flex-1 flex-col ${isSmallScreen ? "w-full" : ""}`}>
          {activeSection === "communities" ? (
            <CommunityContent
              room={selectedRoom}
              roomsPending={roomsQuery.isPending}
              roomsError={roomsQuery.isError}
              selectedPostId={selectedPostId}
              onSelectedPostChange={handlePostSelect}
              onBack={isSmallScreen ? handleBackToNavigation : undefined}
              showHeaderAction={isSmallScreen}
              createRequestToken={createDiscussionRequest}
              onCreateRequestConsumed={handleCreateRequestConsumed}
            />
          ) : activeSection === "groups" ? (
            <GroupUnavailableState />
          ) : activeConversation ? (
            <ChatWindow
              conversation={activeConversation}
              messages={messages}
              currentUserId={currentUserId}
              onSendMessage={handleSendMessage}
              activeTypers={[]}
              isLoading={activeMessagesQuery.isPending}
              hasError={activeMessagesQuery.isError}
              isSending={mutations.send.isPending}
              onRetryLoad={() => void activeMessagesQuery.refetch()}
              onToggleContext={() => setIsContextOpen((current) => !current)}
              onBack={isSmallScreen ? handleBackToNavigation : undefined}
            />
          ) : (
            <div className="flex h-full min-h-0 flex-col items-center justify-center px-6 text-center text-sm text-slate-500">
              {conversationId && (conversationsPending || conversationsError) ? (
                <p>{conversationsPending ? "Loading this conversation…" : "Conversations could not be loaded."}</p>
              ) : conversationId && activeConversationUnavailable ? (
                <p role="status">This conversation is unavailable or no longer accessible.</p>
              ) : (
                <p>{activeSection === "support" ? "Choose a support conversation or contact Support." : "Choose a direct message or start a new conversation."}</p>
              )}
              {isSmallScreen && conversationId ? <button type="button" onClick={handleBackToNavigation} className="mt-3 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600">Back to communication list</button> : null}
            </div>
          )}

          {isContextOpen && activeConversation ? (
            <div className="absolute inset-y-0 right-0 z-30 w-72 max-w-[90vw] shadow-xl">
              <ChatContextSidebar conversation={activeConversation} onClose={() => setIsContextOpen(false)} />
            </div>
          ) : null}
        </main>
      ) : null}
    </div>
  );
};
