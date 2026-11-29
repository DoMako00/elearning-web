import React from "react";
import type { SettingsTabId } from "../../../types/settings";
import { SettingsTabNav } from "./SettingsTabNav";

interface SettingsLayoutProps {
  activeTab: SettingsTabId;
  onTabChange: (tab: SettingsTabId) => void;
  children: React.ReactNode;
  rightSidebar?: React.ReactNode;
}

export const SettingsLayout: React.FC<SettingsLayoutProps> = ({
  activeTab,
  onTabChange,
  children,
  rightSidebar,
}) => {
  return (
    <div className="w-full h-auto  md:h-screen md:overflow-hidden flex flex-col min-h-0 bg-transparent">
      {/* Scrollable container strictly for desktop vs mobile */}
      <div className="flex-1 min-h-0 overflow-y-auto pt-1 pb-6 px-1">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-start gap-4 w-full">
          {/* ── MAIN CONTENT COLUMN ── */}
          <div className="flex-1 flex flex-col gap-3.5 min-w-0">
            {/* Fixed Tab Navigation Map */}
            <div className="py-1 shrink-0">
              <SettingsTabNav activeTab={activeTab} onTabChange={onTabChange} />
            </div>

            {/* Dynamic Tab Content Area */}
            <div className="pt-1">
              {children}
            </div>
          </div>

          {/* ── RIGHT COLUMN (starts from the top) ── */}
          {rightSidebar && (
            <div className="w-full lg:w-84 xl:w-90 shrink-0">
              {rightSidebar}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
