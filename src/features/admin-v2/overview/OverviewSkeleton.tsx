import { Skeleton } from "../../../components/ui/Skeleton";
import { adminToolGroups, getAdminNavigation } from "../../../app/pages/admin/adminNavigation";
import "./admin-overview.css";

function PlaceholderRows({ count, kind }: { count: number; kind: "queue" | "action" | "destination" }) {
  return Array.from({ length: count }, (_, index) => (
    <li key={index}>
      <div className={`admin-overview-v2__${kind}`}>
        <Skeleton className="admin-overview-v2__link-icon" />
        <div className="admin-overview-v2__link-copy">
          <Skeleton width="55%" height={13} />
          <Skeleton width="78%" height={10} />
        </div>
        {kind === "queue" && <Skeleton width={55} height={21} />}
        <Skeleton className="admin-overview-v2__arrow" width={14} height={12} />
      </div>
    </li>
  ));
}

export function OverviewSkeleton({ role = "super_admin" }: { role?: "super_admin" | "brand_admin" }) {
  const navigation = getAdminNavigation(role);
  return (
    <section className="admin-v2__page admin-overview-v2 admin-overview-v2--loading" aria-busy="true" aria-label="Loading overview">
      <div className="admin-overview-v2__toolbar" aria-hidden="true">
        <Skeleton width={93} height={30} />
        <Skeleton className="admin-overview-v2__refresh" width={93} />
      </div>
      <div className="admin-overview-v2__metrics" aria-hidden="true">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="admin-overview-v2__metric">
            <Skeleton className="admin-overview-v2__metric-icon" />
            <div className="admin-overview-v2__metric-copy">
              <Skeleton width="88%" height={13} />
              <Skeleton width={38} height={24} />
              <Skeleton width="55%" height={10} />
            </div>
            <Skeleton className="admin-overview-v2__arrow" width={15} height={12} />
          </div>
        ))}
      </div>
      <div className="admin-overview-v2__main" aria-hidden="true">
        <div className="admin-overview-v2__panel">
          <div className="admin-overview-v2__panel-head"><Skeleton width={158} height={20} /></div>
          <ul className="admin-overview-v2__queue-list"><PlaceholderRows count={4} kind="queue" /></ul>
        </div>
        <div className="admin-overview-v2__panel admin-overview-v2__quick">
          <div className="admin-overview-v2__panel-head"><Skeleton width={104} height={20} /></div>
          <ul className="admin-overview-v2__action-list"><PlaceholderRows count={3} kind="action" /></ul>
        </div>
      </div>
      <div className="admin-overview-v2__tools" aria-hidden="true">
        <div className="admin-overview-v2__tools-heading"><Skeleton width={99} height={20} /></div>
        <div className="admin-overview-v2__directory">
          {adminToolGroups.map(group => (
            <div key={group} className="admin-overview-v2__panel admin-overview-v2__group">
              <div className="admin-overview-v2__group-title"><Skeleton width="55%" height={14} /></div>
              <ul><PlaceholderRows count={navigation.filter(item => item.group === group).length} kind="destination" /></ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
