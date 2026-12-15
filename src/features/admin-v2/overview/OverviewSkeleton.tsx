import { Skeleton } from "../../../components/ui/Skeleton";
import "./admin-overview.css";

const bar = (width: number | string, height = 12) => <Skeleton width={width} height={height} borderRadius={5} />;

function Rows({ count }: { count: number }) {
  return <>{Array.from({ length: count }, (_, index) => <div key={index} className="admin-overview-v2__skeleton-row">
    <Skeleton width={33} height={33} borderRadius={9} />
    <span className="admin-overview-v2__metric-copy">{bar("55%", 13)}{bar("77%", 10)}</span>
  </div>)}</>;
}

export function OverviewSkeleton() {
  return <section className="admin-v2__page admin-overview-v2" aria-busy="true" aria-label="Loading overview">
    <div className="admin-overview-v2__toolbar" aria-hidden="true">{bar(87, 14)}{bar(116, 36)}</div>
    <div className="admin-overview-v2__metrics" aria-hidden="true">
      {Array.from({ length: 4 }, (_, index) => <div key={index} className="admin-overview-v2__metric">
        <Skeleton width={37} height={37} borderRadius={10} />
        <span className="admin-overview-v2__metric-copy">{bar("85%")}{bar(42, 24)}{bar("70%", 10)}</span>
      </div>)}
    </div>
    <div className="admin-overview-v2__main" aria-hidden="true">
      <div className="admin-overview-v2__panel"><div className="admin-overview-v2__panel-head">{bar(172, 20)}</div><Rows count={4} /></div>
      <div className="admin-overview-v2__panel"><div className="admin-overview-v2__panel-head">{bar(111, 20)}</div><Rows count={3} /></div>
    </div>
    <div className="admin-overview-v2__tools" aria-hidden="true">
      <div className="admin-overview-v2__panel-head">{bar(92, 20)}</div>
      <div className="admin-overview-v2__directory">
        {[3, 4, 3].map((count, index) => <div key={index} className="admin-overview-v2__panel admin-overview-v2__group"><Rows count={count} /></div>)}
      </div>
    </div>
  </section>;
}
