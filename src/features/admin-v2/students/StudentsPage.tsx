import { useDebouncedValue } from "@mantine/hooks";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock3, Copy, Plus, ShieldCheck, SlidersHorizontal, Trash2, UserRound, Users, UserX } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { extractApiErrorMessage } from "../../../app/api/client";
import { clearAdminOperationsCache, listAllAdminStudents } from "../api/adminOperationsApi";
import { getAdminEffectiveRole } from "../api/adminRolesApi";
import { createAdminStudent, updateAdminStudent, type AdminStudentDetail, type AdminStudentListItem } from "../api/adminStudentsApi";
import { toEnglishStudentName } from "../api/studentDisplay";
import { brandName } from "../data/adminV2.defaults";
import { useAdminV2 } from "../layout/AdminV2Layout";
import { AccountDeletionDialog, PendingAccountDeletions } from "../shared/AccountDeletion";
import { BrandBadge, FormActions, FormField, StatusBadge } from "../shared/AdminV2Primitives";
import {
  OperationIdentity, OperationMetric, OperationRowAction, OperationsDrawer, OperationsEmpty, OperationsFilters, OperationsList,
  OperationsNotice, OperationsSearch, OperationsTable, useOperationsPagination, withOperationsParam,
} from "../shared/OperationsWorkspace";
import type { BrandCode } from "../types/adminV2.types";
import { StudentDetails, studentBrand, studentStatusLabel, type StudentCredentials } from "./StudentDetails";
import { StudentForm, type StudentFormValue } from "./StudentForm";

const statuses = [
  { value: "all", label: "All students" }, { value: "active", label: "Active" }, { value: "pending", label: "Pending" },
  { value: "suspended", label: "Suspended" }, { value: "disabled", label: "Inactive" },
] as const;
type StatusFilter = typeof statuses[number]["value"];
type StudentTask = { kind: "edit"; student: AdminStudentDetail } | { kind: "credentials"; credentials: StudentCredentials } | { kind: "delete"; id: string };
const EMPTY_STUDENTS: AdminStudentListItem[] = [];

const choices = (values: (string | null | undefined)[]) => [...new Set(values.filter((value): value is string => Boolean(value)))].sort();
const semesterName = (student: AdminStudentListItem) => student.academicSemester ?? student.academicTermOrYear;

export function StudentsPage() {
  const { brand, setBrand, globalSearch } = useAdminV2();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const client = useQueryClient();
  const [search, setSearch] = useState<string | null>(null);
  const [status, setStatus] = useState<StatusFilter>("all");
  const [institution, setInstitution] = useState("");
  const [level, setLevel] = useState("");
  const [semester, setSemester] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [accountTask, setTask] = useState<StudentTask | null>(null);
  const [notice, setNotice] = useState<{ message: string; studentId?: string }>();
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletionRefresh, setDeletionRefresh] = useState(0);

  const selectedId = params.get("student");
  const addingStudent = params.get("add") === "1";
  const task = accountTask ?? (addingStudent ? { kind: "create" } as const : null);
  const searchText = search ?? globalSearch;
  const term = searchText.trim();
  const [serverTerm] = useDebouncedValue(term, 275);
  const list = useQuery({ queryKey: ["admin", "students", "list", brand], queryFn: () => listAllAdminStudents(brand), retry: false });
  const searchResults = useQuery({
    queryKey: ["admin", "students", "search", brand, serverTerm],
    queryFn: () => listAllAdminStudents(brand, serverTerm),
    enabled: Boolean(serverTerm) && serverTerm === term,
    retry: false,
  });
  const effectiveRole = useQuery({ queryKey: ["admin", "effective-role"], queryFn: ({ signal }) => getAdminEffectiveRole(signal) });
  const canDelete = effectiveRole.data?.roleCodes.includes("platform_owner") === true;
  const students = list.data ?? EMPTY_STUDENTS;
  const searchPending = Boolean(term) && (serverTerm !== term || searchResults.isLoading);
  const rows = useMemo(() => {
    const query = term.toLocaleLowerCase();
    const matches = new Map<string, AdminStudentListItem>();
    for (const student of students) {
      if (!query || [student.displayName, student.emailMasked, student.id].some((value) => value?.toLocaleLowerCase().includes(query))) matches.set(student.id, student);
    }
    if (query && term === serverTerm) searchResults.data?.forEach((student) => matches.set(student.id, student));
    return [...matches.values()].filter((student) => (
      (brand === "all" || !studentBrand(student) || studentBrand(student) === brand)
      && (status === "all" || status === student.status)
      && (!institution || institution === student.academicInstitution)
      && (!level || level === student.academicLevel)
      && (!semester || semester === semesterName(student))
    )).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }, [brand, institution, level, searchResults.data, semester, serverTerm, status, students, term]);
  const pagination = useOperationsPagination(rows.length, JSON.stringify([brand, term, status, institution, level, semester]));
  const pageStart = (pagination.page - 1) * pagination.pageSize;
  const visible = rows.slice(pageStart, pageStart + pagination.pageSize);
  const filtersActive = Boolean(term || status !== "all" || institution || level || semester);
  const extraCount = [institution, level, semester].filter(Boolean).length;
  const clearFilters = () => { setSearch(""); setStatus("all"); setInstitution(""); setLevel(""); setSemester(""); };
  const selectStudent = (id?: string) => setParams((current) => withOperationsParam(current, "student", id), { replace: true });
  const beginCreate = () => { setFormError(""); setParams((current) => withOperationsParam(current, "add", "1"), { replace: true }); };
  const closeForm = () => {
    if (addingStudent) setParams((current) => withOperationsParam(current, "add"), { replace: true });
    setTask(null);
  };
  const purchase = (id: string, studentScope?: BrandCode) => {
    if (brand !== "all" && studentScope && brand !== studentScope) setBrand(studentScope);
    navigate(`/admin/subscriptions?startPurchase=1&purchaseStudent=${encodeURIComponent(id)}`);
  };
  const refresh = () => {
    clearAdminOperationsCache();
    void client.invalidateQueries({ queryKey: ["admin", "students"] });
  };

  const saveStudent = async (value: StudentFormValue) => {
    if (saving) return;
    setSaving(true);
    setFormError("");
    setNotice(undefined);
    try {
      if (value.kind === "edit") {
        await updateAdminStudent(value.id, value.input);
        closeForm();
        setNotice({ message: "Student profile updated.", studentId: value.id });
      } else {
        const result = await createAdminStudent(value.input);
        closeForm();
        setTask({ kind: "credentials", credentials: {
          ...result, id: result.studentProfileId, name: toEnglishStudentName(value.input.fullName), brand: value.input.brandCode, created: true,
        } });
      }
      refresh();
    } catch (cause) {
      setFormError(extractApiErrorMessage(cause, "The student profile could not be saved."));
    } finally {
      setSaving(false);
    }
  };

  const addButton = <button type="button" className="admin-v2__button is-primary" data-admin-guide-target="students-add" onClick={beginCreate}><Plus size={17} aria-hidden="true" /> Add student</button>;
  const count = (value: AdminStudentListItem["status"]) => list.data ? students.filter((student) => student.status === value).length.toLocaleString() : "—";

  return <section className="admin-v2__page ops-workspace">
    <div className="ops-metrics" data-admin-guide-target="students-metrics">
      <OperationMetric label="Total students" value={list.data ? students.length.toLocaleString() : "—"} icon={Users} />
      <OperationMetric label="Active" value={count("active")} icon={ShieldCheck} />
      <OperationMetric label="Pending" value={count("pending")} icon={Clock3} tone="amber" />
      <OperationMetric label="Suspended" value={count("suspended")} icon={UserX} tone="slate" />
    </div>

    {notice && (!selectedId || notice.studentId !== selectedId) && <OperationsNotice tone="success">{notice.message}</OperationsNotice>}
    <OperationsList title="Student directory" count={list.isLoading || searchPending ? "Loading…" : `${rows.length.toLocaleString()} ${rows.length === 1 ? "student" : "students"}`}
      actions={addButton} pagination={pagination} busy={list.isLoading || searchPending}
      filters={<>
        <div className="ops-tools" data-admin-guide-target="students-tools">
          <OperationsFilters label="Student status" value={status} options={statuses} onChange={setStatus} compactSelect />
          <div className="ops-tools__search">
            <OperationsSearch label="Search students" placeholder="Name, email, or code" value={searchText} onChange={setSearch} />
            <button type="button" className="admin-v2__button" aria-expanded={showFilters} aria-controls="ops-student-filters" onClick={() => setShowFilters((open) => !open)}><SlidersHorizontal size={15} aria-hidden="true" /> Filters{extraCount > 0 && ` (${extraCount})`}</button>
          </div>
        </div>
        <div id="ops-student-filters" hidden={!showFilters}>
          <div className="ops-filters--extra">
            <FormField label="Institution"><select value={institution} onChange={(event) => setInstitution(event.target.value)}><option value="">All institutions</option>{choices(students.map((student) => student.academicInstitution)).map((value) => <option key={value}>{value}</option>)}</select></FormField>
            <FormField label="Academic level"><select value={level} onChange={(event) => setLevel(event.target.value)}><option value="">All levels</option>{choices(students.map((student) => student.academicLevel)).map((value) => <option key={value}>{value}</option>)}</select></FormField>
            <FormField label="Semester"><select value={semester} onChange={(event) => setSemester(event.target.value)}><option value="">All semesters</option>{choices(students.map(semesterName)).map((value) => <option key={value}>{value}</option>)}</select></FormField>
            {filtersActive && <div><button type="button" className="admin-v2__button" onClick={clearFilters}>Clear filters</button></div>}
          </div>
        </div>
      </>}>
      {canDelete && <PendingAccountDeletions refreshKey={deletionRefresh} />}
      {list.isError && <div className="ops-list-message"><OperationsNotice action={<button type="button" className="admin-v2__button" onClick={() => void list.refetch()}>Retry</button>}>{extractApiErrorMessage(list.error, "The student directory could not be loaded.")}</OperationsNotice></div>}
      {!searchPending && term && searchResults.isError && <div className="ops-list-message"><OperationsNotice action={<button type="button" className="admin-v2__button" onClick={() => void searchResults.refetch()}>Retry search</button>}>Full search is unavailable. Showing matches from the directory.</OperationsNotice></div>}
      {list.isLoading || (searchPending && !visible.length) ? <p className="ops-loading" role="status">{term ? "Searching students…" : "Loading students…"}</p>
      : visible.length > 0 ? <OperationsTable title="Students" guideTarget="students-table" items={visible} itemKey={(student) => student.id} onOpen={(student) => selectStudent(student.id)} columns={[
        { label: "Student", render: (student) => <OperationIdentity name={student.displayName ?? "Unnamed student"} detail={student.emailMasked} /> },
        { label: "Brand", render: (student) => { const code = studentBrand(student); return code ? <BrandBadge brand={code} /> : "—"; } },
        { label: "Academic placement", render: (student) => <div className="ops-cell"><strong>{student.academicInstitution ?? "Unassigned"}</strong><small>{[student.academicLevel, semesterName(student)].filter(Boolean).join(" · ") || "—"}</small></div> },
        { label: "Status", render: (student) => <StatusBadge status={studentStatusLabel[student.status]} /> },
        { label: "Last active", compact: "hidden", render: (student) => student.lastSeenAt ? new Date(student.lastSeenAt).toLocaleDateString() : "Never" },
        { label: "Actions", render: (student) => <div className="ops-row-actions">
          <OperationRowAction label="View" name={student.displayName ?? "student profile"} onClick={() => selectStudent(student.id)} />
          {canDelete && <button type="button" className="admin-v2__button is-danger ops-icon-action" title="Delete account" aria-label={`Delete account for ${student.displayName ?? "student"}`} onClick={(event) => { event.stopPropagation(); setTask({ kind: "delete", id: student.id }); }}><Trash2 size={16} aria-hidden="true" /></button>}
        </div> },
      ]} /> : !list.isError && <OperationsEmpty icon={UserRound} title={filtersActive ? "No students match" : "No students yet"}
        detail={filtersActive ? "Change the search or clear the filters to see more students." : `Create a student account${brand === "all" ? "" : ` for ${brandName(brand)}`} to get started.`}
        action={filtersActive ? <button type="button" className="admin-v2__button" onClick={clearFilters}>Clear filters</button> : <button type="button" className="admin-v2__button" onClick={beginCreate}>Add first student</button>} />}
    </OperationsList>

    {selectedId && !task && <StudentDetails key={`${brand}/${selectedId}`} id={selectedId} brand={brand} canDelete={canDelete}
      summary={students.find((student) => student.id === selectedId) ?? rows.find((student) => student.id === selectedId)}
      savedNotice={notice?.studentId === selectedId ? notice.message : undefined}
      onClose={() => { if (notice?.studentId === selectedId) setNotice(undefined); selectStudent(); }} onChange={refresh} onPurchase={purchase}
      onEdit={(student) => { setFormError(""); setTask({ kind: "edit", student }); }}
      onDelete={() => setTask({ kind: "delete", id: selectedId })}
      onCredentials={(credentials) => setTask({ kind: "credentials", credentials })} />}

    {(task?.kind === "create" || task?.kind === "edit") && <OperationsDrawer title={task.kind === "create" ? "Add student" : "Edit profile"}
      subtitle={task.kind === "edit" ? task.student.displayName ?? undefined : undefined} busy={saving} onClose={closeForm}
      footer={<FormActions>
        <button type="button" className="admin-v2__button" disabled={saving} onClick={closeForm}>Cancel</button>
        <button type="submit" className="admin-v2__button is-primary" form="ops-student-form" disabled={saving}>{saving ? "Saving…" : task.kind === "create" ? "Create student" : "Save changes"}</button>
      </FormActions>}>
      <StudentForm student={task.kind === "edit" ? task.student : undefined} brand={brand} busy={saving} error={formError} onSubmit={(value) => void saveStudent(value)} />
    </OperationsDrawer>}

    {task?.kind === "credentials" && <StudentSetup credentials={task.credentials} onClose={() => setTask(null)}
      onView={() => {
        const { id, brand: studentScope } = task.credentials;
        if (brand !== "all" && studentScope && brand !== studentScope) setBrand(studentScope);
        selectStudent(id);
        setTask(null);
      }} onPurchase={() => purchase(task.credentials.id, task.credentials.brand)} />}

    {task?.kind === "delete" && <AccountDeletionDialog kind="student" profileId={task.id} onCancel={() => setTask(null)} onFinished={(_kind, result, action) => {
      if (selectedId === task.id) selectStudent();
      setTask(null);
      setDeletionRefresh((value) => value + 1);
      setNotice({ message: action === "deactivated" ? "Google-linked student account deactivated." : result === "completed" ? "Student identity deleted. Historical records were anonymized." : "Student access is disabled. Identity cleanup is pending." });
      refresh();
    }} />}
  </section>;
}

function StudentSetup({ credentials, onClose, onView, onPurchase }: {
  credentials: StudentCredentials; onClose: () => void; onView: () => void; onPurchase: () => void;
}) {
  const [feedback, setFeedback] = useState<{ message: string; copied: boolean }>();
  const copy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setFeedback({ message: `${label} copied.`, copied: true });
    } catch {
      setFeedback({ message: "Clipboard access is unavailable. Select the setup details to copy them.", copied: false });
    }
  };

  return <OperationsDrawer title={credentials.created ? "Student created" : "Setup code ready"} subtitle={credentials.name} onClose={onClose} dismissOnBackdrop={false}
    footer={<FormActions>
      <button type="button" className="admin-v2__button" onClick={onView}>View student</button>
      {credentials.created && <button type="button" className="admin-v2__button is-primary" onClick={onPurchase}><Plus size={16} aria-hidden="true" /> Start purchase</button>}
    </FormActions>}>
    <div className="ops-stack">
      <OperationsNotice tone="info">Save these details before closing and share them securely with the student. The setup code is shown once.</OperationsNotice>
      <section className="ops-section ops-stack"><h3>Setup details</h3>
        {[{ label: "Account identifier", value: credentials.accountIdentifier }, { label: "Setup code", value: credentials.setupCode }].map(({ label, value }) => <div className="ops-credential" key={label}>
          <div><span>{label}</span><code>{value}</code></div>
          <button type="button" className="admin-v2__button" aria-label={`Copy ${label.toLowerCase()}`} onClick={() => void copy(value, label)}><Copy size={15} aria-hidden="true" /> Copy</button>
        </div>)}
        <p className="ops-help">{credentials.setupExpiresAt ? `Code expires on ${new Date(credentials.setupExpiresAt).toLocaleString()}.` : "The code stays valid until the student verifies their email address."}</p>
        <div><button type="button" className="admin-v2__button" onClick={() => void copy(`Account identifier: ${credentials.accountIdentifier}\nSetup code: ${credentials.setupCode}`, "Setup details")}><Copy size={15} aria-hidden="true" /> Copy both</button></div>
      </section>
      {feedback && <OperationsNotice tone={feedback.copied ? "success" : "error"}>{feedback.message}</OperationsNotice>}
    </div>
  </OperationsDrawer>;
}
