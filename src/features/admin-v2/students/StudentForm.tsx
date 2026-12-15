import { useQuery } from "@tanstack/react-query";
import { ChevronDown, GraduationCap, UserRound } from "lucide-react";
import { useState, type FormEvent } from "react";
import { extractApiErrorMessage } from "../../../app/api/client";
import { listBrandAccess, listInstitutions } from "../api/adminAcademicApi";
import type { AdminStudentDetail, createAdminStudent } from "../api/adminStudentsApi";
import { FormField } from "../shared/AdminV2Primitives";
import { OperationsNotice } from "../shared/OperationsWorkspace";
import type { BrandFilter } from "../types/adminV2.types";
import "./students.css";

export type StudentFormValue =
  | { kind: "create"; input: Parameters<typeof createAdminStudent>[0] }
  | { kind: "edit"; id: string; input: Record<string, unknown> };

const active = (item: { status: string }) => item.status.toLowerCase() === "active";
const soleId = (items: readonly { id: string }[]) => items.length === 1 ? items[0].id : "";

export function StudentForm({ student, brand, busy, error, onSubmit }: {
  student?: AdminStudentDetail;
  brand: BrandFilter;
  busy: boolean;
  error: string;
  onSubmit: (value: StudentFormValue) => void;
}) {
  const [changePlacement, setChangePlacement] = useState(!student);
  const [brandChoice, setBrandChoice] = useState<string>();
  const [institutionChoice, setInstitutionChoice] = useState<string>();
  const [levelChoice, setLevelChoice] = useState<string>();
  const [semesterChoice, setSemesterChoice] = useState<string>();
  const [validation, setValidation] = useState("");
  const options = useQuery({
    queryKey: ["admin", "student-placement-options"],
    queryFn: async () => {
      const [brands, institutions] = await Promise.all([listBrandAccess(), listInstitutions()]);
      return { brands, institutions };
    },
    enabled: changePlacement,
    retry: false,
  });

  const brands = (options.data?.brands ?? []).filter(active);
  const defaultBrand = brands.find((item) => item.code === brand) ?? (brands.length === 1 ? brands[0] : undefined);
  const studentBrand = student?.platform?.platformCode ?? (brand === "all" ? undefined : brand);
  const brandCode = student ? studentBrand : brandChoice ?? defaultBrand?.code;
  const selectedBrand = brands.find((item) => item.code === brandCode);
  const allowedInstitutions = selectedBrand?.allowedAcademicInstitutions.filter(active) ?? [];
  const institutions = (options.data?.institutions ?? []).filter((item) => active(item)
    && (student || ["buc", "delta"].includes(item.code.toLowerCase()))
    && allowedInstitutions.some((allowed) => allowed.id === item.id));
  const initialInstitution = institutions.find((item) => student?.academicInstitutionId
    ? item.id === student.academicInstitutionId
    : [item.code, item.displayName].some((label) => label.toLowerCase() === student?.academicInstitution?.trim().toLowerCase()));
  const institutionId = institutionChoice ?? initialInstitution?.id ?? soleId(institutions);
  const institution = institutions.find((item) => item.id === institutionId);
  const levels = institution?.levels.filter(active) ?? [];
  const initialLevel = institution && institution.id === initialInstitution?.id ? levels.find((item) => student?.academicLevelId
    ? item.id === student.academicLevelId
    : item.displayTitle === student?.academicLevel) : undefined;
  const levelId = levelChoice ?? initialLevel?.id ?? soleId(levels);
  const level = levels.find((item) => item.id === levelId);
  const semesters = level?.semesters.filter(active) ?? [];
  const initialSemester = level && level.id === initialLevel?.id ? semesters.find((item) => student?.academicSemesterId
    ? item.id === student.academicSemesterId
    : item.displayTitle === (student?.academicSemester ?? student?.academicTermOrYear)) : undefined;
  const semesterId = semesterChoice ?? initialSemester?.id ?? soleId(semesters);
  const semester = semesters.find((item) => item.id === semesterId);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const fullName = String(data.get("fullName") ?? "").trim();
    const phone = String(data.get("phone") ?? "").trim();
    const studentCode = String(data.get("studentCode") ?? "").trim();
    const programLabel = String(data.get("program") ?? "").trim();
    if (!fullName) { setValidation("Enter the student's full name."); return; }
    if (changePlacement && (!institution || !level || !semester)) {
      setValidation("Choose a brand, institution, academic level, and semester.");
      return;
    }
    setValidation("");
    const identity = { fullName, ...(phone ? { phone } : {}), ...(studentCode ? { studentCode } : {}) };
    if (student) {
      onSubmit({ kind: "edit", id: student.id, input: {
        ...identity,
        expectedVersion: student.version,
        ...(changePlacement && institution && level && semester ? {
          academicInstitutionId: institution.id,
          academicLevelId: level.id,
          academicSemesterId: semester.id,
        } : {}),
      } });
      return;
    }
    const institutionCode = institution?.code.toLowerCase();
    if (!selectedBrand || !level || !semester || (institutionCode !== "buc" && institutionCode !== "delta")) return;
    onSubmit({ kind: "create", input: {
      ...identity,
      brandCode: selectedBrand.code,
      academicInstitutionCode: institutionCode,
      academicLevelNumber: level.levelNumber,
      academicSemesterNumber: semester.semesterNumber,
      ...(programLabel ? { programLabel } : {}),
    } });
  };

  let placementHint = "";
  if (options.isSuccess && !selectedBrand && (student || !brands.length)) placementHint = "There is no active brand available for this academic placement.";
  else if (selectedBrand && !institutions.length) placementHint = "This brand has no available institutions. Choose another brand or update its academic setup.";
  else if (institution && !levels.length) placementHint = "This institution has no active academic levels.";
  else if (level && !semesters.length) placementHint = "This academic level has no active semesters.";

  return <form id="ops-student-form" className="ops-stack ops-student-form" onSubmit={submit}>
    {(validation || error) && <OperationsNotice>{validation || error}</OperationsNotice>}
    <fieldset disabled={busy} className="ops-student-form__group">
      <legend><UserRound size={16} aria-hidden="true" /> Student information</legend>
      <div className="admin-v2__form">
        <FormField label="Full name" wide><input name="fullName" data-ops-autofocus required defaultValue={student?.displayName ?? ""} placeholder="Enter the student's full name" /></FormField>
      </div>
    </fieldset>

    <fieldset disabled={busy} className="ops-student-form__group">
      <legend><GraduationCap size={17} aria-hidden="true" /> Academic placement</legend>
      {!changePlacement && student ? <div className="ops-student-form__placement">
        <p className="ops-help">{[student.academicInstitution, student.academicLevel, student.academicSemester ?? student.academicTermOrYear].filter(Boolean).join(" · ") || "No placement on record"}</p>
        <button className="admin-v2__button" type="button" onClick={() => setChangePlacement(true)}>Change placement</button>
      </div> : <div className="ops-stack">
        {options.isLoading && <p className="ops-help" role="status">Loading academic options…</p>}
        {options.isError && <OperationsNotice action={<button className="admin-v2__button" type="button" onClick={() => void options.refetch()}>Retry</button>}>{extractApiErrorMessage(options.error, "Academic options could not be loaded.")}</OperationsNotice>}
        <div className="admin-v2__form">
          {!student && <FormField label="Brand">
            <select required value={selectedBrand?.code ?? ""} disabled={!brands.length} onChange={(event) => {
              setBrandChoice(event.target.value);
              setInstitutionChoice(undefined);
              setLevelChoice(undefined);
              setSemesterChoice(undefined);
              setValidation("");
            }}>
              <option value="">Select a brand</option>
              {brands.map((item) => <option key={item.id} value={item.code}>{item.name}</option>)}
            </select>
          </FormField>}
          <FormField label="Institution" wide={Boolean(student)}>
            <select required value={institutionId} disabled={!institutions.length} onChange={(event) => {
              setInstitutionChoice(event.target.value);
              setLevelChoice(undefined);
              setSemesterChoice(undefined);
              setValidation("");
            }}>
              <option value="">{selectedBrand ? "Select an institution" : "Choose a brand first"}</option>
              {institutions.map((item) => <option key={item.id} value={item.id}>{item.displayName}</option>)}
            </select>
          </FormField>
          <FormField label="Academic level">
            <select required value={levelId} disabled={!levels.length} onChange={(event) => {
              setLevelChoice(event.target.value);
              setSemesterChoice(undefined);
              setValidation("");
            }}>
              <option value="">{institution ? "Select a level" : "Choose an institution first"}</option>
              {levels.map((item) => <option key={item.id} value={item.id}>{item.displayTitle}</option>)}
            </select>
          </FormField>
          <FormField label="Semester">
            <select required value={semesterId} disabled={!semesters.length} onChange={(event) => { setSemesterChoice(event.target.value); setValidation(""); }}>
              <option value="">{level ? "Select a semester" : "Choose a level first"}</option>
              {semesters.map((item) => <option key={item.id} value={item.id}>{item.displayTitle}</option>)}
            </select>
          </FormField>
        </div>
        {placementHint && <p className="ops-help">{placementHint}</p>}
        {student && <div><button type="button" className="admin-v2__button" onClick={() => { setChangePlacement(false); setValidation(""); }}>Keep current placement</button></div>}
      </div>}
    </fieldset>

    <details className="ops-student-form__optional">
      <summary>Optional details <ChevronDown size={16} aria-hidden="true" /></summary>
      <fieldset disabled={busy} className="admin-v2__form">
        <FormField label="Phone"><input name="phone" type="tel" placeholder={student ? "Leave blank to keep it" : "+20"} autoComplete="off" /></FormField>
        <FormField label="Student code"><input name="studentCode" placeholder={student ? "Leave blank to keep it" : "Internal reference"} autoComplete="off" /></FormField>
        {!student && <FormField label="Program" wide><input name="program" placeholder="Program name" /></FormField>}
      </fieldset>
    </details>
    {!student && <p className="ops-help">After you create the account, you’ll get an account identifier and a one-time view of its setup code. The student links their email during setup.</p>}
  </form>;
}
