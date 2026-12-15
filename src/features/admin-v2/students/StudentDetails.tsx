import { useQuery } from "@tanstack/react-query";
import { CalendarDays, ChevronRight, KeyRound, Monitor, Pencil, Plus, Shield, Smartphone, UserRound } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { extractApiErrorMessage } from "../../../app/api/client";
import { bootstrapAdminStudentClaim, getAdminStudent, resetAdminStudentClaim, setAdminStudentStatus, type AdminStudentDetail, type AdminStudentListItem, type AdminStudentStatus } from "../api/adminStudentsApi";
import { DeleteAccountButton } from "../shared/AccountDeletion";
import { BrandBadge, FormActions, StatusBadge } from "../shared/AdminV2Primitives";
import { InspectorFields } from "../shared/AdminV2Table";
import { OperationIdentity, OperationsDrawer, OperationsFilters, OperationsNotice } from "../shared/OperationsWorkspace";
import type { BrandCode, BrandFilter, RecordStatus } from "../types/adminV2.types";

export const studentStatusLabel: Record<AdminStudentStatus, RecordStatus> = {
  active: "Active", pending: "Pending", suspended: "Suspended", disabled: "Inactive",
};

export function studentBrand(student: AdminStudentListItem): BrandCode | undefined {
  const code = student.platform?.platformCode;
  if (code === "medway" || code === "elite" || code === "nexus") return code;
}

export interface StudentCredentials {
  id: string;
  name: string;
  brand?: BrandCode;
  accountIdentifier: string;
  setupCode: string;
  setupExpiresAt: string | null;
  created: boolean;
}

const views = [
  { value: "profile", label: "Profile" }, { value: "access", label: "Access" },
  { value: "devices", label: "Devices" }, { value: "sessions", label: "Sessions" },
] as const;
type View = typeof views[number]["value"];
type Control = "suspend" | "restore" | "issue" | "reset";

const controlCopy: Record<Control, { title: string; label: string; description: string }> = {
  suspend: { title: "Suspend account?", label: "Suspend account", description: "This blocks the student from signing in until the account is restored." },
  restore: { title: "Restore account?", label: "Restore account", description: "This restores sign-in. Course access still depends on the student’s subscription." },
  issue: { title: "Issue setup code?", label: "Issue setup code", description: "You’ll see the account identifier and a setup code to share with the student." },
  reset: { title: "Reset setup code?", label: "Reset setup code", description: "This replaces the previous setup code. Share the new code with the student." },
};

const when = (date?: string | null) => date ? new Date(date).toLocaleString() : "Never";

export function StudentDetails({ id, brand, summary, canDelete, savedNotice, onClose, onEdit, onDelete, onPurchase, onCredentials, onChange }: {
  id: string;
  brand: BrandFilter;
  summary?: AdminStudentListItem;
  canDelete: boolean;
  savedNotice?: string;
  onClose: () => void;
  onEdit: (student: AdminStudentDetail) => void;
  onDelete: () => void;
  onPurchase: (id: string, brand?: BrandCode) => void;
  onCredentials: (credentials: StudentCredentials) => void;
  onChange: () => void;
}) {
  const [view, setView] = useState<View>("profile");
  const [control, setControl] = useState<Control | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const scope = brand === "all" ? undefined : brand;
  const requestBrand = scope ?? (summary && studentBrand(summary));
  const detail = useQuery({
    queryKey: ["admin", "students", "detail", id, requestBrand],
    queryFn: () => getAdminStudent(id, requestBrand),
    retry: false,
  });
  const student = detail.data;
  const name = student?.displayName || summary?.displayName || "Student profile";
  const code = student ? studentBrand(student) ?? scope : undefined;
  const inScope = !scope || !code || scope === code;
  const canPurchase = student?.status === "active" || student?.status === "pending";
  const canChangeStatus = canPurchase || student?.status === "suspended";
  const setupAction = student?.claimBootstrapRequired ? "issue"
    : student?.claimStatus && student.claimStatus !== "claimed" ? "reset" : null;

  const runControl = async () => {
    if (!student || !control || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (control === "suspend" || control === "restore") {
        await setAdminStudentStatus(student.id, control === "suspend" ? "suspended" : "active", control === "suspend"
          ? "Suspended by an authorized Admin." : "Restored by an authorized Admin.");
        setNotice(control === "suspend" ? "Student account suspended." : "Student account restored.");
      } else if (code) {
        const credentials = control === "issue"
          ? await bootstrapAdminStudentClaim(student.id, "Initial setup credential issued by an authorized Admin.", code)
          : await resetAdminStudentClaim(student.id, "Setup credential reset by an authorized Admin.", code);
        onCredentials({ ...credentials, id: student.id, name, brand: code, created: false });
      }
      onChange();
      setControl(null);
    } catch (cause) {
      setError(extractApiErrorMessage(cause, "The account action could not be completed."));
    } finally {
      setBusy(false);
    }
  };

  return <OperationsDrawer title={control ? controlCopy[control].title : name} subtitle={control ? name : undefined}
    onClose={onClose} busy={busy} guideTarget="students-inspector"
    footer={control ? <FormActions>
      <button type="button" className="admin-v2__button" disabled={busy} onClick={() => setControl(null)}>Back to profile</button>
      <button type="button" className={`admin-v2__button ${control === "suspend" ? "is-danger" : "is-primary"}`} disabled={busy} onClick={() => void runControl()}>{busy ? "Saving…" : controlCopy[control].label}</button>
    </FormActions> : student && inScope && <FormActions>
      <button type="button" className="admin-v2__button" disabled={detail.isFetching} onClick={() => onEdit(student)}><Pencil size={15} aria-hidden="true" /> Edit profile</button>
      {canPurchase && <button type="button" className="admin-v2__button is-primary" onClick={() => onPurchase(student.id, code)}><Plus size={16} aria-hidden="true" /> Start purchase</button>}
    </FormActions>}>
    {control ? <div className="ops-stack"><p className="ops-help">{controlCopy[control].description}</p>{error && <OperationsNotice>{error}</OperationsNotice>}</div>
      : <div className="ops-stack">
        {detail.isLoading && <p className="ops-help" role="status">Loading student details…</p>}
        {detail.isError && <OperationsNotice action={<button type="button" className="admin-v2__button" disabled={detail.isFetching} onClick={() => void detail.refetch()}>Retry</button>}>{extractApiErrorMessage(detail.error, "Student details could not be loaded.")}</OperationsNotice>}
        {!inScope && <OperationsNotice>This student belongs to another brand. Switch brands to open the profile.</OperationsNotice>}
        {(notice || savedNotice) && <OperationsNotice tone="success">{notice || savedNotice}</OperationsNotice>}
        {student && inScope && <>
          <div className="ops-detail-heading">
            <OperationIdentity name={name} detail={student.emailMasked || "Email setup incomplete"} />
            {code && <BrandBadge brand={code} />}
            <StatusBadge status={studentStatusLabel[student.status]} />
          </div>
          <div data-admin-guide-target="students-tabs"><OperationsFilters label="Student details" value={view} options={views} onChange={setView} /></div>
          {view === "profile" && <>
            <section className="ops-section"><h3>Account controls</h3>
              <p>{setupAction ? "The student has setup steps to finish." : "Manage sign-in and account status."}</p>
              <div className="ops-inline-actions" data-admin-guide-target="students-actions">
                {setupAction && code && <button type="button" className="admin-v2__button" disabled={detail.isFetching} onClick={() => { setError(""); setControl(setupAction); }}><KeyRound size={15} aria-hidden="true" /> {controlCopy[setupAction].label}</button>}
                {canChangeStatus && <button type="button" className="admin-v2__button" disabled={detail.isFetching} onClick={() => { setError(""); setControl(student.status === "suspended" ? "restore" : "suspend"); }}><Shield size={15} aria-hidden="true" /> {student.status === "suspended" ? "Restore account" : "Suspend account"}</button>}
                {canDelete && <DeleteAccountButton onClick={onDelete} disabled={detail.isFetching} />}
                {import.meta.env.DEV && <Link className="admin-v2__button" to="/student-preview"><UserRound size={15} aria-hidden="true" /> Demo preview</Link>}
              </div>
            </section>
            <section className="ops-section"><h3>Academic placement</h3><InspectorFields fields={[
              ["Institution", student.academicInstitution], ["Academic level", student.academicLevel], ["Semester", student.academicSemester ?? student.academicTermOrYear],
            ]} /></section>
            <section className="ops-section"><h3>Contact and activity</h3><InspectorFields fields={[
              ["Email", student.emailMasked || "Not linked"], ["Phone", student.phoneMasked], ["Last active", when(student.lastSeenAt)],
              ["Active devices", student.activeDeviceCount], ["Active sessions", student.activeSessionCount],
            ]} /></section>
          </>}
          {view === "access" && <section className="ops-section"><h3>Course access</h3>
            {student.access ? <InspectorFields fields={[
              ["Active subscriptions owned", student.access.activeSubscriptionCount], ["Active seats", student.access.activeSeatCount],
              ["Active access grants", student.access.activeGrantCount], ["Enrollment records", student.access.enrollmentCount],
              ["Expired grants", student.access.expiredGrantCount], ["Revoked grants", student.access.revokedGrantCount],
            ]} /> : <p>Access details are unavailable.</p>}
            <div className="ops-inline-actions"><Link className="admin-v2__button" to={`/admin/subscriptions?student=${encodeURIComponent(student.id)}`}>View owned subscriptions <ChevronRight size={15} aria-hidden="true" /></Link></div>
          </section>}
          {view === "devices" && <section className="ops-section"><h3>Registered devices</h3>
            <p>{student.activeDeviceCount} of 2 active slots</p>
            <div className="ops-student-activity">
              {student.devices?.map((device) => <div className="ops-detail-heading" key={device.id}>
                <OperationIdentity name={device.platform ?? "Registered device"} icon={device.slot === "mobile" ? Smartphone : Monitor}
                  detail={`${device.slot === "mobile" ? "Mobile" : "Additional device"}${device.browser ? ` · ${device.browser}` : ""} · Last seen ${when(device.lastSeenAt)}`} />
                <StatusBadge status={device.revokedAt ? "Revoked" : "Active"} />
              </div>)}
              {!student.devices?.length && <p className="ops-help">No devices are listed for this account.</p>}
            </div>
          </section>}
          {view === "sessions" && <section className="ops-section"><h3>Sign-in sessions</h3>
            <div className="ops-student-activity">
              {student.sessions?.map((session) => <div className="ops-detail-heading" key={session.id}>
                <OperationIdentity icon={CalendarDays} name={when(session.createdAt)} detail={`Last active ${when(session.lastSeenAt)}`} />
                <StatusBadge status={session.revokedAt ? "Revoked" : session.expiresAt && Date.parse(session.expiresAt) <= Date.now() ? "Expired" : "Active"} />
              </div>)}
              {!student.sessions?.length && <p className="ops-help">No sessions are listed for this account.</p>}
            </div>
          </section>}
        </>}
      </div>}
  </OperationsDrawer>;
}
