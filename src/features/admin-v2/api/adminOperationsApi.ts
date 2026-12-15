import { extractApiErrorMessage, requireApiClient } from "../../../app/api/client";
import { getAdminStudent, listAdminStudents, type AdminStudentDetail, type AdminStudentListItem } from "./adminStudentsApi";
import type { BrandFilter } from "../types/adminV2.types";

type Envelope<T> = { ok: true; correlationId: string; data: T };
export interface AdminOverviewSnapshot {
  brand: { brandId: string; brandCode: string; brandDisplayName: string };
  counts: { pendingPaymentReviews: number; pendingRefunds: number; suspiciousSecurityEvents: number; activeSubscriptions: number; expiredSubscriptions: number; activeGrants: number; revokedGrants: number; contentAwaitingRelease: number; assessmentsAwaitingReview: number };
  recent: { auditLogs: Array<Record<string, unknown>>; adminActions: Array<Record<string, unknown>>; securityEvents: Array<Record<string, unknown>> };
}
export interface AdminSecurityEventDto {
  id: string; action: string; result: "allowed" | "denied"; targetId: string | null; reason: string | null;
  correlationId: string; createdAt: string; brandCode: string | null; actorName: string;
}
export interface AdminSecurityEventPage { items: AdminSecurityEventDto[]; pagination: { page: number; pageSize: number; totalItems: number }; }

function unwrap<T>(result: { data?: unknown; error?: unknown; response?: Response }): T {
  if (result.error) {
    const raw = result.error as { error?: { code?: unknown; correlationId?: unknown } };
    const error = new Error(extractApiErrorMessage(result.error, "The Admin request failed.")) as Error & { status?: number; code?: string; correlationId?: string };
    error.status = result.response?.status;
    if (typeof raw.error?.code === "string") error.code = raw.error.code;
    if (typeof raw.error?.correlationId === "string") error.correlationId = raw.error.correlationId;
    throw error;
  }
  const payload = result.data as Envelope<T> | undefined;
  if (!payload || !payload.data) throw new Error("The server returned an incomplete Admin response.");
  return payload.data;
}
async function request<T>(make: (api: Awaited<ReturnType<typeof requireApiClient>>) => Promise<any>): Promise<T> { return unwrap<T>(await make(await requireApiClient())); }

export async function getAdminOverview(brand: Exclude<BrandFilter, "all">) {
  return request<AdminOverviewSnapshot>((api) => api.GET("/v1/admin/overview" as never, { params: { query: { brand } } }));
}

export async function listAdminSecurityEvents(brand: BrandFilter, page = 1, pageSize = 100) {
  return request<AdminSecurityEventPage>((api) => api.GET("/v1/admin/security/events" as never, { params: { query: { brand, page, pageSize } } }));
}

/* Short-lived cache with in-flight de-duplication. Overview, Security, Students and the purchase wizard all ask for the same
   student lists; this lets them share one request. Cleared after any save (see clearAdminOperationsCache). */
const operationsCache = new Map<string, { at: number; value: Promise<unknown> }>();
function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = operationsCache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as Promise<T>;
  const value = load();
  operationsCache.set(key, { at: Date.now(), value });
  value.catch(() => { if (operationsCache.get(key)?.value === value) operationsCache.delete(key); });
  return value;
}
export function clearAdminOperationsCache() { operationsCache.clear(); }

export function listAllAdminStudents(brand: BrandFilter, search?: string): Promise<AdminStudentListItem[]> {
  if (search) return fetchAllAdminStudents(brand, search);
  return cached(`students|${brand}`, 30_000, () => fetchAllAdminStudents(brand));
}
async function fetchAllAdminStudents(brand: BrandFilter, search?: string): Promise<AdminStudentListItem[]> {
  // `all` is a UI filter, not a persisted Brand code. Sending it to the API
  // incorrectly scopes the purchase wizard to a non-existent Brand.
  const filters = { ...(brand === "all" ? {} : { brand }), search };
  const first = await listAdminStudents({ ...filters, page: 1, pageSize: 100 });
  const pages = Math.max(1, Math.ceil(first.pagination.totalItems / first.pagination.pageSize));
  const rest = await Promise.all(Array.from({ length: pages - 1 }, (_, index) => listAdminStudents({ ...filters, page: index + 2, pageSize: 100 })));
  return [...first.data, ...rest.flatMap((page) => page.data)];
}

export async function loadAdminStudentDetails(students: readonly AdminStudentListItem[], brand: BrandFilter): Promise<AdminStudentDetail[]> {
  const details: AdminStudentDetail[] = [];
  for (let start = 0; start < students.length; start += 8) {
    const chunk = students.slice(start, start + 8);
    details.push(...await Promise.all(chunk.map((student) => { const scope = brand === "all" ? student.platform?.platformCode : brand; return cached(`student|${student.id}|${scope}`, 60_000, () => getAdminStudent(student.id, scope)); })));
  }
  return details;
}

