import { Building2, LifeBuoy, MessageSquare, UsersRound } from "lucide-react";

export type CommunicationSection = "direct" | "groups" | "communities" | "support";

const sections: Array<{
  id: CommunicationSection;
  label: string;
  accessibleLabel: string;
  icon: typeof MessageSquare;
}> = [
  { id: "direct", label: "Direct", accessibleLabel: "Direct Messages", icon: MessageSquare },
  { id: "groups", label: "Groups", accessibleLabel: "Groups", icon: UsersRound },
  { id: "communities", label: "Communities", accessibleLabel: "Communities", icon: Building2 },
  { id: "support", label: "Support", accessibleLabel: "Support", icon: LifeBuoy },
];

export function isCommunicationSection(value: string | null | undefined): value is CommunicationSection {
  return value === "direct" || value === "groups" || value === "communities" || value === "support";
}

interface CommunicationSectionSwitcherProps {
  activeSection: CommunicationSection;
  unreadCounts?: Partial<Record<CommunicationSection, number>>;
  onSectionChange: (section: CommunicationSection) => void;
}

export function CommunicationSectionSwitcher({
  activeSection,
  unreadCounts = {},
  onSectionChange,
}: CommunicationSectionSwitcherProps) {
  return (
    <nav className="grid grid-cols-4 gap-1 border-b border-[#e8ecef] bg-white p-2" aria-label="Communication sections">
      {sections.map(({ id, label, accessibleLabel, icon: Icon }) => {
        const isActive = activeSection === id;
        const unreadCount = unreadCounts[id] ?? 0;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onSectionChange(id)}
            aria-label={accessibleLabel}
            aria-pressed={isActive}
            title={accessibleLabel}
            className={`relative flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 py-2 text-[10px] font-semibold leading-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20a862]/40 ${
              isActive
                ? "bg-[#eff9f2] text-[#16894e]"
                : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"
            }`}
          >
            <span className="relative">
              <Icon className="h-4 w-4" aria-hidden="true" />
              {unreadCount > 0 ? (
                <span className="absolute -right-2 -top-1 min-w-3.5 rounded-full bg-[#20a862] px-1 text-center text-[9px] leading-3 text-white">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              ) : null}
            </span>
            <span className="max-w-full truncate">{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
