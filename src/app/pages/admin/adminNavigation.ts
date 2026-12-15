import { BookOpen, CalendarDays, CreditCard, Files, GraduationCap, LayoutDashboard, LibraryBig, MessageSquare, ShieldCheck, UserCog, UserRound, type LucideIcon } from "lucide-react";
import type { AdminPermissionCode } from "../../../features/admin/api";

export const adminToolGroups = ["Academics", "People & security", "Commerce & support"] as const;

export interface AdminNavigationItem {
  label: string;
  path: string;
  icon: LucideIcon;
  permission?: AdminPermissionCode;
  description: string;
  group?: typeof adminToolGroups[number];
  brandAdmin?: true;
}

// Navigation visibility is presentation only; the backend remains authoritative for permissions.
export const adminNavigation: readonly AdminNavigationItem[] = [
  { label: "Overview", path: "/admin", icon: LayoutDashboard, brandAdmin: true, description: "Review queues and open admin tools." },
  { label: "Curriculum", path: "/admin/curriculum", icon: BookOpen, group: "Academics", description: "Universities, semesters, and subjects" },
  { label: "Course setup", path: "/admin/courses", icon: LibraryBig, group: "Academics", description: "Course catalogue and teaching assignments" },
  { label: "Instructors", path: "/admin/instructors", icon: UserRound, group: "People & security", brandAdmin: true, description: "Teaching profiles and course access" },
  { label: "Roles & Permissions", path: "/admin/roles", icon: UserCog, group: "People & security", permission: "admin.roles.read", description: "Admin roles and instructor sign-ins" },
  { label: "Students", path: "/admin/students", icon: GraduationCap, group: "People & security", brandAdmin: true, permission: "admin.students.read", description: "Student accounts, access, and devices" },
  { label: "Payments", path: "/admin/payments", icon: CreditCard, group: "Commerce & support", brandAdmin: true, permission: "admin.payments.read", description: "Manual payment reviews and order history" },
  { label: "Subscriptions", path: "/admin/subscriptions", icon: CalendarDays, group: "Commerce & support", brandAdmin: true, permission: "admin.subscriptions.read", description: "Purchases, seat assignments, and access" },
  { label: "Content approvals", path: "/admin/content", icon: Files, group: "Academics", brandAdmin: true, permission: "admin.content.read", description: "Lesson videos and PDFs submitted for review" },
  { label: "Security", path: "/admin/security", icon: ShieldCheck, group: "People & security", brandAdmin: true, permission: "admin.security.read", description: "Devices, sessions, audit log, and flagged events" },
  { label: "Support Inbox", path: "/admin/support", icon: MessageSquare, group: "Commerce & support", brandAdmin: true, permission: "admin.support.read", description: "Student support conversations and replies" },
];

const brandAdminNavigation = adminNavigation.filter((item) => item.brandAdmin);

export function getAdminNavigation(workspace: "super_admin" | "brand_admin") {
  return workspace === "brand_admin" ? brandAdminNavigation : adminNavigation;
}

const additionalRouteMetadata: readonly Omit<AdminNavigationItem, "icon">[] = [
  { label: "Commercial", path: "/admin/commercial", permission: "admin.payments.read", description: "Payment, refund, and order review read models." },
  { label: "Access Grants", path: "/admin/access", permission: "admin.grants.read", description: "Explicit access sources and scopes." },
  { label: "Media", path: "/admin/media", permission: "admin.media.read", description: "Protected assets and playback." },
  { label: "Assessments", path: "/admin/assessments", permission: "admin.assessments.read", description: "Assessments and attempts." },
  { label: "Audit", path: "/admin/audit", permission: "admin.audit.read", description: "Append-only operational evidence." },
];

export function getAdminRouteMetadata(pathname: string) {
  return [...adminNavigation, ...additionalRouteMetadata].find((item) => pathname === item.path || (item.path !== "/admin" && pathname.startsWith(`${item.path}/`))) ?? adminNavigation[0];
}
