import type { CSSProperties } from "react";
import type { ProfileState } from "@/app/DemoProvider";
import type { HabitView } from "@/features/habits/data/model";
import type { SocialOverviewResponse } from "@/shared/api/schema";

export type BannerPreset = {
  id: string;
  label: string;
  gradient: string;
  accent: string;
};

export const BANNER_PRESETS: BannerPreset[] = [
  {
    id: "aurora-obsidian",
    label: "Aurora Obsidiana",
    gradient:
      "radial-gradient(circle at 18% 20%, rgba(56, 189, 248, 0.42), transparent 55%), radial-gradient(circle at 85% 25%, rgba(99, 102, 241, 0.36), transparent 52%), linear-gradient(135deg, #0b132b 0%, #162447 55%, #1f4068 100%)",
    accent: "#38bdf8",
  },
  {
    id: "laser-cobalt",
    label: "Cobalto Láser",
    gradient:
      "radial-gradient(circle at 15% 80%, rgba(37, 99, 235, 0.48), transparent 55%), radial-gradient(circle at 82% 20%, rgba(14, 165, 233, 0.4), transparent 50%), linear-gradient(135deg, #07142b 0%, #102a5c 50%, #1d4ed8 100%)",
    accent: "#60a5fa",
  },
  {
    id: "emerald-peak",
    label: "Cumbre Esmeralda",
    gradient:
      "radial-gradient(circle at 22% 25%, rgba(16, 185, 129, 0.44), transparent 55%), radial-gradient(circle at 85% 75%, rgba(6, 182, 212, 0.32), transparent 50%), linear-gradient(135deg, #05221a 0%, #064e3b 52%, #0f766e 100%)",
    accent: "#34d399",
  },
  {
    id: "cyber-horizon",
    label: "Horizonte Violeta",
    gradient:
      "radial-gradient(circle at 15% 25%, rgba(139, 92, 246, 0.48), transparent 55%), radial-gradient(circle at 80% 70%, rgba(236, 72, 153, 0.3), transparent 52%), linear-gradient(135deg, #160c2e 0%, #2e1065 52%, #4c1d95 100%)",
    accent: "#a78bfa",
  },
  {
    id: "sunset-focus",
    label: "Ámbar Enfoque",
    gradient:
      "radial-gradient(circle at 20% 25%, rgba(245, 158, 11, 0.44), transparent 55%), radial-gradient(circle at 82% 70%, rgba(239, 68, 68, 0.28), transparent 52%), linear-gradient(135deg, #1f1206 0%, #451a03 52%, #92400e 100%)",
    accent: "#fbbf24",
  },
];

export function getBannerStyle(
  preset?: string | null,
  customUrl?: string | null,
): CSSProperties {
  if (customUrl && customUrl.startsWith("data:image/")) {
    return {
      backgroundImage: `linear-gradient(180deg, rgba(6, 11, 24, 0.16) 0%, rgba(6, 11, 24, 0.68) 100%), url("${customUrl}")`,
      backgroundSize: "cover",
      backgroundPosition: "center",
    };
  }
  const found =
    BANNER_PRESETS.find((b) => b.id === preset) ?? BANNER_PRESETS[0];
  return {
    backgroundImage: found.gradient,
  };
}

export const REACTION_ITEMS: Array<{
  key: "fire" | "clap" | "trophy" | "muscle";
  emoji: string;
  label: string;
}> = [
  { key: "fire", emoji: "🔥", label: "Fuego" },
  { key: "clap", emoji: "👏", label: "Aplauso" },
  { key: "trophy", emoji: "🏆", label: "Victoria" },
  { key: "muscle", emoji: "💪", label: "Fuerza" },
];

export function buildDemoSocialOverview(
  profile: ProfileState,
  habits: HabitView[],
  sharedHabitIds: string[],
  level: number,
  xpTotal: number,
  achievementsCount: number,
): SocialOverviewResponse {
  const bestStreak = profile.bestStreak ?? Math.max(4, Math.min(21, habits.length * 4));
  const myId = profile.id || "demo-self";
  const myCode = profile.friendCode || "QC-DEMO01";
  const sharedSummaries = habits
    .filter((h) => sharedHabitIds.includes(h.id))
    .map((h) => ({
      id: h.id,
      name: h.name,
      targetValue: h.target,
      unit: h.unit,
      valueToday: h.value,
      currentStreak: 1,
      status: h.status,
    }));

  const friendSofiaId = "demo-friend-sofia";
  const friendMateoId = "demo-friend-mateo";
  const pendingLuciaId = "demo-req-lucia";

  const now = new Date();
  const iso = (minsAgo: number) =>
    new Date(now.getTime() - minsAgo * 60_000).toISOString();
  const today = now.toISOString().slice(0, 10);
  const endDate = new Date(now.getTime() + 6 * 86_400_000)
    .toISOString()
    .slice(0, 10);

  return {
    profile: {
      id: myId,
      friendCode: myCode,
      displayName: profile.displayName || "Usuario Quantify",
      bio: profile.bio || "Construyendo hábitos sostenibles con constancia.",
      occupation: profile.occupation || "",
      institution: profile.institution || "",
      avatarDataUrl: profile.avatarDataUrl ?? null,
      bannerPreset: profile.bannerPreset || "aurora-obsidian",
      bannerCustomUrl: profile.bannerCustomUrl ?? null,
      showcaseBadges: profile.showcaseBadges ?? [],
      level,
      xp: xpTotal,
      achievementsCount,
      bestStreak,
      relation: "self",
      friendshipId: null,
      sharedHabits: sharedSummaries,
    },
    friends: [
      {
        id: friendSofiaId,
        friendCode: "QC-SOF88",
        displayName: "Sofía Ramírez",
        bio: "Lectura diaria y 8,000 pasos sin excusas.",
        occupation: "Diseño de Producto",
        institution: "Quantify Community",
        avatarDataUrl: null,
        bannerPreset: "emerald-peak",
        bannerCustomUrl: null,
        showcaseBadges: [
          { id: "racha-7", title: "Semana de oro", icon: "🏆" },
          { id: "alba", title: "Madrugadora", icon: "☀️" },
        ],
        level: 6,
        xp: 640,
        achievementsCount: 9,
        bestStreak: 14,
        relation: "friend",
        friendshipId: "demo-f-1",
        sharedHabits: [
          {
            id: "demo-h-s1",
            name: "Lectura enfocada",
            targetValue: 20,
            unit: "páginas",
            valueToday: 20,
            currentStreak: 14,
            status: "active",
          },
          {
            id: "demo-h-s2",
            name: "Caminata activa",
            targetValue: 30,
            unit: "minutos",
            valueToday: 25,
            currentStreak: 6,
            status: "active",
          },
        ],
      },
      {
        id: friendMateoId,
        friendCode: "QC-MAT21",
        displayName: "Mateo Cruz",
        bio: "Entrenamiento de fuerza y enfoque profundo.",
        occupation: "Desarrollo Móvil",
        institution: "Quantify Community",
        avatarDataUrl: null,
        bannerPreset: "cyber-horizon",
        bannerCustomUrl: null,
        showcaseBadges: [
          { id: "racha-14", title: "Impulso firme", icon: "🔥" },
        ],
        level: 5,
        xp: 520,
        achievementsCount: 7,
        bestStreak: 11,
        relation: "friend",
        friendshipId: "demo-f-2",
        sharedHabits: [
          {
            id: "demo-h-m1",
            name: "Hidratación diaria",
            targetValue: 2,
            unit: "litros",
            valueToday: 2,
            currentStreak: 11,
            status: "active",
          },
        ],
      },
    ],
    incomingRequests: [
      {
        id: "demo-req-1",
        direction: "incoming",
        status: "pending",
        createdAt: iso(90),
        user: {
          id: pendingLuciaId,
          friendCode: "QC-LUC42",
          displayName: "Lucía Vega",
          bio: "Meditación y journaling nocturno.",
          occupation: "Ciencia de Datos",
          institution: "",
          avatarDataUrl: null,
          bannerPreset: "sunset-focus",
          bannerCustomUrl: null,
          showcaseBadges: [
            { id: "inicio", title: "Primer paso", icon: "✨" },
          ],
          level: 3,
          xp: 280,
          achievementsCount: 4,
          bestStreak: 6,
          relation: "incoming",
          friendshipId: "demo-req-1",
          sharedHabits: [],
        },
      },
    ],
    outgoingRequests: [],
    leaderboard: [
      {
        rank: 1,
        profileId: friendSofiaId,
        displayName: "Sofía Ramírez",
        avatarDataUrl: null,
        friendCode: "QC-SOF88",
        level: 6,
        xp: 640,
        bestStreak: 14,
        weeklyCompletedCount: 12,
        challengesCompleted: 2,
        score: 12 * 25 + 2 * 50 + 14 * 15 + 6 * 10,
        isSelf: false,
      },
      {
        rank: 2,
        profileId: myId,
        displayName: profile.displayName || "Tú",
        avatarDataUrl: profile.avatarDataUrl ?? null,
        friendCode: myCode,
        level,
        xp: xpTotal,
        bestStreak,
        weeklyCompletedCount: habits.filter((h) => h.value >= h.target).length,
        challengesCompleted: 1,
        score:
          habits.filter((h) => h.value >= h.target).length * 25 +
          50 +
          bestStreak * 15 +
          level * 10,
        isSelf: true,
      },
      {
        rank: 3,
        profileId: friendMateoId,
        displayName: "Mateo Cruz",
        avatarDataUrl: null,
        friendCode: "QC-MAT21",
        level: 5,
        xp: 520,
        bestStreak: 11,
        weeklyCompletedCount: 9,
        challengesCompleted: 1,
        score: 9 * 25 + 50 + 11 * 15 + 5 * 10,
        isSelf: false,
      },
    ]
      .sort((a, b) => b.score - a.score)
      .map((item, idx) => ({ ...item, rank: idx + 1 })),
    challenges: [
      {
        id: "demo-ch-1",
        creatorId: friendSofiaId,
        creatorName: "Sofía Ramírez",
        title: "Semana de lectura constante",
        description: "Leer al menos 20 páginas cada día durante 7 días seguidos.",
        habitName: "Lectura enfocada",
        targetValue: 20,
        unit: "páginas",
        durationDays: 7,
        startDate: today,
        endDate,
        status: "active",
        myStatus: "accepted",
        winnerName: null,
        participants: [
          {
            profileId: friendSofiaId,
            displayName: "Sofía Ramírez",
            avatarDataUrl: null,
            friendCode: "QC-SOF88",
            level: 6,
            status: "accepted",
            completedDays: 5,
            totalProgress: 115,
            progressPct: 71,
            lastCheckInDate: today,
          },
          {
            profileId: myId,
            displayName: profile.displayName || "Tú",
            avatarDataUrl: profile.avatarDataUrl ?? null,
            friendCode: myCode,
            level,
            status: "accepted",
            completedDays: 4,
            totalProgress: 85,
            progressPct: 57,
            lastCheckInDate: today,
          },
          {
            profileId: friendMateoId,
            displayName: "Mateo Cruz",
            avatarDataUrl: null,
            friendCode: "QC-MAT21",
            level: 5,
            status: "accepted",
            completedDays: 3,
            totalProgress: 60,
            progressPct: 43,
            lastCheckInDate: null,
          },
        ],
      },
    ],
    feed: [
      {
        id: "demo-post-1",
        authorId: friendSofiaId,
        authorName: "Sofía Ramírez",
        authorAvatarDataUrl: null,
        authorBannerPreset: "emerald-peak",
        authorLevel: 6,
        kind: "streak",
        title: "14 días seguidos leyendo antes de dormir",
        body: "Cerrar el día sin pantallas me ayudó a mantener la racha completa.",
        habitName: "Lectura enfocada",
        metricLabel: "14 días de racha",
        imageDataUrl: null,
        createdAt: iso(45),
        reactionCounts: { fire: 3, clap: 2, trophy: 1, muscle: 1 },
        myReaction: "fire",
        comments: [
          {
            id: "demo-c-1",
            postId: "demo-post-1",
            authorId: friendMateoId,
            authorName: "Mateo Cruz",
            authorAvatarDataUrl: null,
            body: "¡Excelente constancia, Sofía!",
            createdAt: iso(25),
          },
        ],
      },
    ],
    nudges: [
      {
        id: "demo-nudge-1",
        senderId: friendSofiaId,
        senderName: "Sofía Ramírez",
        recipientId: myId,
        recipientName: profile.displayName || "Tú",
        challengeId: "demo-ch-1",
        message: "¡Vamos por el día de hoy en el reto de lectura!",
        createdAt: iso(15),
      },
    ],
    sharedHabitIds,
  };
}
