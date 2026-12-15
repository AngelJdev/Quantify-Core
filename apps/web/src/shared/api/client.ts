import { session, type OidcUserSession } from "@/features/identity/data/session";
import { connectionConfig } from "./config";
import { ApiClientError, createPorts, type ConsentPurpose } from "./ports";
import type {
  AssistantRequest,
  AssistantResponse,
  CheckIn,
  CheckInCommand,
  ConsentRecord,
  DataRightsExportResponse,
  DataRightsRequestList,
  DataRightsRequestResult,
  EvidenceRecord,
  EvidenceUpdate,
  Habit,
  HabitCreate,
  HabitPatch,
  HybridAuditResponse,
  Metrics,
  NoticeList,
  ReminderList,
  ReminderRule,
  ReminderUpdate,
} from "./schema";

export { ApiClientError };
export type { OidcUserSession };
export type { EvidenceRecord };

let connectedApi: ReturnType<typeof createPorts> | undefined;

function api() {
  if (!connectedApi) {
    const config = connectionConfig();
    if (!config) {
      throw new ApiClientError(0, "API_UNCONFIGURED", "La API no está configurada.", "network");
    }
    connectedApi = createPorts(config.base, session);
  }
  return connectedApi;
}

export function getBusinessDateInZone(
  timeZone = "America/Mexico_City",
  date = new Date(),
): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);
    const year = parts.find((part) => part.type === "year")?.value;
    const month = parts.find((part) => part.type === "month")?.value;
    const day = parts.find((part) => part.type === "day")?.value;
    if (year && month && day) return `${year}-${month}-${day}`;
  } catch {
    throw new Error(`Zona horaria IANA inválida: ${timeZone}`);
  }
  throw new Error("No se pudo determinar la fecha de negocio.");
}

export function addDaysToBusinessDate(
  businessDate: string,
  days: number,
): string {
  const date = new Date(`${businessDate}T12:00:00Z`);
  if (Number.isNaN(date.getTime()) || !Number.isInteger(days)) {
    throw new Error("Fecha de negocio o desplazamiento inválido.");
  }
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function nextValidRevisionDate(
  currentEffectiveFrom: string,
  currentZone: string,
  nextZone = currentZone,
): string {
  const tomorrowCurrent = addDaysToBusinessDate(
    getBusinessDateInZone(currentZone),
    1,
  );
  const tomorrowNext = addDaysToBusinessDate(
    getBusinessDateInZone(nextZone),
    1,
  );
  const afterPrior = addDaysToBusinessDate(currentEffectiveFrom, 1);
  return [tomorrowCurrent, tomorrowNext, afterPrior].sort().at(-1)!;
}

export async function resizeImageToDataUrl(
  file: File,
  maxDimension = 280,
  quality = 0.76,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("Formato de imagen no válido."));
      image.onload = () => {
        const scale = Math.min(
          1,
          maxDimension / Math.max(image.width || 1, image.height || 1),
        );
        const width = Math.max(1, Math.round(image.width * scale));
        const height = Math.max(1, Math.round(image.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d");
        if (!context) {
          reject(new Error("No se pudo procesar la imagen."));
          return;
        }
        context.drawImage(image, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export async function apiSubmitContactForm(payload: {
  name: string;
  email: string;
  subject: string;
  message: string;
}) {
  return api().contact(payload);
}

export async function apiGetExtendedProfile(): Promise<Record<string, unknown>> {
  return api().extendedProfile();
}

export async function apiProvisionProfile(timeZone?: string) {
  const resolved =
    timeZone ||
    Intl.DateTimeFormat().resolvedOptions().timeZone ||
    "America/Mexico_City";
  return api().provisionProfile(resolved);
}

export async function apiGetSocialOverview(signal?: AbortSignal) {
  return api().socialOverview(signal);
}

export async function apiUpdateSocialProfile(payload: {
  displayName?: string;
  emailLookup?: string;
  occupation?: string;
  institution?: string;
  avatarDataUrl?: string | null;
  bannerPreset?: string;
  bannerCustomUrl?: string | null;
  bio?: string;
  showcaseBadges?: Array<{ id: string; title: string; icon: string }>;
  unlockedBadges?: Array<{ id: string; title: string; icon: string }>;
  achievementsCount?: number;
  bestStreak?: number;
  xp?: number;
  xpTotal?: number;
  level?: number;
}) {
  return api().updateSocialProfile(payload);
}

export async function apiSearchSocialUsers(query: string, signal?: AbortSignal) {
  return api().searchSocialUsers(query, signal);
}

export async function apiGetSocialUserProfile(userId: string, signal?: AbortSignal) {
  return api().getSocialUserProfile(userId, signal);
}

export async function apiSendFriendRequest(payload: {
  targetId?: string;
  friendCode?: string;
  query?: string;
}) {
  return api().sendFriendRequest(payload);
}

export async function apiRespondFriendRequest(
  requestId: string,
  action: "accept" | "decline" | "cancel",
) {
  return api().respondFriendRequest(requestId, action);
}

export async function apiRemoveFriend(friendId: string) {
  return api().removeFriend(friendId);
}

export async function apiGetHabitSharing(signal?: AbortSignal) {
  return api().getHabitSharing(signal);
}

export async function apiSetHabitSharing(habitId: string, shared: boolean) {
  return api().setHabitSharing(habitId, shared);
}

export async function apiCreateSocialChallenge(payload: {
  title: string;
  description?: string;
  habitName: string;
  targetValue: number;
  unit: string;
  durationDays: number;
  inviteeIds: string[];
}) {
  return api().createSocialChallenge(payload);
}

export async function apiRespondSocialChallenge(
  challengeId: string,
  action: "accept" | "decline",
) {
  return api().respondSocialChallenge(challengeId, action);
}

export async function apiRecordSocialChallengeProgress(
  challengeId: string,
  value: number,
  businessDate?: string,
) {
  return api().recordSocialChallengeProgress(challengeId, value, businessDate);
}

export async function apiPublishSocialFeedPost(payload: {
  kind?: "checkin" | "streak" | "achievement" | "challenge_created" | "challenge_won" | "challenge_progress";
  title: string;
  body?: string;
  habitName?: string | null;
  metricLabel?: string | null;
  imageDataUrl?: string | null;
}) {
  return api().publishSocialFeedPost(payload);
}

export async function apiToggleSocialReaction(
  postId: string,
  emoji: "fire" | "clap" | "trophy" | "muscle",
) {
  return api().toggleSocialReaction(postId, emoji);
}

export async function apiAddSocialComment(postId: string, body: string) {
  return api().addSocialComment(postId, body);
}

export async function apiSendSocialNudge(payload: {
  recipientId: string;
  challengeId?: string | null;
  message?: string;
}) {
  return api().sendSocialNudge(payload);
}

export async function apiSaveExtendedProfile(
  payload: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  return api().saveExtendedProfile(payload);
}

export async function apiListEvidence(habitId?: string): Promise<EvidenceRecord[]> {
  return api().evidence(habitId);
}

export async function apiSaveEvidence(payload: EvidenceUpdate): Promise<EvidenceRecord> {
  return api().saveEvidence(payload);
}

export async function apiGetHybridAudit(): Promise<HybridAuditResponse> {
  return api().audit();
}

export async function apiRunGeminiAi(payload: AssistantRequest): Promise<AssistantResponse> {
  return api().assistant(payload);
}

export async function apiGetProfile() {
  return api().profile();
}

export async function apiGetHabit(habitId: string): Promise<Habit> {
  return api().habit(habitId);
}

export async function apiListHabits(): Promise<Habit[]> {
  const items: Habit[] = [];
  let cursor: string | undefined;
  do {
    const page = await api().habits(undefined, undefined, cursor);
    items.push(...page.items);
    cursor = page.nextCursor ?? undefined;
  } while (cursor);
  return items;
}

export async function apiCreateHabit(
  command: HabitCreate,
  idempotencyKey?: string,
): Promise<Habit> {
  return api().createHabit(command, idempotencyKey);
}

export async function apiPatchHabit(
  habitId: string,
  version: number,
  patch: HabitPatch,
  idempotencyKey?: string,
): Promise<Habit> {
  return api().patchHabit(habitId, version, patch, idempotencyKey);
}

export async function apiListCheckIns(
  habitId: string,
  from: string,
  to: string,
): Promise<CheckIn[]> {
  return api().checkIns(habitId, from, to);
}

export async function apiRecordCheckIn(
  habitId: string,
  command: CheckInCommand,
  idempotencyKey?: string,
): Promise<CheckIn> {
  return api().recordCheckIn(habitId, command, idempotencyKey);
}

export async function apiGetHabitMetrics(
  habitId: string,
  from: string,
  to: string,
): Promise<Metrics> {
  return api().metrics(habitId, from, to);
}

export async function apiGetConsents(signal?: AbortSignal) {
  return api().consents(signal);
}

export async function apiSetConsent(purpose: ConsentPurpose, granted: boolean): Promise<ConsentRecord> {
  return api().setConsent(purpose, granted);
}

export async function apiGetReminders(signal?: AbortSignal): Promise<ReminderList> {
  return api().reminders(signal);
}

export async function apiSaveReminder(update: ReminderUpdate): Promise<ReminderRule> {
  return api().saveReminder(update);
}

export async function apiGetNotices(signal?: AbortSignal): Promise<NoticeList> {
  return api().notices(signal);
}

export async function apiMarkNoticeRead(id: string): Promise<void> {
  return api().markNoticeRead(id);
}

export async function apiExportData(): Promise<DataRightsExportResponse> {
  return api().exportData();
}

export async function apiRequestDataDeletion(reason: string): Promise<DataRightsRequestResult> {
  return api().requestDeletion(reason);
}

export async function apiListDataRightsRequests(signal?: AbortSignal): Promise<DataRightsRequestList> {
  return api().dataRightsRequests(signal);
}
