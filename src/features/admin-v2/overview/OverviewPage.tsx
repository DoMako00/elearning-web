import {
  Activity, ArrowRight, CalendarDays, CheckCircle2, CreditCard, FileCheck2, Layers3,
  LibraryBig, MessageSquare, RefreshCw, ShieldAlert, UserPlus, UsersRound, type LucideIcon,
} from "lucide-react";
import { Link } from "react-router-dom";
import { adminToolGroups, getAdminNavigation } from "../../../app/pages/admin/adminNavigation";
import { useAdminSupportConversations } from "../api/useAdminSupport";
import { brandName } from "../data/adminV2.defaults";
import { AdminV2DomainStatus, useAdminV2 } from "../layout/AdminV2Layout";
import "./admin-overview.css";

type Metric = {
  title: string;
  value?: number;
  detail?: string;
  to?: string;
  icon: LucideIcon;
  tone: "green" | "blue" | "amber" | "slate";
};

type Queue = {
  title: string;
  detail: string;
  count?: number;
  loading: boolean;
  unit: string;
  to: string;
  icon: LucideIcon;
};

function OverviewMetric({ metric, loading }: { metric: Metric; loading: boolean }) {
  const { icon: Icon, title, value, detail, to, tone } = metric;
  const content = <>
    <span className="admin-overview-v2__metric-icon" data-tone={tone}><Icon size={19} aria-hidden="true" /></span>
    <span className="admin-overview-v2__metric-copy">
      <span>{title}</span>
      <strong aria-label={value === undefined ? (loading ? "Loading" : "Unavailable") : undefined}>{value?.toLocaleString() ?? (loading ? "…" : "—")}</strong>
      {detail && <small>{detail}</small>}
    </span>
    {to && <ArrowRight className="admin-overview-v2__arrow" size={15} aria-hidden="true" />}
  </>;
  return to ? <Link className="admin-overview-v2__metric" to={to}>{content}</Link> : <article className="admin-overview-v2__metric">{content}</article>;
}

const quickActions = [
  { title: "Add student", detail: "Create an account and get a setup code", to: "/admin/students?add=1", icon: UserPlus },
  { title: "New purchase", detail: "Choose students, seats, and payment details", to: "/admin/subscriptions?startPurchase=1", icon: CreditCard },
  { title: "Semester offerings", detail: "Manage term dates, pricing, and courses", to: "/admin/subscriptions?view=offerings", icon: Layers3 },
];

export function OverviewPage() {
  const { overview, brand, domainLoading, domainError, workspace, refreshServerDomains } = useAdminV2();
  const role = workspace.workspace === "brand_admin" ? "brand_admin" : "super_admin";
  const navigation = getAdminNavigation(role);
  const support = useAdminSupportConversations();
  const unread = support.isSuccess ? support.data.filter((item) => item.unreadCount > 0) : undefined;
  const nextUnread = unread?.[0];
  const counts = overview?.brand === brand ? overview.counts : undefined;
  const coursesLink = navigation.find((item) => item.path === "/admin/courses")?.path;

  const metrics: Metric[] = [
    { title: "Student accounts", value: counts?.totalStudents, detail: counts?.activeStudents === undefined ? undefined : `${counts.activeStudents.toLocaleString()} active`, to: "/admin/students", icon: UsersRound, tone: "green" },
    { title: "Published courses", value: counts?.publishedCourses, to: coursesLink, icon: LibraryBig, tone: "blue" },
    { title: "Active subscriptions", value: counts?.activeSubscriptions, detail: counts?.expiredSubscriptions === undefined ? undefined : `${counts.expiredSubscriptions.toLocaleString()} expired`, to: "/admin/subscriptions?status=active", icon: CalendarDays, tone: "amber" },
    { title: "Active sessions", value: counts?.activeSessions, detail: counts?.activeDevices === undefined ? undefined : `${counts.activeDevices.toLocaleString()} active devices`, to: "/admin/security", icon: Activity, tone: "slate" },
  ];
  const queues: Queue[] = [
    { title: "Payment review", detail: "Manual orders awaiting a decision", count: counts?.pendingPaymentReviews, loading: domainLoading, unit: "pending", to: "/admin/payments?status=pending_review", icon: CreditCard },
    { title: "Content approvals", detail: "Lesson videos and PDFs for review", count: counts?.contentAwaitingRelease, loading: domainLoading, unit: "waiting", to: "/admin/content", icon: FileCheck2 },
    { title: "Security flags", detail: "Suspicious account and device activity", count: counts?.suspiciousSecurityEvents, loading: domainLoading, unit: "flagged", to: "/admin/security?tab=flagged", icon: ShieldAlert },
    { title: "Unread support", detail: "Conversations across your inbox", count: unread?.length, loading: support.isPending, unit: "unread", to: nextUnread ? `/admin/support?conversation=${encodeURIComponent(nextUnread.conversationId)}` : "/admin/support", icon: MessageSquare },
  ];
  const waitingCount = queues.filter(({ count }) => count !== undefined && count > 0).length;
  const allClear = queues.every(({ count }) => count === 0);

  return <section className="admin-v2__page admin-overview-v2" aria-label={`${workspace.displayRole} overview`}>
    {domainError && <AdminV2DomainStatus />}
    <div className="admin-overview-v2__toolbar">
      <span className="admin-overview-v2__scope"><Layers3 size={16} aria-hidden="true" />{brand === "all" ? "All brands" : brandName(brand)}</span>
      <button type="button" className="admin-overview-v2__refresh" disabled={domainLoading}
        aria-label={domainLoading ? "Refreshing overview" : "Refresh overview"} onClick={() => {
        void refreshServerDomains();
        void support.refetch();
      }}><RefreshCw size={15} aria-hidden="true" />{domainLoading ? "Refreshing…" : "Refresh"}</button>
    </div>

    <div className="admin-overview-v2__metrics" data-admin-guide-target="overview-metrics">
      {metrics.map((metric) => <OverviewMetric key={metric.title} metric={metric} loading={domainLoading} />)}
    </div>

    <div className="admin-overview-v2__main">
      <section className="admin-overview-v2__panel" data-admin-guide-target="overview-attention" aria-labelledby="admin-overview-attention">
        <header className="admin-overview-v2__panel-head">
          <h2 id="admin-overview-attention">Needs your attention</h2>
          {waitingCount > 0 ? <span className="admin-overview-v2__queue-state" data-state="waiting">{waitingCount} {waitingCount === 1 ? "queue" : "queues"} with work</span>
            : allClear && <span className="admin-overview-v2__queue-state" data-state="clear"><CheckCircle2 size={14} aria-hidden="true" /> All caught up</span>}
        </header>
        <ul className="admin-overview-v2__queue-list">
          {queues.map(({ title, detail, count, loading, unit, to, icon: Icon }) => <li key={title}>
            <Link className="admin-overview-v2__queue" to={to}>
              <span className="admin-overview-v2__link-icon"><Icon size={17} aria-hidden="true" /></span>
              <span className="admin-overview-v2__link-copy"><strong>{title}</strong><small>{detail}</small></span>
              <span className="admin-overview-v2__queue-state" data-state={count === undefined ? "unknown" : count > 0 ? "waiting" : "clear"}>
                {count === undefined ? (loading ? "Checking…" : "Unavailable") : count > 0 ? `${count.toLocaleString()} ${unit}` : "Clear"}
              </span>
              <ArrowRight className="admin-overview-v2__arrow" size={15} aria-hidden="true" />
            </Link>
          </li>)}
        </ul>
      </section>

      <section className="admin-overview-v2__panel admin-overview-v2__quick" data-admin-guide-target="overview-actions" aria-labelledby="admin-overview-actions">
        <header className="admin-overview-v2__panel-head"><h2 id="admin-overview-actions">Quick actions</h2></header>
        <ul className="admin-overview-v2__action-list">
          {quickActions.map(({ title, detail, to, icon: Icon }) => <li key={title}>
            <Link className="admin-overview-v2__action" to={to}>
              <span className="admin-overview-v2__link-icon"><Icon size={18} aria-hidden="true" /></span>
              <span className="admin-overview-v2__link-copy"><strong>{title}</strong><small>{detail}</small></span>
              <ArrowRight className="admin-overview-v2__arrow" size={16} aria-hidden="true" />
            </Link>
          </li>)}
        </ul>
      </section>
    </div>

    <section className="admin-overview-v2__tools" data-admin-guide-target="overview-tools" aria-labelledby="admin-overview-tools">
      <h2 className="admin-overview-v2__tools-heading" id="admin-overview-tools">Admin tools</h2>
      <div className="admin-overview-v2__directory">
        {adminToolGroups.map((group) => <section key={group} className="admin-overview-v2__panel admin-overview-v2__group">
          <h3 className="admin-overview-v2__group-title">{group}</h3>
          <ul>{navigation.filter((item) => item.group === group).map(({ label, path, description, icon: Icon }) => <li key={path}>
            <Link className="admin-overview-v2__destination" to={path}>
              <span className="admin-overview-v2__link-icon"><Icon size={17} aria-hidden="true" /></span>
              <span className="admin-overview-v2__link-copy"><strong>{label}</strong><small>{description}</small></span>
              <ArrowRight className="admin-overview-v2__arrow" size={15} aria-hidden="true" />
            </Link>
          </li>)}</ul>
        </section>)}
      </div>
    </section>
  </section>;
}

export default OverviewPage;
