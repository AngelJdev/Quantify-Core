import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  DemoHabit,
  HabitDraft,
  HabitView,
} from "@/features/habits/data/model";
import {
  getHabitSlug,
  toHabitView,
  validateDraft,
} from "@/features/habits/data/model";
import {
  FIXTURE_DATE,
  fixtureHabits,
  fixtureProfile,
} from "@/shared/fixtures/demo";
import type { IconName } from "@/shared/ui/Icon";
import type { Metrics, SocialNudgeRecord } from "@/shared/api/schema";
import { evaluateAllAchievements } from "@/features/achievements/data/achievements";
import {
  addDaysToBusinessDate,
  apiCreateHabit,
  apiGetExtendedProfile,
  apiGetHabit,
  apiGetHabitMetrics,
  apiGetProfile,
  apiGetSocialOverview,
  apiListCheckIns,
  apiListEvidence,
  apiListHabits,
  apiPatchHabit,
  apiProvisionProfile,
  apiRecordCheckIn,
  apiSaveEvidence,
  apiSaveExtendedProfile,
  apiSetHabitSharing,
  apiUpdateSocialProfile,
  getBusinessDateInZone,
  nextValidRevisionDate,
  type EvidenceRecord,
} from "@/shared/api/client";
import { session, type OidcUserSession } from "@/features/identity/data/session";
import { checkinOutbox, checkinStore, QueuedCheckIn } from "./pwa/checkinOutbox";
import { registerBackgroundSync } from "./pwa/offlineDb";
import { ApiClientError } from "@/shared/api/ports";

export type DemoEntry = {
  habitId: string;
  name: string;
  value: number;
  unit: string;
  date: string;
  version?: number;
  progressStatus?: "zero" | "partial" | "completed";
  note?: string;
  mood?: string;
  energyLevel?: number;
  imageDataUrl?: string;
};

export type LinkedDevice = {
  id: string;
  name: string;
  model: string;
  linkedAt: string;
  status: "connected" | "paused";
};

export type ProfileState = {
  displayName: string;
  timeZone: string;
  id?: string;
  email?: string;
  roles?: Array<"user" | "admin">;
  status?: "active" | "suspended";
  avatarDataUrl?: string;
  bio?: string;
  occupation?: string;
  institution?: string;
  phone?: string;
  accentColor?: "blue" | "emerald" | "cyan" | "violet" | "amber";
  density?: "comfortable" | "compact";
  fontSize?: "normal" | "large";
  geminiApiKey?: string;
  bannerPreset?: string;
  bannerCustomUrl?: string;
  showcaseBadges?: Array<{ id: string; title: string; icon: string }>;
  friendCode?: string;
  bestStreak?: number;
};

export type DemoState = {
  habits: DemoHabit[];
  entries: DemoEntry[];
  evidenceList?: EvidenceRecord[];
  profile: ProfileState;
  read: boolean;
  readNoticeIds?: string[];
  consent: { suggestions: boolean; devices: boolean };
  devices?: LinkedDevice[];
  session?: OidcUserSession | null;
  metricsByHabit?: Record<string, Metrics>;
  syncing?: boolean;
  syncError?: string | null;
};

export type DemoAction =
  | { type: "save"; id: string; draft: HabitDraft }
  | { type: "upsert-server-habit"; habit: DemoHabit }
  | { type: "status"; id: string; status: HabitView["status"] }
  | {
      type: "progress";
      id: string;
      value: number;
      date: string;
      version?: number;
      progressStatus?: "zero" | "partial" | "completed";
      note?: string;
      mood?: string;
      energyLevel?: number;
      imageDataUrl?: string;
    }
  | { type: "add-evidence"; evidence: EvidenceRecord }
  | { type: "read"; noticeId?: string }
  | { type: "profile"; profile: ProfileState }
  | { type: "consent"; consent: DemoState["consent"] }
  | { type: "device-add"; device: LinkedDevice }
  | { type: "device-toggle"; id: string }
  | { type: "device-remove"; id: string }
  | {
      type: "hydrate-backend";
      session: OidcUserSession;
      profile: ProfileState;
      habits: DemoHabit[];
      entries: DemoEntry[];
      evidenceList: EvidenceRecord[];
      metricsByHabit: Record<string, Metrics>;
    }
  | { type: "set-habit-metrics"; habitId: string; metrics: Metrics }
  | { type: "sync-state"; syncing: boolean; error?: string | null }
  | { type: "logout" };

const HABIT_UI_STORAGE_KEY = "qc_habit_ui_meta_v1";

type StoredUiMeta = Record<
  string,
  {
    detail: string;
    intention: string;
    color: HabitView["color"];
    icon: IconName;
  }
>;

function readUiMeta(): StoredUiMeta {
  try {
    const raw = localStorage.getItem(HABIT_UI_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredUiMeta) : {};
  } catch {
    return {};
  }
}

function writeUiMeta(
  id: string,
  meta: {
    detail: string;
    intention: string;
    color: HabitView["color"];
    icon: IconName;
  },
) {
  try {
    const current = readUiMeta();
    current[id] = meta;
    localStorage.setItem(HABIT_UI_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // ignore storage errors
  }
}

function inferHabitIcon(unit: string, name: string): IconName {
  const lower = `${name} ${unit}`.toLocaleLowerCase("es");
  if (
    lower.includes("leer") ||
    lower.includes("página") ||
    lower.includes("libro")
  )
    return "lectura";
  if (
    lower.includes("caminar") ||
    lower.includes("paso") ||
    lower.includes("correr") ||
    lower.includes("ejercicio") ||
    lower.includes("km")
  )
    return "movimiento";
  if (
    lower.includes("dormir") ||
    lower.includes("descanso") ||
    lower.includes("pausa") ||
    lower.includes("meditar")
  )
    return "descanso";
  return "habitos";
}

const COLORS: HabitView["color"][] = ["blue", "cyan", "emerald"];

export function initialDemoState(): DemoState {
  return {
    habits: structuredClone(fixtureHabits),
    entries: [],
    evidenceList: [],
    profile: { ...fixtureProfile },
    read: false,
    readNoticeIds: [],
    consent: { suggestions: true, devices: false },
    devices: [],
    session: null,
    metricsByHabit: {},
    syncing: false,
    syncError: null,
  };
}

export function demoReducer(state: DemoState, action: DemoAction): DemoState {
  if (action.type === "read") {
    if (action.noticeId) {
      const nextIds = Array.from(
        new Set([...(state.readNoticeIds ?? []), action.noticeId]),
      );
      return {
        ...state,
        readNoticeIds: nextIds,
        read: nextIds.length >= 2 ? true : state.read,
      };
    }
    return { ...state, read: true };
  }
  if (action.type === "profile")
    return { ...state, profile: { ...state.profile, ...action.profile } };
  if (action.type === "consent") return { ...state, consent: action.consent };
  if (action.type === "add-evidence")
    return {
      ...state,
      evidenceList: [action.evidence, ...(state.evidenceList ?? [])],
    };
  if (action.type === "device-add")
    return {
      ...state,
      devices: [...(state.devices ?? []), action.device],
    };
  if (action.type === "device-toggle")
    return {
      ...state,
      devices: (state.devices ?? []).map((d) =>
        d.id === action.id
          ? {
              ...d,
              status: d.status === "connected" ? "paused" : "connected",
            }
          : d,
      ),
    };
  if (action.type === "device-remove")
    return {
      ...state,
      devices: (state.devices ?? []).filter((d) => d.id !== action.id),
    };
  if (action.type === "hydrate-backend")
    return {
      ...state,
      session: action.session,
      profile: action.profile,
      habits: action.habits,
      entries: action.entries,
      evidenceList: action.evidenceList,
      metricsByHabit: action.metricsByHabit,
      syncing: false,
      syncError: null,
    };
  if (action.type === "set-habit-metrics")
    return {
      ...state,
      metricsByHabit: {
        ...(state.metricsByHabit ?? {}),
        [action.habitId]: action.metrics,
      },
    };
  if (action.type === "sync-state")
    return {
      ...state,
      syncing: action.syncing,
      syncError: action.error ?? null,
    };
  if (action.type === "logout") return initialDemoState();
  if (action.type === "upsert-server-habit") {
    const existing = state.habits.some(
      (h) => h.resource.id === action.habit.resource.id,
    );
    return {
      ...state,
      habits: existing
        ? state.habits.map((h) =>
            h.resource.id === action.habit.resource.id ? action.habit : h,
          )
        : [...state.habits, action.habit],
    };
  }
  if (action.type === "save") {
    if (Object.keys(validateDraft(action.draft)).length) return state;
    const existing = state.habits.find((h) => h.resource.id === action.id);
    if (existing?.resource.status === "archived") return state;
    const stamp = new Date().toISOString();
    const { detail, intention, color, icon } = action.draft;
    const habit: DemoHabit = {
      detail,
      intention,
      color,
      icon,
      value: existing?.value ?? 0,
      resource: {
        ...action.draft.dto,
        id: action.id,
        status: existing?.resource.status ?? "active",
        version: (existing?.resource.version ?? 0) + 1,
        createdAt: existing?.resource.createdAt ?? stamp,
        updatedAt: stamp,
      },
    };
    return {
      ...state,
      habits: existing
        ? state.habits.map((h) => (h.resource.id === action.id ? habit : h))
        : [...state.habits, habit],
    };
  }
  if (action.type === "status")
    return {
      ...state,
      habits: state.habits.map((h) =>
        h.resource.id === action.id && h.resource.status !== "archived"
          ? { ...h, resource: { ...h.resource, status: action.status } }
          : h,
      ),
    };
  const habit = state.habits.find((h) => h.resource.id === action.id);
  if (
    !habit ||
    habit.resource.status !== "active" ||
    !Number.isFinite(action.value) ||
    action.value < 0
  )
    return state;
  const target = habit.resource.targetValue;
  const computedStatus: DemoEntry["progressStatus"] =
    action.progressStatus ??
    (action.value <= 0
      ? "zero"
      : action.value >= target
        ? "completed"
        : "partial");
  const prevEntry = state.entries.find(
    (e) => e.habitId === action.id && e.date === action.date,
  );
  const entry: DemoEntry = {
    habitId: action.id,
    name: habit.resource.name,
    value: action.value,
    unit: habit.resource.unit,
    date: action.date,
    version: action.version ?? (prevEntry?.version ?? 0) + 1,
    progressStatus: computedStatus,
    note: action.note ?? prevEntry?.note,
    mood: action.mood ?? prevEntry?.mood,
    energyLevel: action.energyLevel ?? prevEntry?.energyLevel,
    imageDataUrl: action.imageDataUrl ?? prevEntry?.imageDataUrl,
  };
  return {
    ...state,
    habits: state.habits.map((h) =>
      h.resource.id === action.id ? { ...h, value: action.value } : h,
    ),
    entries: [
      ...state.entries.filter(
        (e) => e.habitId !== action.id || e.date !== action.date,
      ),
      entry,
    ],
  };
}

type DemoContextValue = {
  demonstration: boolean;
  beginDemonstration: () => void;
  state: DemoState;
  dispatch: React.Dispatch<DemoAction>;
  syncWithBackend: (session: OidcUserSession) => Promise<void>;
  saveHabit: (
    id: string | undefined,
    draft: HabitDraft,
    idempotencyKey?: string,
  ) => Promise<string>;
  changeHabitStatus: (
    habit: HabitView,
    nextStatus: HabitView["status"],
  ) => Promise<void>;
  recordHabitProgress: (
    habit: HabitView,
    value: number,
    date?: string,
    correctionReason?: string,
    extraEvidence?: {
      note?: string;
      mood?: string;
      energyLevel?: number;
      imageDataUrl?: string;
    },
    idempotencyKey?: string,
    allowDeferred?: boolean,
  ) => Promise<void>;
  reloadHabit: (habitId: string, businessDate?: string) => Promise<void>;
  updateProfilePreferences: (nextProfile: Partial<ProfileState>) => Promise<void>;
  endSession: () => Promise<void>;
  sharedHabitIds: string[];
  socialPendingCount: number;
  unreadNudgesCount: number;
  activeNudgeAlert: SocialNudgeRecord | null;
  dismissNudgeAlert: (markAllSeen?: boolean) => void;
  setHabitShared: (habitId: string, shared: boolean) => Promise<void>;
  refreshSocialBadge: () => Promise<void>;
};

const DemoContext = createContext<DemoContextValue | null>(null);

const ACCENT_HEX: Record<NonNullable<ProfileState["accentColor"]>, string> = {
  blue: "#275BC0",
  emerald: "#10B981",
  cyan: "#0EA5E9",
  violet: "#7C3AED",
  amber: "#D97706",
};

export function DemoProvider({ children }: { children: ReactNode }) {
  const [demonstration, setDemonstration] = useState(() => {
    try { return sessionStorage.getItem("qc_demo_mode") === "explicit"; }
    catch { return false; }
  });
  const beginDemonstration = useCallback(() => {
    if (session.snapshot() === "authenticated") return;
    try { sessionStorage.setItem("qc_demo_mode", "explicit"); } catch { /* tab only */ }
    setDemonstration(true);
  }, []);
  const [state, dispatch] = useReducer(
    demoReducer,
    undefined,
    initialDemoState,
  );
  const syncedGeneration = useRef(-1);
  const hadAuthenticatedSession = useRef(false);
  const [sharedHabitIds, setSharedHabitIds] = useState<string[]>([]);
  const [socialPendingCount, setSocialPendingCount] = useState(0);
  const [unreadNudgesCount, setUnreadNudgesCount] = useState(0);
  const [activeNudgeAlert, setActiveNudgeAlert] =
    useState<SocialNudgeRecord | null>(null);
  const latestIncomingNudgesRef = useRef<SocialNudgeRecord[]>([]);

  const readSeenNudgeIds = useCallback((profileId?: string): Set<string> => {
    if (!profileId) return new Set();
    try {
      const raw = localStorage.getItem(`qc_seen_nudges_${profileId}`);
      return raw ? new Set(JSON.parse(raw) as string[]) : new Set();
    } catch {
      return new Set();
    }
  }, []);

  const writeSeenNudgeIds = useCallback((profileId: string, ids: Set<string>) => {
    try {
      localStorage.setItem(
        `qc_seen_nudges_${profileId}`,
        JSON.stringify(Array.from(ids).slice(-100)),
      );
    } catch {
      // ignore storage errors
    }
  }, []);

  const processOverviewAlerts = useCallback(
    (
      profileId: string,
      incomingRequestsLen: number,
      invitedChallengesLen: number,
      nudges: SocialNudgeRecord[],
    ) => {
      const incomingNudges = nudges.filter((n) => n.recipientId === profileId);
      latestIncomingNudgesRef.current = incomingNudges;
      const seen = readSeenNudgeIds(profileId);
      const unseen = incomingNudges.filter((n) => !seen.has(n.id));
      setUnreadNudgesCount(unseen.length);
      if (unseen.length > 0) {
        setActiveNudgeAlert((prev) =>
          prev && unseen.some((u) => u.id === prev.id) ? prev : unseen[0],
        );
      } else {
        setActiveNudgeAlert(null);
      }
      setSocialPendingCount(
        incomingRequestsLen + invitedChallengesLen + unseen.length,
      );
    },
    [readSeenNudgeIds],
  );

  const dismissNudgeAlert = useCallback(
    (markAllSeen = false) => {
      const profileId = state.profile.id;
      if (!profileId) {
        setActiveNudgeAlert(null);
        return;
      }
      const seen = readSeenNudgeIds(profileId);
      if (markAllSeen) {
        for (const n of latestIncomingNudgesRef.current) seen.add(n.id);
      } else if (activeNudgeAlert) {
        seen.add(activeNudgeAlert.id);
      }
      writeSeenNudgeIds(profileId, seen);
      const remaining = latestIncomingNudgesRef.current.filter(
        (n) => !seen.has(n.id),
      );
      setUnreadNudgesCount(remaining.length);
      setActiveNudgeAlert(remaining[0] ?? null);
      setSocialPendingCount((prev) =>
        Math.max(0, prev - (markAllSeen ? unreadNudgesCount : 1)),
      );
    },
    [
      state.profile.id,
      activeNudgeAlert,
      unreadNudgesCount,
      readSeenNudgeIds,
      writeSeenNudgeIds,
    ],
  );

  useEffect(() => {
    const root = document.documentElement;
    if (state.profile.accentColor && ACCENT_HEX[state.profile.accentColor]) {
      root.style.setProperty(
        "--qc-action",
        ACCENT_HEX[state.profile.accentColor],
      );
    } else {
      root.style.removeProperty("--qc-action");
    }
    root.dataset.qcDensity = state.profile.density || "comfortable";
    root.dataset.qcFont = state.profile.fontSize || "normal";
  }, [
    state.profile.accentColor,
    state.profile.density,
    state.profile.fontSize,
  ]);

  const syncWithBackend = useCallback(async (session: OidcUserSession) => {
    dispatch({ type: "sync-state", syncing: true, error: null });
    try {
      let apiProfile;
      try {
        apiProfile = await apiGetProfile();
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 403) {
          apiProfile = await apiProvisionProfile();
        } else {
          throw err;
        }
      }

      const [initialHabits, extProfile, evidenceList, initialSocialOverview] =
        await Promise.all([
          apiListHabits(),
          apiGetExtendedProfile(),
          apiListEvidence(),
          apiGetSocialOverview().catch(() => null),
        ]);

      const rawExtName =
        typeof extProfile.displayName === "string"
          ? extProfile.displayName.trim()
          : "";
      const resolvedDisplayName =
        rawExtName && rawExtName !== "Usuario Quantify"
          ? rawExtName
          : session.displayName || rawExtName || "Usuario Quantify";
      const resolvedEmail = String(extProfile.email || session.email || "").trim();

      let socialOverview = initialSocialOverview;

      const apiHabits = initialHabits;

      const uiMeta = readUiMeta();
      const entries: DemoEntry[] = [];
      const metricsByHabit: Record<string, Metrics> = {};
      const evidenceByHabitDate = new Map<string, EvidenceRecord>();
      for (const ev of evidenceList) {
        evidenceByHabitDate.set(`${ev.habitId}:${ev.businessDate}`, ev);
      }

      const demoHabits: DemoHabit[] =
        apiHabits.length > 0
          ? await Promise.all(
              apiHabits.map(async (resource, idx) => {
                const today = getBusinessDateInZone(resource.timeZone);
                const from30 = addDaysToBusinessDate(today, -29);
                const from7 = addDaysToBusinessDate(today, -6);
                const [habitCheckIns, metrics] = await Promise.all([
                  apiListCheckIns(resource.id, from30, today),
                  apiGetHabitMetrics(resource.id, from7, today),
                ]);
                metricsByHabit[resource.id] = metrics;
                for (const ci of habitCheckIns) {
                  const ev = evidenceByHabitDate.get(
                    `${resource.id}:${ci.businessDate}`,
                  );
                  entries.push({
                    habitId: resource.id,
                    name: resource.name,
                    value: ci.value,
                    unit: resource.unit,
                    date: ci.businessDate,
                    version: ci.version,
                    progressStatus: ci.progressStatus,
                    note: ev?.note,
                    mood: ev?.mood,
                    energyLevel: ev?.energyLevel,
                    imageDataUrl: ev?.imageDataUrl ?? undefined,
                  });
                }
                const todayCheckIn = habitCheckIns.find(
                  (c) => c.businessDate === today,
                );
                const meta = uiMeta[resource.id];
                return {
                  resource,
                  detail: meta?.detail || "Por la mañana",
                  intention:
                    meta?.intention ||
                    "Sostener constancia diaria con equilibrio y evidencia.",
                  color: meta?.color || COLORS[idx % COLORS.length],
                  icon:
                    meta?.icon || inferHabitIcon(resource.unit, resource.name),
                  value: todayCheckIn?.value ?? 0,
                };
              }),
            )
          : [];

      entries.sort((a, b) => b.date.localeCompare(a.date));

      const computedBestStreak = Object.values(metricsByHabit).reduce(
        (max, m) => Math.max(max, m.longestStreak ?? 0),
        0,
      );

      const baseHydratedProfile: ProfileState = {
        id: apiProfile.id,
        displayName: resolvedDisplayName,
        email: resolvedEmail,
        timeZone: apiProfile.timeZone || "America/Mexico_City",
        roles: apiProfile.roles,
        status: apiProfile.status,
        avatarDataUrl:
          typeof extProfile.avatarDataUrl === "string" && extProfile.avatarDataUrl
            ? extProfile.avatarDataUrl
            : socialOverview?.profile.avatarDataUrl || undefined,
        bio:
          typeof extProfile.bio === "string" && extProfile.bio
            ? extProfile.bio
            : socialOverview?.profile.bio ||
              "Construyendo hábitos sostenibles con evidencia e IA.",
        occupation:
          typeof extProfile.occupation === "string"
            ? extProfile.occupation
            : socialOverview?.profile.occupation ||
              "Ingeniería en Desarrollo y Gestión de Software",
        institution:
          typeof extProfile.institution === "string"
            ? extProfile.institution
            : socialOverview?.profile.institution ||
              "Universidad Tecnológica de Xicotepec de Juárez",
        phone: typeof extProfile.phone === "string" ? extProfile.phone : "",
        accentColor:
          (extProfile.accentColor as ProfileState["accentColor"]) || "blue",
        density:
          (extProfile.density as ProfileState["density"]) || "comfortable",
        fontSize:
          (extProfile.fontSize as ProfileState["fontSize"]) || "normal",
        bannerPreset:
          typeof extProfile.bannerPreset === "string" && extProfile.bannerPreset
            ? extProfile.bannerPreset
            : socialOverview?.profile.bannerPreset || "aurora-obsidian",
        bannerCustomUrl:
          typeof extProfile.bannerCustomUrl === "string" &&
          extProfile.bannerCustomUrl
            ? extProfile.bannerCustomUrl
            : socialOverview?.profile.bannerCustomUrl || undefined,
        showcaseBadges:
          Array.isArray(extProfile.showcaseBadges) &&
          extProfile.showcaseBadges.length > 0
            ? (extProfile.showcaseBadges as ProfileState["showcaseBadges"])
            : socialOverview?.profile.showcaseBadges || [],
        friendCode: socialOverview?.profile.friendCode,
        bestStreak: Math.max(
          computedBestStreak,
          socialOverview?.profile.bestStreak ?? 0,
        ),
      };

      const hydratedStatePreview: DemoState = {
        ...initialDemoState(),
        session,
        profile: baseHydratedProfile,
        habits: demoHabits,
        entries,
        evidenceList,
        metricsByHabit,
      };
      const achSummary = evaluateAllAchievements(
        hydratedStatePreview,
        demoHabits.map(toHabitView),
      );
      const unlockedBadges = achSummary.items
        .filter((a) => a.unlocked)
        .map((a) => ({ id: a.id, title: a.title, icon: a.iconSymbol }));
      const effectiveShowcase =
        baseHydratedProfile.showcaseBadges &&
        baseHydratedProfile.showcaseBadges.length > 0
          ? baseHydratedProfile.showcaseBadges
          : unlockedBadges.slice(0, 4);
      baseHydratedProfile.showcaseBadges = effectiveShowcase;

      await apiUpdateSocialProfile({
        displayName: baseHydratedProfile.displayName,
        emailLookup: resolvedEmail,
        occupation: baseHydratedProfile.occupation,
        institution: baseHydratedProfile.institution,
        avatarDataUrl: baseHydratedProfile.avatarDataUrl ?? null,
        bio: baseHydratedProfile.bio,
        bannerPreset: baseHydratedProfile.bannerPreset,
        bannerCustomUrl: baseHydratedProfile.bannerCustomUrl ?? null,
        showcaseBadges: effectiveShowcase,
        unlockedBadges,
        level: achSummary.level,
        xp: achSummary.totalPoints,
        achievementsCount: achSummary.unlockedCount,
        bestStreak: baseHydratedProfile.bestStreak ?? 0,
      })
        .then((updatedCard) => {
          baseHydratedProfile.friendCode = updatedCard.friendCode;
          baseHydratedProfile.bestStreak = updatedCard.bestStreak;
          if (socialOverview) {
            socialOverview = { ...socialOverview, profile: updatedCard };
          }
        })
        .catch(() => {});

      if (socialOverview) {
        setSharedHabitIds(socialOverview.sharedHabitIds);
        processOverviewAlerts(
          apiProfile.id,
          socialOverview.incomingRequests.length,
          socialOverview.challenges.filter((c) => c.myStatus === "invited")
            .length,
          socialOverview.nudges,
        );
      } else {
        setSharedHabitIds([]);
        setSocialPendingCount(0);
        setUnreadNudgesCount(0);
        setActiveNudgeAlert(null);
      }

      dispatch({
        type: "hydrate-backend",
        session,
        profile: baseHydratedProfile,
        habits: demoHabits,
        entries,
        evidenceList,
        metricsByHabit,
      });
    } catch (error) {
      dispatch({
        type: "sync-state",
        syncing: false,
        error:
          error instanceof Error
            ? error.message
            : "No se pudo sincronizar con el backend.",
      });
    }
  }, [processOverviewAlerts]);

  useEffect(() => {
    const synchronizeIdentity = () => {
      if (session.snapshot() === "authenticated") {
        setDemonstration(false);
        try { sessionStorage.removeItem("qc_demo_mode"); } catch { /* tab only */ }
        const identity = session.identity();
        const generation = session.generation();
        hadAuthenticatedSession.current = true;
        if (identity && generation !== syncedGeneration.current) {
            syncedGeneration.current = generation;
            void syncWithBackend(identity);
        }
      } else if (hadAuthenticatedSession.current) {
        hadAuthenticatedSession.current = false;
        syncedGeneration.current = -1;
        setSharedHabitIds([]);
        setSocialPendingCount(0);
        setUnreadNudgesCount(0);
        setActiveNudgeAlert(null);
        dispatch({ type: "logout" });
      }
    };
    const unsubscribe = session.subscribe(synchronizeIdentity);
    void session.initialize().then(synchronizeIdentity);
    synchronizeIdentity();
    return unsubscribe;
  }, [syncWithBackend]);

  const saveHabit = useCallback(
    async (
      existingId: string | undefined,
      draft: HabitDraft,
      idempotencyKey?: string,
    ): Promise<string> => {
      const normalizedDraft: HabitDraft = {
        ...draft,
        dto: { ...draft.dto, name: draft.dto.name.trim() },
      };
      if (!state.session) {
        const localId = existingId ?? crypto.randomUUID();
        dispatch({ type: "save", id: localId, draft: normalizedDraft });
        if (normalizedDraft.sharedWithFriends !== undefined) {
          setSharedHabitIds((prev) =>
            normalizedDraft.sharedWithFriends
              ? Array.from(new Set([...prev, localId]))
              : prev.filter((id) => id !== localId),
          );
        }
        return getHabitSlug({
          id: localId,
          name: normalizedDraft.dto.name,
        });
      }

      const existing = existingId
        ? state.habits.find((h) => h.resource.id === existingId)
        : undefined;

      if (!existing) {
        const today = getBusinessDateInZone(normalizedDraft.dto.timeZone);
        const created = await apiCreateHabit({
          name: normalizedDraft.dto.name,
          targetValue: normalizedDraft.dto.targetValue,
          unit: normalizedDraft.dto.unit,
          timeZone: normalizedDraft.dto.timeZone,
          schedule: {
            weekdays: normalizedDraft.dto.schedule.weekdays,
            effectiveFrom: today,
          },
        }, idempotencyKey);
        writeUiMeta(created.id, {
          detail: normalizedDraft.detail,
          intention: normalizedDraft.intention,
          color: normalizedDraft.color,
          icon: normalizedDraft.icon,
        });
        dispatch({
          type: "upsert-server-habit",
          habit: {
            resource: created,
            detail: normalizedDraft.detail,
            intention: normalizedDraft.intention,
            color: normalizedDraft.color,
            icon: normalizedDraft.icon,
            value: 0,
          },
        });
        if (normalizedDraft.sharedWithFriends === true) {
          try {
            const sharing = await apiSetHabitSharing(created.id, true);
            setSharedHabitIds(sharing.sharedHabitIds);
          } catch {
            // privacy preference remains non-blocking
          }
        }
        return getHabitSlug({
          id: created.id,
          name: normalizedDraft.dto.name,
        });
      } else {
        const nextEffective = nextValidRevisionDate(
          existing.resource.schedule.effectiveFrom,
          existing.resource.timeZone,
          normalizedDraft.dto.timeZone,
        );
        const updated = await apiPatchHabit(
          existing.resource.id,
          existing.resource.version,
          {
            name: normalizedDraft.dto.name,
            targetValue: normalizedDraft.dto.targetValue,
            unit: normalizedDraft.dto.unit,
            timeZone: normalizedDraft.dto.timeZone,
            schedule: {
              weekdays: normalizedDraft.dto.schedule.weekdays,
              effectiveFrom: nextEffective,
            },
          },
          idempotencyKey,
        );
        writeUiMeta(updated.id, {
          detail: normalizedDraft.detail,
          intention: normalizedDraft.intention,
          color: normalizedDraft.color,
          icon: normalizedDraft.icon,
        });
        dispatch({
          type: "upsert-server-habit",
          habit: {
            resource: updated,
            detail: normalizedDraft.detail,
            intention: normalizedDraft.intention,
            color: normalizedDraft.color,
            icon: normalizedDraft.icon,
            value: existing.value,
          },
        });
        if (
          normalizedDraft.sharedWithFriends !== undefined &&
          normalizedDraft.sharedWithFriends !==
            sharedHabitIds.includes(updated.id)
        ) {
          try {
            const sharing = await apiSetHabitSharing(
              updated.id,
              normalizedDraft.sharedWithFriends,
            );
            setSharedHabitIds(sharing.sharedHabitIds);
          } catch {
            // privacy preference remains non-blocking
          }
        }
        return getHabitSlug({
          id: updated.id,
          name: normalizedDraft.dto.name,
        });
      }
    },
    [state.session, state.habits, sharedHabitIds],
  );

  const changeHabitStatus = useCallback(
    async (habit: HabitView, nextStatus: HabitView["status"]) => {
      if (!state.session) {
        dispatch({ type: "status", id: habit.id, status: nextStatus });
        return;
      }
      const nextEffective = nextValidRevisionDate(
        habit.schedule.effectiveFrom,
        habit.timeZone,
      );
      const updated = await apiPatchHabit(habit.id, habit.version, {
        status: nextStatus,
        schedule: {
          weekdays: habit.schedule.weekdays,
          effectiveFrom: nextEffective,
        },
      });
      const existing = state.habits.find((h) => h.resource.id === habit.id);
      dispatch({
        type: "upsert-server-habit",
        habit: {
          resource: updated,
          detail: existing?.detail ?? habit.detail,
          intention: existing?.intention ?? habit.intention,
          color: existing?.color ?? habit.color,
          icon: existing?.icon ?? habit.icon,
          value: existing?.value ?? habit.value,
        },
      });
    },
    [state.session, state.habits],
  );

  const recordHabitProgress = useCallback(
    async (
      habit: HabitView,
      value: number,
      date?: string,
      correctionReason?: string,
      extraEvidence?: {
        note?: string;
        mood?: string;
        energyLevel?: number;
        imageDataUrl?: string;
      },
      idempotencyKey?: string,
      allowDeferred = false,
    ) => {
      const targetDate =
        date ||
        (state.session
          ? getBusinessDateInZone(habit.timeZone)
          : FIXTURE_DATE);

      if (!state.session) {
        dispatch({
          type: "progress",
          id: habit.id,
          value,
          date: targetDate,
          note: extraEvidence?.note,
          mood: extraEvidence?.mood,
          energyLevel: extraEvidence?.energyLevel,
          imageDataUrl: extraEvidence?.imageDataUrl,
        });
        if (
          extraEvidence?.note ||
          extraEvidence?.imageDataUrl ||
          extraEvidence?.mood
        ) {
          dispatch({
            type: "add-evidence",
            evidence: {
              id: crypto.randomUUID(),
              ownerId: "local",
              habitId: habit.id,
              habitName: habit.name,
              businessDate: targetDate,
              value,
              unit: habit.unit,
              note: extraEvidence.note || "",
              mood: extraEvidence.mood || "enfocado",
              energyLevel: extraEvidence.energyLevel ?? 8,
              imageDataUrl: extraEvidence.imageDataUrl,
              createdAt: new Date().toISOString(),
            },
          });
        }
        return;
      }

      const existingEntry = state.entries.find(
        (e) => e.habitId === habit.id && e.date === targetDate,
      );
      const expectedVersion = existingEntry?.version ?? 0;
      const todayInZone = getBusinessDateInZone(habit.timeZone);
      const occurredAt =
        targetDate === todayInZone
          ? new Date().toISOString()
          : `${targetDate}T12:00:00Z`;

      const key = idempotencyKey || crypto.randomUUID();
      const storedCommand = idempotencyKey
        ? (await checkinStore.list(state.session.subject).catch(() => [])).find((entry) => entry.id === key)
        : undefined;
      if (storedCommand && (storedCommand.habitId !== habit.id || storedCommand.command.value !== value || storedCommand.command.businessDate !== targetDate)) {
        throw new Error("La clave de envío ya pertenece a otro avance pendiente.");
      }
      const command = storedCommand?.command ?? {
        clientEventId: key,
        businessDate: targetDate,
        occurredAt,
        timeZone: habit.timeZone,
        value,
        expectedVersion,
        ...(expectedVersion > 0
          ? {
              correctionReason:
                correctionReason?.trim() || "Actualización de avance diario",
            }
          : {}),
      };
      let recorded;
      try {
        recorded = await apiRecordCheckIn(habit.id, command, key);
      } catch (error) {
        if (allowDeferred && error instanceof ApiClientError && ["network", "timeout"].includes(error.kind)) {
          await checkinOutbox.enqueue(state.session.subject, habit.id, command, key);
          // The SW only asks an open window to replay; no credentials reach the worker.
          void registerBackgroundSync();
          window.dispatchEvent(new Event("qc-outbox"));
          throw new QueuedCheckIn();
        }
        throw error;
      }

      dispatch({
        type: "progress",
        id: habit.id,
        value: recorded.value,
        date: recorded.businessDate,
        version: recorded.version,
        progressStatus: recorded.progressStatus,
        note: extraEvidence?.note,
        mood: extraEvidence?.mood,
        energyLevel: extraEvidence?.energyLevel,
        imageDataUrl: extraEvidence?.imageDataUrl,
      });

      if (
        extraEvidence?.note ||
        extraEvidence?.imageDataUrl ||
        extraEvidence?.mood
      ) {
        const savedEv = await apiSaveEvidence({
          habitId: habit.id,
          habitName: habit.name,
          businessDate: recorded.businessDate,
          value: recorded.value,
          unit: habit.unit,
          note: extraEvidence.note || "",
          mood: extraEvidence.mood || "enfocado",
          energyLevel: extraEvidence.energyLevel ?? 8,
          imageDataUrl: extraEvidence.imageDataUrl,
        });
        dispatch({ type: "add-evidence", evidence: savedEv });
      }

      try {
        const from7 = addDaysToBusinessDate(todayInZone, -6);
        const metrics = await apiGetHabitMetrics(habit.id, from7, todayInZone);
        dispatch({ type: "set-habit-metrics", habitId: habit.id, metrics });
      } catch (error) {
        dispatch({
          type: "sync-state",
          syncing: false,
          error: error instanceof Error ? error.message : "No se actualizaron las metricas.",
        });
      }
    },
    [state.session, state.entries],
  );

  const reloadHabit = useCallback(
    async (habitId: string, businessDate?: string) => {
      if (!state.session) throw new Error("Inicia sesión para recargar la versión del servidor.");
      const current = state.habits.find((item) => item.resource.id === habitId);
      if (!current) throw new Error("El hábito ya no está disponible en esta cuenta.");
      const [resource, checkIns] = await Promise.all([
        apiGetHabit(habitId),
        businessDate
          ? apiListCheckIns(habitId, businessDate, businessDate)
          : Promise.resolve([]),
      ]);
      dispatch({
        type: "upsert-server-habit",
        habit: {
          ...current,
          resource,
        },
      });
      const currentCheckIn = checkIns.find((item) => item.businessDate === businessDate);
      if (currentCheckIn && businessDate) {
        dispatch({
          type: "progress",
          id: habitId,
          value: currentCheckIn.value,
          date: currentCheckIn.businessDate,
          version: currentCheckIn.version,
          progressStatus: currentCheckIn.progressStatus,
        });
      }
    },
    [state.session, state.habits],
  );

  const updateProfilePreferences = useCallback(
    async (nextProfile: Partial<ProfileState>) => {
      const merged = { ...state.profile, ...nextProfile };
      if (state.session) {
        await apiSaveExtendedProfile(merged);
        const achSummary = evaluateAllAchievements(
          { ...state, profile: merged },
          state.habits.map(toHabitView),
        );
        const unlockedBadges = achSummary.items
          .filter((a) => a.unlocked)
          .map((a) => ({ id: a.id, title: a.title, icon: a.iconSymbol }));
        await apiUpdateSocialProfile({
          displayName: merged.displayName,
          emailLookup: merged.email || state.session.email,
          occupation: merged.occupation,
          institution: merged.institution,
          avatarDataUrl: merged.avatarDataUrl ?? null,
          bio: merged.bio,
          bannerPreset: merged.bannerPreset,
          bannerCustomUrl: merged.bannerCustomUrl || null,
          showcaseBadges: merged.showcaseBadges,
          unlockedBadges,
          level: achSummary.level,
          xp: achSummary.totalPoints,
          achievementsCount: achSummary.unlockedCount,
          bestStreak: merged.bestStreak ?? 0,
        }).catch(() => {});
      }
      dispatch({ type: "profile", profile: merged });
    },
    [state],
  );

  const endSession = useCallback(async () => {
    checkinOutbox.cancel();
    const owner = session.identity()?.subject;
    if (owner) await checkinStore.clear(owner);
    setDemonstration(false);
    try { sessionStorage.removeItem("qc_demo_mode"); } catch { /* tab only */ }
    await session.logout();
    try {
      localStorage.removeItem(HABIT_UI_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    dispatch({ type: "logout" });
  }, []);

  const setHabitShared = useCallback(
    async (habitId: string, shared: boolean) => {
      setSharedHabitIds((prev) =>
        shared
          ? Array.from(new Set([...prev, habitId]))
          : prev.filter((id) => id !== habitId),
      );
      if (!state.session) return;
      const result = await apiSetHabitSharing(habitId, shared);
      setSharedHabitIds(result.sharedHabitIds);
    },
    [state.session],
  );

  const refreshSocialBadge = useCallback(async () => {
    if (!state.session) return;
    try {
      const overview = await apiGetSocialOverview();
      setSharedHabitIds((prev) =>
        prev.length === overview.sharedHabitIds.length &&
        prev.every((id, idx) => id === overview.sharedHabitIds[idx])
          ? prev
          : overview.sharedHabitIds,
      );
      processOverviewAlerts(
        overview.profile.id,
        overview.incomingRequests.length,
        overview.challenges.filter((c) => c.myStatus === "invited").length,
        overview.nudges,
      );
    } catch {
      // keep previous badge count
    }
  }, [state.session, processOverviewAlerts]);

  useEffect(() => {
    if (!state.session) return;
    const onFocus = () => {
      void refreshSocialBadge();
    };
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refreshSocialBadge();
      }
    }, 15_000);
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [state.session, refreshSocialBadge]);

  useEffect(() => {
    if (!state.session || !state.profile.id) return;
    const achSummary = evaluateAllAchievements(
      state,
      state.habits.map(toHabitView),
    );
    const unlockedBadges = achSummary.items
      .filter((a) => a.unlocked)
      .map((a) => ({ id: a.id, title: a.title, icon: a.iconSymbol }));
    const computedBestStreak = Object.values(state.metricsByHabit ?? {}).reduce(
      (max, m) => Math.max(max, m.longestStreak ?? 0),
      state.profile.bestStreak ?? 0,
    );
    void apiUpdateSocialProfile({
      level: achSummary.level,
      xp: achSummary.totalPoints,
      achievementsCount: achSummary.unlockedCount,
      unlockedBadges,
      bestStreak: computedBestStreak,
    }).catch(() => {});
  }, [state.session, state.profile.id, state.entries.length, state.habits.length]);

  const contextValue = {
    demonstration,
    beginDemonstration,
    state,
    dispatch,
    syncWithBackend,
    saveHabit,
    changeHabitStatus,
    recordHabitProgress,
    reloadHabit,
    updateProfilePreferences,
    endSession,
    sharedHabitIds,
    socialPendingCount,
    unreadNudgesCount,
    activeNudgeAlert,
    dismissNudgeAlert,
    setHabitShared,
    refreshSocialBadge,
  };
  return (
    <DemoContext.Provider
      value={contextValue}
    >
      {children}
    </DemoContext.Provider>
  );
}

export function useDemo() {
  const context = useContext(DemoContext);
  if (!context) throw new Error("DemoProvider is required");
  return { ...context, habits: context.state.habits.map(toHabitView) };
}
