import { Skeleton } from "../../../components/ui/Skeleton";
import "./operations.css";

export function OperationsSkeleton({ route }: { route: "students" | "payments" | "subscriptions" }) {
  return <section className="admin-v2__page ops-workspace" aria-busy="true" aria-label={`Loading ${route}`}>
    <div className="ops-metrics" aria-hidden="true">
      {Array.from({ length: 4 }, (_, index) => <article className="ops-metric" key={index}>
        <span className="ops-metric__icon"><Skeleton width={20} height={20} borderRadius={5} /></span>
        <div className="ops-cell"><Skeleton width="5.5em" height={12} /><Skeleton width={40} height={22} /></div>
      </article>)}
    </div>
    <div className="ops-list" aria-hidden="true">
      <div className="ops-list__header"><div><Skeleton width={135} height={20} /></div><Skeleton width={120} height={40} borderRadius={9} /></div>
      <div className="ops-list__scroll">
        <div className="ops-tools"><Skeleton width="min(320px, 100%)" height={38} borderRadius={9} /><Skeleton width="min(260px, 100%)" height={38} borderRadius={9} /></div>
        <table className="ops-table"><tbody>{Array.from({ length: 6 }, (_, index) => <tr key={index}>
          <td><div className="ops-identity"><Skeleton width={35} height={35} borderRadius={9} /><Skeleton width={index % 2 === 0 ? 104 : 117} height={13} /></div></td>
          <td><Skeleton width="70%" height={13} /></td><td><Skeleton width={69} height={18} borderRadius={8} /></td>
          <td data-compact="hidden"><Skeleton width={66} height={12} /></td>
          <td><Skeleton width={72} height={35} borderRadius={9} /></td>
        </tr>)}</tbody></table>
      </div>
    </div>
  </section>;
}
