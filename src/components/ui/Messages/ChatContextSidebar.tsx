import {
  X,
  MessageSquare,
  UsersRound,
  LifeBuoy,
} from "lucide-react";
import type { Conversation } from "../../../types/chat";

interface ChatContextSidebarProps {
  conversation: Conversation;
  onClose: () => void;
}

export const ChatContextSidebar: React.FC<ChatContextSidebarProps> = ({ conversation, onClose }) => {
  const { recipient } = conversation;
  const ConversationIcon = conversation.type === "group" ? UsersRound : conversation.type === "support" ? LifeBuoy : MessageSquare;

  return (
    <aside className="flex h-full flex-col overflow-y-auto border-l border-[#e8ecef] bg-white p-4" aria-label="Conversation details">
      <header className="mb-5 flex items-center justify-between gap-3 border-b border-[#edf1ef] pb-3">
        <h2 className="text-sm font-bold text-slate-900">Conversation details</h2>
        <button type="button" onClick={onClose} aria-label="Close conversation details" className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20a862]/40">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </header>

      <section className="flex flex-col items-center text-center">
        <div className="relative mb-3">
          {recipient.avatarUrl ? (
            <img
              src={recipient.avatarUrl}
              alt={recipient.name}
              className="w-16 h-16 rounded-full object-cover ring-4 ring-[#eaf7ee] shadow-sm"
            />
          ) : (
            <div className="w-16 h-16 rounded-full bg-[#d2ecd9] text-emerald-900 font-bold text-lg flex items-center justify-center ring-4 ring-[#eaf7ee] shadow-sm">
              {recipient.initials || recipient.name.substring(0, 2).toUpperCase()}
            </div>
          )}

        </div>

        <h3 className="text-[15px] font-bold text-slate-900 leading-snug">
          {recipient.name}
        </h3>
        <p className="text-[12px] text-[#64748b] mt-0.5 font-normal">
          {recipient.role}
        </p>
      </section>

      <section className="mt-6 rounded-xl border border-[#e5ebe7] bg-[#fbfdfc] p-3">
        <div className="flex items-center gap-2 text-[#16894e]">
          <ConversationIcon className="h-4 w-4" aria-hidden="true" />
          <h3 className="text-xs font-bold text-slate-800">Conversation type</h3>
        </div>
        <p className="mt-2 text-xs leading-5 text-slate-600">
          {conversation.type === "support" ? "Private support conversation" : conversation.type === "group" ? "Group conversation" : "Direct student conversation"}
        </p>
      </section>
    </aside>
  );
};
