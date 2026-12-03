import { useState, useSyncExternalStore } from "react";

const compactSidebarQuery = "(max-width: 1535px)";
const sidebarPreferenceKey = "student.sidebar.preference";

function readSidebarPreference(): boolean | null {
  try {
    const preference = window.localStorage.getItem(sidebarPreferenceKey);
    if (preference === "collapsed") return true;
    if (preference === "expanded") return false;
  } catch {
    // Use the responsive default when browser storage is unavailable.
  }
  return null;
}

function subscribeToSidebarBreakpoint(onChange: () => void) {
  const media = window.matchMedia(compactSidebarQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

export function useStudentSidebar() {
  const compactSidebar = useSyncExternalStore(subscribeToSidebarBreakpoint, () => window.matchMedia(compactSidebarQuery).matches);
  const [sidebarOverride, setSidebarOverride] = useState(readSidebarPreference);
  const sidebarCollapsed = sidebarOverride ?? compactSidebar;
  const toggleSidebar = () => {
    const nextCollapsed = !sidebarCollapsed;
    setSidebarOverride(nextCollapsed);
    try {
      window.localStorage.setItem(sidebarPreferenceKey, nextCollapsed ? "collapsed" : "expanded");
    } catch {
      // Keep the toggle usable even when browser storage is unavailable.
    }
  };
  return { sidebarCollapsed, toggleSidebar };
}
