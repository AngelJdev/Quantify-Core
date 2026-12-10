import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";
import contract from "../../../../../packages/contracts/openapi.json";
import type {
  AssistantRequest,
  AssistantResponse,
  CheckIn,
  CheckInCommand,
  CheckInList,
  ConsentList,
  ConsentRecord,
  ContactRequest,
  ContactResponse,
  DataRightsExportResponse,
  DataRightsRequestList,
  DataRightsRequestResult,
  EvidenceRecord,
  EvidenceUpdate,
  Habit,
  HabitCreate,
  HabitList,
  HabitPatch,
  HybridAuditResponse,
  Metrics,
  NoticeList,
  ReminderList,
  ReminderUpdate,
  ReminderRule,
} from "./schema";
import type { ReadSession } from "@/features/identity/data/session";
import { abortable } from "./abort";

type Validator = (value: unknown) => boolean;
type WorkspaceProfile = Record<string, unknown>;
export type ConsentPurpose = "suggestions" | "devices";

const ajv = new Ajv2020({ strict: false });
addFormats(ajv);
ajv.addSchema({
  $id: "core",
  components: { schemas: contract.components.schemas },
});
const validators = new Map<string, Validator>();

function validate<T>(schemaName: string, value: unknown): value is T {
  let validator = validators.get(schemaName);
  if (!validator) {
    const compiled = ajv.compile<T>({
      $ref: `core#/components/schemas/${schemaName}`,
    });
    validator = compiled as Validator;
    validators.set(schemaName, validator);
  }
  return validator(value);
}

export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly kind: "http" | "network" | "timeout" | "response" | "session" | "cancelled" = "http",
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

export class ReadError extends ApiClientError {
  constructor(
    kind: ApiClientError["kind"],
    status?: number,
    code?: string,
  ) {
    super(status ?? 0, code ?? kind.toUpperCase(), kind, kind);
  }
}

export interface HabitRepository {
  habits(
    signal?: AbortSignal,
    status?: "" | Habit["status"],
    cursor?: string,
  ): Promise<HabitList>;
  createHabit(command: HabitCreate, idempotencyKey?: string): Promise<Habit>;
  patchHabit(
    habitId: string,
    version: number,
    patch: HabitPatch,
    idempotencyKey?: string,
  ): Promise<Habit>;
  recordCheckIn(
    habitId: string,
    command: CheckInCommand,
    idempotencyKey?: string,
  ): Promise<CheckIn>;
  checkIns(habitId: string, from: string, to: string): Promise<CheckIn[]>;
  metrics(habitId: string, from: string, to: string): Promise<Metrics>;
}

export interface IdentityPort {
  profile(signal?: AbortSignal): Promise<import("./schema").Profile>;
  login(): Promise<void>;
  logout(): Promise<void>;
}

export interface WorkspacePort {
  consents(signal?: AbortSignal): Promise<ConsentList>;
  setConsent(purpose: ConsentPurpose, granted: boolean): Promise<ConsentRecord>;
  reminders(signal?: AbortSignal): Promise<ReminderList>;
  saveReminder(update: ReminderUpdate): Promise<ReminderRule>;
  notices(signal?: AbortSignal): Promise<NoticeList>;
  markNoticeRead(id: string): Promise<void>;
  exportData(): Promise<DataRightsExportResponse>;
  requestDeletion(reason: string): Promise<DataRightsRequestResult>;
  dataRightsRequests(signal?: AbortSignal): Promise<DataRightsRequestList>;
  assistant(request: AssistantRequest): Promise<AssistantResponse>;
}

export function createPorts(base: string, identity: ReadSession) {
  async function request<T>(
    path: string,
    schemaName: string,
    init: RequestInit = {},
    signal?: AbortSignal,
    authenticated = true,
  ): Promise<T> {
    const generation = authenticated ? identity.generation() : 0;
    const timeout = AbortSignal.timeout(10000);
    const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
    for (let attempt = 0; attempt < (authenticated ? 2 : 1); attempt++) {
      if (combined.aborted) {
        throw new ApiClientError(0, "REQUEST_ABORTED", "La solicitud se canceló.", "cancelled");
      }
      let token: string | undefined;
      if (authenticated) {
        try {
          token = await abortable(identity.accessToken(attempt > 0), combined);
        } catch {
          if (timeout.aborted) {
            throw new ApiClientError(0, "REQUEST_TIMEOUT", "La API tardó demasiado en responder.", "timeout");
          }
          if (signal?.aborted) {
            throw new ApiClientError(0, "REQUEST_ABORTED", "La solicitud se canceló.", "cancelled");
          }
          throw new ApiClientError(401, "SESSION_REQUIRED", "La sesión de Keycloak no está disponible.", "session");
        }
      }
      if (authenticated && generation !== identity.generation()) {
        throw new ApiClientError(0, "SESSION_CHANGED", "La sesión cambió durante la solicitud.", "cancelled");
      }
      let response: Response;
      try {
        response = await fetch(`${base}${path}`, {
          ...init,
          headers: {
            Accept: "application/json",
            ...(init.body === undefined ? {} : { "Content-Type": "application/json" }),
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...init.headers,
          },
          credentials: "omit",
          cache: "no-store",
          redirect: "error",
          signal: combined,
        });
      } catch {
        if (signal?.aborted) {
          throw new ApiClientError(0, "REQUEST_ABORTED", "La solicitud se canceló.", "cancelled");
        }
        if (timeout.aborted) {
          throw new ApiClientError(0, "REQUEST_TIMEOUT", "La API tardó demasiado en responder.", "timeout");
        }
        throw new ApiClientError(0, "NETWORK_ERROR", "No se pudo conectar con la API.", "network");
      }
      if (signal?.aborted) {
        throw new ApiClientError(0, "REQUEST_ABORTED", "La solicitud se canceló.", "cancelled");
      }
      if (timeout.aborted) {
        throw new ApiClientError(0, "REQUEST_TIMEOUT", "La API tardó demasiado en responder.", "timeout");
      }
      if (authenticated && generation !== identity.generation()) {
        throw new ApiClientError(0, "SESSION_CHANGED", "La sesión cambió durante la solicitud.", "cancelled");
      }
      if (response.status === 401 && authenticated && attempt === 0) continue;
      if (!response.ok) {
        let problem: import("./schema").Problem | undefined;
        if (response.headers.get("content-type")?.includes("application/problem+json")) {
          try {
            const body: unknown = await response.json();
            if (validate<import("./schema").Problem>("Problem", body) && body.status === response.status) {
              problem = body;
            }
          } catch {
            problem = undefined;
          }
        }
        const code = problem?.code || `HTTP_${response.status}`;
        if (response.status === 401 && authenticated) {
          identity.expire();
          throw new ApiClientError(response.status, "SESSION_EXPIRED", "La sesión de Keycloak terminó.", "session");
        }
        throw new ApiClientError(response.status, code, problem?.title || `Error HTTP ${response.status}`);
      }
      if (!response.headers.get("content-type")?.includes("application/json")) {
        throw new ApiClientError(response.status, "INVALID_CONTENT_TYPE", "La API devolvió un tipo de respuesta inesperado.", "response");
      }
      let body: unknown;
      try {
        body = await response.json();
      } catch {
        throw new ApiClientError(response.status, "INVALID_JSON", "La API devolvió JSON inválido.", "response");
      }
      if (!validate<T>(schemaName, body)) {
        throw new ApiClientError(response.status, "CONTRACT_MISMATCH", `La respuesta no cumple el esquema ${schemaName}.`, "response");
      }
      return body;
    }
    if (authenticated) identity.expire();
    throw new ApiClientError(401, "SESSION_EXPIRED", "La sesión de Keycloak terminó.", "session");
  }

  const json = (method: string, body?: unknown, headers?: HeadersInit): RequestInit => ({
    method,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    ...(headers ? { headers } : {}),
  });

  return {
    async profile(signal?: AbortSignal) {
      const profile = await request<import("./schema").Profile>("/me", "Profile", { method: "GET" }, signal);
      if (profile.status !== "active") {
        throw new ApiClientError(403, "PROFILE_NOT_ACTIVE", "El perfil no está habilitado.");
      }
      return profile;
    },
    async habits(signal?: AbortSignal, status?: "" | Habit["status"], cursor?: string) {
      const query = new URLSearchParams({ limit: "20" });
      if (status) query.set("status", status);
      if (cursor) query.set("cursor", cursor);
      return request<HabitList>(`/habits?${query}`, "HabitList", { method: "GET" }, signal);
    },
    async habit(habitId: string) {
      return request<Habit>(`/habits/${encodeURIComponent(habitId)}`, "Habit", { method: "GET" });
    },
    async createHabit(
      command: HabitCreate,
      idempotencyKey: string = crypto.randomUUID(),
    ) {
      return request<Habit>("/habits", "Habit", json("POST", command, { "Idempotency-Key": idempotencyKey }));
    },
    async patchHabit(
      habitId: string,
      version: number,
      patch: HabitPatch,
      idempotencyKey: string = crypto.randomUUID(),
    ) {
      return request<Habit>(`/habits/${encodeURIComponent(habitId)}`, "Habit", json("PATCH", patch, {
        "Idempotency-Key": idempotencyKey,
        "If-Match": `"${version}"`,
      }));
    },
    async checkIns(habitId: string, from: string, to: string) {
      const query = new URLSearchParams({ from, to, limit: "100" });
      const response = await request<CheckInList>(
        `/habits/${encodeURIComponent(habitId)}/check-ins?${query}`,
        "CheckInList",
      );
      return response.items;
    },
    async recordCheckIn(
      habitId: string,
      command: CheckInCommand,
      idempotencyKey: string = crypto.randomUUID(),
    ) {
      return request<CheckIn>(`/habits/${encodeURIComponent(habitId)}/check-ins`, "CheckIn", json("POST", command, {
        "Idempotency-Key": idempotencyKey,
      }));
    },
    async metrics(habitId: string, from: string, to: string) {
      const query = new URLSearchParams({ from, to });
      return request<Metrics>(
        `/habits/${encodeURIComponent(habitId)}/metrics?${query}`,
        "Metrics",
        { method: "GET" },
      );
    },
    async extendedProfile() {
      return request<WorkspaceProfile>("/workspace/profile", "WorkspaceProfile", { method: "GET" });
    },
    async saveExtendedProfile(profile: WorkspaceProfile) {
      return request<WorkspaceProfile>("/workspace/profile", "WorkspaceProfile", json("POST", profile));
    },
    async evidence(habitId?: string) {
      const query = habitId ? `?habitId=${encodeURIComponent(habitId)}` : "";
      return request<EvidenceRecord[]>(`/workspace/evidence${query}`, "EvidenceRecordList", { method: "GET" });
    },
    async saveEvidence(evidence: EvidenceUpdate) {
      return request<EvidenceRecord>("/workspace/evidence", "EvidenceRecord", json("POST", evidence));
    },
    async audit() {
      return request<HybridAuditResponse>("/workspace/audit", "HybridAuditResponse", { method: "GET" });
    },
    async assistant(payload: AssistantRequest) {
      return request<AssistantResponse>("/workspace/ai/analyze", "AssistantResponse", json("POST", payload));
    },
    async consents(signal?: AbortSignal) {
      return request<ConsentList>("/workspace/consents", "ConsentList", { method: "GET" }, signal);
    },
    async setConsent(purpose: ConsentPurpose, granted: boolean) {
      return request<ConsentRecord>("/workspace/consents", "ConsentRecord", json("PUT", { purpose, granted }));
    },
    async reminders(signal?: AbortSignal) {
      return request<ReminderList>("/workspace/reminders", "ReminderList", { method: "GET" }, signal);
    },
    async saveReminder(update: ReminderUpdate) {
      return request<ReminderRule>("/workspace/reminders", "ReminderRule", json("PUT", update));
    },
    async notices(signal?: AbortSignal) {
      return request<NoticeList>("/workspace/notices", "NoticeList", { method: "GET" }, signal);
    },
    async markNoticeRead(id: string) {
      await request<{ ok: true }>("/workspace/notices", "NoticeReadResult", json("PUT", { id, read: true }));
    },
    async exportData() {
      return request<DataRightsExportResponse>("/workspace/data-rights/export", "DataRightsExportResponse", json("POST"));
    },
    async requestDeletion(reason: string) {
      return request<DataRightsRequestResult>("/workspace/data-rights/deletion", "DataRightsRequestResult", json("POST", { reason }));
    },
    async dataRightsRequests(signal?: AbortSignal) {
      return request<DataRightsRequestList>("/workspace/data-rights/requests", "DataRightsRequestList", { method: "GET" }, signal);
    },
    async contact(payload: ContactRequest) {
      return request<ContactResponse>("/workspace/contact", "ContactResponse", json("POST", payload), undefined, false);
    },
    async readProblem(body: unknown) {
      return validate<import("./schema").Problem>("Problem", body);
    },
  };
}

export function readErrorMessage(error: unknown) {
  if (!(error instanceof ApiClientError)) {
    return "No se pudo completar la consulta. Vuelve a intentarlo.";
  }
  if (error.kind === "session") return "Tu sesión terminó. Vuelve a acceder con Keycloak.";
  if (error.status === 403) {
    return error.code === "PROFILE_NOT_ACTIVE"
      ? "Tu perfil no está habilitado. Solicita su revisión al responsable del entorno."
      : "No tienes permiso para consultar estos datos o tu perfil no está habilitado.";
  }
  if (error.status === 404) return "El recurso solicitado no está disponible para tu cuenta.";
  if (error.status === 409) return "El recurso cambió en el servidor. Recarga la versión vigente y conserva tus cambios para reintentar.";
  if (error.status === 429) return "Se alcanzó el límite de solicitudes. Espera antes de reintentar.";
  if (error.kind === "timeout") return "La API tardó demasiado en responder. Vuelve a intentarlo.";
  if (error.kind === "network") return "No se pudo conectar con la API. Revisa la red y la configuración de CORS.";
  if (error.kind === "response") return "La API devolvió una respuesta incompatible con el contrato.";
  return `La consulta falló${error.status ? ` (HTTP ${error.status})` : ""}. Vuelve a intentarlo.`;
}

export function createReads(base: string, identity: ReadSession) {
  const api = createPorts(base, identity);
  return {
    profile: api.profile,
    habits(signal: AbortSignal, status: "" | Habit["status"] = "", cursor?: string) {
      return api.habits(signal, status, cursor);
    },
  };
}
