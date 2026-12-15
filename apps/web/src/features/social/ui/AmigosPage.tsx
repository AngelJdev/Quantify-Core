import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { useDemo } from "@/app/DemoProvider";
import { evaluateAllAchievements } from "@/features/achievements/data/achievements";
import {
  apiAddSocialComment,
  apiCreateSocialChallenge,
  apiGetSocialOverview,
  apiGetSocialUserProfile,
  apiPublishSocialFeedPost,
  apiRecordSocialChallengeProgress,
  apiRemoveFriend,
  apiRespondFriendRequest,
  apiRespondSocialChallenge,
  apiSearchSocialUsers,
  apiSendFriendRequest,
  apiSendSocialNudge,
  apiToggleSocialReaction,
} from "@/shared/api/client";
import type {
  SocialChallenge,
  SocialFeedPost,
  SocialOverviewResponse,
  SocialProfileCard,
} from "@/shared/api/schema";
import { Icon } from "@/shared/ui/Icon";
import {
  buildDemoSocialOverview,
  getBannerStyle,
  REACTION_ITEMS,
} from "../data/banners";
import { sharePostToFacebook } from "../data/facebookShare";

type SocialTab = "Muro" | "Amigos" | "Ranking";

const FEED_KIND_LABEL: Record<SocialFeedPost["kind"], string> = {
  checkin: "Check-in",
  streak: "Racha",
  achievement: "Logro",
  challenge_created: "Nuevo reto",
  challenge_won: "Victoria en reto",
  challenge_progress: "Avance de reto",
};

function initialsOf(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || "")
      .join("") || "QC"
  );
}

function formatRelativeDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Reciente";
  const diffMin = Math.round((Date.now() - date.getTime()) / 60_000);
  if (diffMin < 1) return "Ahora mismo";
  if (diffMin < 60) return `Hace ${diffMin} min`;
  const diffHours = Math.round(diffMin / 60);
  if (diffHours < 24) return `Hace ${diffHours} h`;
  return date.toLocaleDateString("es-MX", { day: "numeric", month: "short" });
}

export function AmigosPage() {
  const {
    state,
    habits,
    demonstration,
    sharedHabitIds,
    setHabitShared,
    unreadNudgesCount,
    dismissNudgeAlert,
    refreshSocialBadge,
  } = useDemo();

  const isAuthenticated = Boolean(state.session);
  const achievementsSummary = useMemo(
    () => evaluateAllAchievements(state, habits),
    [state, habits],
  );

  const [tab, setTab] = useState<SocialTab>("Muro");
  const [overview, setOverview] = useState<SocialOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const initialLoadedRef = useRef(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [copiedCode, setCopiedCode] = useState(false);

  // Search & requests state
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<SocialProfileCard[] | null>(
    null,
  );
  const [friendCodeInput, setFriendCodeInput] = useState("");

  // Modal profile state
  const [selectedProfile, setSelectedProfile] =
    useState<SocialProfileCard | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [nudgeDraft, setNudgeDraft] = useState("");

  // Feed composer & comments
  const [postTitle, setPostTitle] = useState("");
  const [postBody, setPostBody] = useState("");
  const [postHabitId, setPostHabitId] = useState("");
  const [postKind, setPostKind] = useState<"checkin" | "streak" | "achievement">(
    "checkin",
  );
  const [shareOnFacebook, setShareOnFacebook] = useState(false);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>(
    {},
  );

  // Challenge composer & daily progress
  const [showChallengeForm, setShowChallengeForm] = useState(false);
  const [challengeTitle, setChallengeTitle] = useState("");
  const [challengeHabitName, setChallengeHabitName] = useState("");
  const [challengeTarget, setChallengeTarget] = useState("1");
  const [challengeUnit, setChallengeUnit] = useState("sesión");
  const [challengeDuration, setChallengeDuration] = useState("7");
  const [challengeDesc, setChallengeDesc] = useState("");
  const [selectedInvitees, setSelectedInvitees] = useState<string[]>([]);
  const [challengeProgressInputs, setChallengeProgressInputs] = useState<
    Record<string, string>
  >({});

  const loadSocial = useCallback(async () => {
    setErrorMessage("");
    if (!isAuthenticated) {
      setOverview((current) =>
        current ??
        buildDemoSocialOverview(
          state.profile,
          habits,
          sharedHabitIds,
          achievementsSummary.level,
          achievementsSummary.totalPoints,
          achievementsSummary.unlockedCount,
        ),
      );
      setLoading(false);
      return;
    }

    if (!initialLoadedRef.current) {
      setLoading(true);
    }
    try {
      const data = await apiGetSocialOverview();
      setOverview(data);
      initialLoadedRef.current = true;
      await refreshSocialBadge();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "No se pudo cargar la sección social.",
      );
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, refreshSocialBadge]);

  useEffect(() => {
    void loadSocial();
  }, [loadSocial]);

  const sharedHabitsList = useMemo(
    () => habits.filter((h) => sharedHabitIds.includes(h.id)),
    [habits, sharedHabitIds],
  );

  async function handleCopyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setStatusMessage(`Tu código de amigo es ${code}`);
    }
  }

  async function handleSearch(e?: FormEvent) {
    if (e) e.preventDefault();
    const q = searchQuery.trim();
    setErrorMessage("");
    if (!q) {
      setSearchResults(null);
      return;
    }
    if (!isAuthenticated) {
      const lower = q.toLowerCase();
      const demo = overview
        ? [...overview.friends, ...overview.incomingRequests.map((r) => r.user)]
        : [];
      setSearchResults(
        demo.filter(
          (u) =>
            u.displayName.toLowerCase().includes(lower) ||
            u.friendCode.toLowerCase().includes(lower),
        ),
      );
      return;
    }
    setSearching(true);
    try {
      const res = await apiSearchSocialUsers(q);
      setSearchResults(res.items);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Error al buscar usuarios.",
      );
    } finally {
      setSearching(false);
    }
  }

  async function handleSendFriendRequest(payload: {
    targetId?: string;
    friendCode?: string;
    query?: string;
  }) {
    setErrorMessage("");
    setStatusMessage("");
    setBusyAction("friend-req");
    try {
      if (!isAuthenticated) {
        setStatusMessage(
          "Modo demostración: inicia sesión para enviar solicitudes reales a tus amigos.",
        );
        setFriendCodeInput("");
        return;
      }
      const res = await apiSendFriendRequest(payload);
      setFriendCodeInput("");
      setStatusMessage(
        res.status === "accepted"
          ? "¡Conexión confirmada! Ya son amigos."
          : "Solicitud de amistad enviada.",
      );
      await loadSocial();
      if (searchQuery.trim()) {
        const refreshed = await apiSearchSocialUsers(searchQuery.trim());
        setSearchResults(refreshed.items);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "No se pudo enviar la solicitud.",
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRespondFriend(
    requestId: string,
    action: "accept" | "decline" | "cancel",
  ) {
    setErrorMessage("");
    setStatusMessage("");
    setBusyAction(`req-${requestId}`);
    try {
      if (!isAuthenticated && overview) {
        const req = overview.incomingRequests.find((r) => r.id === requestId);
        setOverview({
          ...overview,
          incomingRequests: overview.incomingRequests.filter(
            (r) => r.id !== requestId,
          ),
          friends:
            action === "accept" && req
              ? [...overview.friends, { ...req.user, relation: "friend" }]
              : overview.friends,
        });
        setStatusMessage(
          action === "accept" ? "Solicitud aceptada en demostración." : "Solicitud actualizada.",
        );
        return;
      }
      await apiRespondFriendRequest(requestId, action);
      setStatusMessage(
        action === "accept"
          ? "Amigo agregado correctamente."
          : action === "decline"
            ? "Solicitud rechazada."
            : "Solicitud cancelada.",
      );
      await loadSocial();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "No se pudo procesar la solicitud.",
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRemoveFriend(friendId: string, displayName: string) {
    setErrorMessage("");
    setStatusMessage("");
    setBusyAction(`rm-${friendId}`);
    try {
      if (!isAuthenticated && overview) {
        setOverview({
          ...overview,
          friends: overview.friends.filter((f) => f.id !== friendId),
        });
        setSelectedProfile(null);
        setStatusMessage(`Se eliminó a ${displayName} de la vista demo.`);
        return;
      }
      await apiRemoveFriend(friendId);
      setSelectedProfile(null);
      setStatusMessage(`${displayName} ya no está en tu lista de amigos.`);
      await loadSocial();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "No se pudo eliminar al amigo.",
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function openUserProfile(card: SocialProfileCard) {
    setSelectedProfile(card);
    setNudgeDraft("");
    if (!isAuthenticated) return;
    setProfileLoading(true);
    try {
      const full = await apiGetSocialUserProfile(card.id);
      setSelectedProfile(full);
    } catch {
      // keep initial card if fetch fails
    } finally {
      setProfileLoading(false);
    }
  }

  async function handlePublishPost(e: FormEvent) {
    e.preventDefault();
    if (!postTitle.trim()) return;
    setErrorMessage("");
    setStatusMessage("");
    setBusyAction("post");
    const chosenHabit = sharedHabitsList.find((h) => h.id === postHabitId);
    const metricLabel = chosenHabit
      ? `${chosenHabit.value}/${chosenHabit.target} ${chosenHabit.unit}`
      : postKind === "achievement"
        ? `Nivel ${achievementsSummary.level}`
        : null;

    const publishedTitle = postTitle.trim();
    const publishedBody = postBody.trim();
    const shouldShareFacebook = shareOnFacebook;

    try {
      if (!isAuthenticated && overview) {
        const localPost: SocialFeedPost = {
          id: `demo-post-${Date.now()}`,
          authorId: overview.profile.id,
          authorName: overview.profile.displayName,
          authorAvatarDataUrl: overview.profile.avatarDataUrl ?? null,
          authorBannerPreset: overview.profile.bannerPreset,
          authorLevel: overview.profile.level,
          kind: postKind,
          title: publishedTitle,
          body: publishedBody,
          habitName: chosenHabit?.name ?? null,
          metricLabel,
          imageDataUrl: null,
          createdAt: new Date().toISOString(),
          reactionCounts: { fire: 0, clap: 0, trophy: 0, muscle: 0 },
          myReaction: null,
          comments: [],
        };
        setOverview({ ...overview, feed: [localPost, ...overview.feed] });
        setPostTitle("");
        setPostBody("");
        setPostHabitId("");
        if (shouldShareFacebook) {
          setShareOnFacebook(false);
          void sharePostToFacebook({
            title: publishedTitle,
            body: publishedBody,
            habitName: chosenHabit?.name ?? null,
            metricLabel,
            kind: postKind,
          });
          setStatusMessage("Publicación compartida en tu muro y abierta en Facebook.");
        }
        return;
      }

      const created = await apiPublishSocialFeedPost({
        kind: postKind,
        title: publishedTitle,
        body: publishedBody,
        habitName: chosenHabit?.name ?? null,
        metricLabel,
      });
      setOverview((prev) =>
        prev ? { ...prev, feed: [created, ...prev.feed] } : prev,
      );
      setPostTitle("");
      setPostBody("");
      setPostHabitId("");
      if (shouldShareFacebook) {
        setShareOnFacebook(false);
        void sharePostToFacebook({
          title: publishedTitle,
          body: publishedBody,
          habitName: chosenHabit?.name ?? null,
          metricLabel,
          kind: postKind,
        });
        setStatusMessage("Publicación compartida en tu muro y abierta en Facebook.");
      } else {
        setStatusMessage("Publicación compartida en tu muro social.");
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "No se pudo publicar en el muro.",
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleToggleReaction(
    postId: string,
    emoji: "fire" | "clap" | "trophy" | "muscle",
  ) {
    if (!overview) return;
    const prevFeed = overview.feed;
    // Optimistic update
    setOverview({
      ...overview,
      feed: overview.feed.map((post) => {
        if (post.id !== postId) return post;
        const counts = { ...post.reactionCounts };
        const hadSame = post.myReaction === emoji;
        if (post.myReaction && post.myReaction in counts) {
          const prevKey = post.myReaction as keyof typeof counts;
          counts[prevKey] = Math.max(0, counts[prevKey] - 1);
        }
        if (!hadSame) {
          counts[emoji] = counts[emoji] + 1;
        }
        return {
          ...post,
          reactionCounts: counts,
          myReaction: hadSame ? null : emoji,
        };
      }),
    });

    if (!isAuthenticated) return;
    try {
      await apiToggleSocialReaction(postId, emoji);
    } catch {
      setOverview({ ...overview, feed: prevFeed });
    }
  }

  async function handleAddComment(e: FormEvent, postId: string) {
    e.preventDefault();
    const text = (commentDrafts[postId] || "").trim();
    if (!text || !overview) return;
    setBusyAction(`comment-${postId}`);
    try {
      if (!isAuthenticated) {
        const demoComment = {
          id: `demo-c-${Date.now()}`,
          postId,
          authorId: overview.profile.id,
          authorName: overview.profile.displayName,
          authorAvatarDataUrl: overview.profile.avatarDataUrl ?? null,
          body: text,
          createdAt: new Date().toISOString(),
        };
        setOverview({
          ...overview,
          feed: overview.feed.map((p) =>
            p.id === postId
              ? { ...p, comments: [...p.comments, demoComment] }
              : p,
          ),
        });
        setCommentDrafts((prev) => ({ ...prev, [postId]: "" }));
        return;
      }

      const comment = await apiAddSocialComment(postId, text);
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              feed: prev.feed.map((p) =>
                p.id === postId
                  ? { ...p, comments: [...p.comments, comment] }
                  : p,
              ),
            }
          : prev,
      );
      setCommentDrafts((prev) => ({ ...prev, [postId]: "" }));
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "No se pudo publicar el comentario.",
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCreateChallenge(e: FormEvent) {
    e.preventDefault();
    const title = challengeTitle.trim();
    const habitName = challengeHabitName.trim();
    const targetValue = Number(challengeTarget);
    const durationDays = Number(challengeDuration);
    if (!title || !habitName || !Number.isFinite(targetValue) || targetValue <= 0) {
      setErrorMessage("Completa título, hábito y meta diaria válida.");
      return;
    }

    setErrorMessage("");
    setStatusMessage("");
    setBusyAction("create-challenge");
    try {
      if (!isAuthenticated && overview) {
        const today = new Date().toISOString().slice(0, 10);
        const end = new Date(
          Date.now() + Math.max(0, durationDays - 1) * 86_400_000,
        )
          .toISOString()
          .slice(0, 10);
        const localChallenge: SocialChallenge = {
          id: `demo-ch-${Date.now()}`,
          creatorId: overview.profile.id,
          creatorName: overview.profile.displayName,
          title,
          description: challengeDesc.trim(),
          habitName,
          targetValue,
          unit: challengeUnit.trim() || "sesión",
          durationDays,
          startDate: today,
          endDate: end,
          status: "active",
          myStatus: "accepted",
          winnerName: null,
          participants: [
            {
              profileId: overview.profile.id,
              displayName: overview.profile.displayName,
              avatarDataUrl: overview.profile.avatarDataUrl ?? null,
              friendCode: overview.profile.friendCode,
              level: overview.profile.level,
              status: "accepted",
              completedDays: 0,
              totalProgress: 0,
              progressPct: 0,
              lastCheckInDate: null,
            },
            ...overview.friends
              .filter((f) => selectedInvitees.includes(f.id))
              .map((f) => ({
                profileId: f.id,
                displayName: f.displayName,
                avatarDataUrl: f.avatarDataUrl ?? null,
                friendCode: f.friendCode,
                level: f.level,
                status: "invited" as const,
                completedDays: 0,
                totalProgress: 0,
                progressPct: 0,
                lastCheckInDate: null,
              })),
          ],
        };
        setOverview({
          ...overview,
          challenges: [localChallenge, ...overview.challenges],
        });
        setShowChallengeForm(false);
        setChallengeTitle("");
        setChallengeHabitName("");
        setChallengeDesc("");
        setSelectedInvitees([]);
        setStatusMessage("Reto creado en modo demostración.");
        return;
      }

      await apiCreateSocialChallenge({
        title,
        description: challengeDesc.trim(),
        habitName,
        targetValue,
        unit: challengeUnit.trim() || "sesión",
        durationDays,
        inviteeIds: selectedInvitees,
      });
      setShowChallengeForm(false);
      setChallengeTitle("");
      setChallengeHabitName("");
      setChallengeDesc("");
      setSelectedInvitees([]);
      setStatusMessage("Reto creado e invitaciones enviadas a tus amigos.");
      await loadSocial();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "No se pudo crear el reto.",
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRespondChallenge(
    challengeId: string,
    action: "accept" | "decline",
  ) {
    setErrorMessage("");
    setBusyAction(`ch-resp-${challengeId}`);
    try {
      if (!isAuthenticated && overview) {
        setOverview({
          ...overview,
          challenges: overview.challenges.map((c) =>
            c.id === challengeId
              ? { ...c, myStatus: action === "accept" ? "accepted" : "declined" }
              : c,
          ),
        });
        return;
      }
      await apiRespondSocialChallenge(challengeId, action);
      setStatusMessage(
        action === "accept" ? "¡Te uniste al reto!" : "Invitación rechazada.",
      );
      await loadSocial();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "No se pudo responder al reto.",
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRecordChallengeProgress(challenge: SocialChallenge) {
    const raw = challengeProgressInputs[challenge.id];
    const value = raw !== undefined && raw.trim() !== "" ? Number(raw) : challenge.targetValue;
    if (!Number.isFinite(value) || value < 0) {
      setErrorMessage("Ingresa un valor numérico válido para registrar avance.");
      return;
    }

    setErrorMessage("");
    setBusyAction(`ch-prog-${challenge.id}`);
    try {
      if (!isAuthenticated && overview) {
        const met = value >= challenge.targetValue;
        setOverview({
          ...overview,
          challenges: overview.challenges.map((ch) => {
            if (ch.id !== challenge.id) return ch;
            const nextParticipants = ch.participants.map((p) => {
              if (p.profileId !== overview.profile.id) return p;
              const nextDays = Math.min(
                ch.durationDays,
                p.completedDays + (met ? 1 : 0),
              );
              const nextPct = Math.min(
                100,
                Math.round((nextDays / Math.max(1, ch.durationDays)) * 100),
              );
              return {
                ...p,
                completedDays: nextDays,
                totalProgress: p.totalProgress + value,
                progressPct: nextPct,
                lastCheckInDate: new Date().toISOString().slice(0, 10),
              };
            });
            return { ...ch, participants: nextParticipants };
          }),
        });
        setStatusMessage("Avance del reto actualizado en demostración.");
        return;
      }

      await apiRecordSocialChallengeProgress(challenge.id, value);
      setStatusMessage(
        `Avance registrado en "${challenge.title}" (${value} ${challenge.unit}).`,
      );
      await loadSocial();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "No se pudo registrar el avance del reto.",
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSendNudge(
    recipientId: string,
    recipientName: string,
    challengeId?: string | null,
    customMsg?: string,
  ) {
    setErrorMessage("");
    setStatusMessage("");
    setBusyAction(`nudge-${recipientId}`);
    try {
      if (!isAuthenticated) {
        setStatusMessage(
          `Ánimo enviado a ${recipientName} (modo demostración).`,
        );
        setNudgeDraft("");
        return;
      }
      await apiSendSocialNudge({
        recipientId,
        challengeId: challengeId ?? null,
        message: customMsg?.trim() || undefined,
      });
      setNudgeDraft("");
      setStatusMessage(`¡Enviaste ánimo a ${recipientName}!`);
      await loadSocial();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "No se pudo enviar el ánimo.",
      );
    } finally {
      setBusyAction(null);
    }
  }

  function startChallengeWithFriend(friendId: string) {
    setSelectedProfile(null);
    setTab("Ranking");
    setShowChallengeForm(true);
    setSelectedInvitees((prev) =>
      prev.includes(friendId) ? prev : [...prev, friendId],
    );
  }

  const me = overview?.profile;
  const friends = overview?.friends ?? [];
  const incomingRequests = overview?.incomingRequests ?? [];
  const outgoingRequests = overview?.outgoingRequests ?? [];
  const leaderboard = overview?.leaderboard ?? [];
  const challenges = overview?.challenges ?? [];
  const feed = overview?.feed ?? [];
  const nudges = overview?.nudges ?? [];
  const pendingChallengeCount = challenges.filter(
    (c) => c.myStatus === "invited",
  ).length;
  const pendingTotal = incomingRequests.length + pendingChallengeCount;

  return (
    <div className="social-page-stack">
      {!isAuthenticated && demonstration ? (
        <div className="card social-demo-notice" role="status">
          <span>
            <strong>Modo demostración:</strong> estás explorando la red social
            de prueba. Inicia sesión con tu cuenta real para conectar con amigos
            por código y guardar retos en la base de datos.
          </span>
        </div>
      ) : null}

      {errorMessage ? (
        <div className="card error" role="alert">
          <p>{errorMessage}</p>
        </div>
      ) : null}

      {statusMessage ? (
        <div className="card social-status-toast" role="status">
          <p>{statusMessage}</p>
        </div>
      ) : null}

      {/* Hero Social Profile Banner Card */}
      <section className="card social-hero-card">
        <div
          className="social-hero-banner"
          style={getBannerStyle(
            state.profile.bannerPreset || me?.bannerPreset,
            state.profile.bannerCustomUrl !== undefined
              ? state.profile.bannerCustomUrl
              : me?.bannerCustomUrl,
          )}
        >
          <div className="social-hero-banner-actions">
            {me?.friendCode ? (
              <button
                type="button"
                className="social-code-pill"
                onClick={() => void handleCopyCode(me.friendCode)}
                title="Copiar tu código de amigo"
              >
                <span>Código: {me.friendCode}</span>
                <strong>{copiedCode ? "✓ Copiado" : "Copiar"}</strong>
              </button>
            ) : null}
            <Link to="/ajustes?seccion=Perfil" className="button social-edit-btn">
              Personalizar banner y medallas
            </Link>
          </div>
        </div>

        <div className="social-hero-body">
          <div className="social-hero-identity">
            <div className="social-avatar-frame">
              {(state.profile.avatarDataUrl || me?.avatarDataUrl) ? (
                <img
                  src={(state.profile.avatarDataUrl || me?.avatarDataUrl) || ""}
                  alt={state.profile.displayName || me?.displayName || "Perfil"}
                />
              ) : (
                <span>
                  {initialsOf(state.profile.displayName || me?.displayName || "QC")}
                </span>
              )}
            </div>
            <div>
              <h2>
                {state.profile.displayName &&
                state.profile.displayName !== "Usuario Quantify"
                  ? state.profile.displayName
                  : me?.displayName || state.profile.displayName}
              </h2>
              <p className="social-hero-bio">
                {state.profile.bio ||
                  me?.bio ||
                  "Construyendo hábitos con constancia y compañía."}
              </p>
              <div className="social-stat-pills">
                <span className="pill">
                  Nivel {Math.max(me?.level ?? 1, achievementsSummary.level)} ·{" "}
                  {Math.max(me?.xp ?? 0, achievementsSummary.totalPoints)} XP
                </span>
                <span className="pill social-streak-pill">
                  🔥 Mejor racha:{" "}
                  {Math.max(me?.bestStreak ?? 0, state.profile.bestStreak ?? 0)}{" "}
                  días
                </span>
                <span className="pill">
                  🤝 {friends.length}{" "}
                  {friends.length === 1 ? "amigo" : "amigos"}
                </span>
                <span className="pill">
                  🔓 {sharedHabitsList.length} hábitos compartidos
                </span>
              </div>
            </div>
          </div>

          <div className="social-showcase-row">
            <span className="field-hint">Medallas destacadas:</span>
            {((state.profile.showcaseBadges?.length
              ? state.profile.showcaseBadges
              : me?.showcaseBadges) ?? []).length > 0 ? (
              <div className="social-medal-list">
                {((state.profile.showcaseBadges?.length
                  ? state.profile.showcaseBadges
                  : me?.showcaseBadges) ?? []).map((badge) => (
                  <span key={badge.id} className="social-medal-chip">
                    <span>{badge.icon}</span>
                    <span>{badge.title}</span>
                  </span>
                ))}
              </div>
            ) : (
              <Link to="/ajustes?seccion=Perfil" className="social-muted-link">
                Elige hasta 4 logros desbloqueados en Perfil →
              </Link>
            )}
          </div>
        </div>
      </section>

      {pendingTotal > 0 ? (
        <section className="card social-pending-callout" role="region" aria-label="Pendientes sociales">
          <div>
            <strong>
              Tienes {pendingTotal}{" "}
              {pendingTotal === 1 ? "pendiente social" : "pendientes sociales"}
            </strong>
            <p className="field-hint">
              {incomingRequests.length > 0
                ? `${incomingRequests.length} solicitud(es) de amistad`
                : ""}
              {incomingRequests.length > 0 && pendingChallengeCount > 0
                ? " · "
                : ""}
              {pendingChallengeCount > 0
                ? `${pendingChallengeCount} invitación(es) a retos`
                : ""}
            </p>
          </div>
          <div className="social-pending-actions">
            {incomingRequests.length > 0 ? (
              <button
                type="button"
                className="button"
                onClick={() => setTab("Amigos")}
              >
                Ver solicitudes
              </button>
            ) : null}
            {pendingChallengeCount > 0 ? (
              <button
                type="button"
                className="button primary"
                onClick={() => setTab("Ranking")}
              >
                Ver retos
              </button>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* Section tabs */}
      <nav className="profile-tabs social-tabs" aria-label="Secciones de amigos y retos">
        <button
          type="button"
          className={tab === "Muro" ? "button primary" : "button"}
          onClick={() => setTab("Muro")}
        >
          Muro social ({feed.length})
        </button>
        <button
          type="button"
          className={tab === "Amigos" ? "button primary" : "button"}
          onClick={() => setTab("Amigos")}
        >
          Amigos ({friends.length})
          {incomingRequests.length > 0 ? ` · ${incomingRequests.length} nuevas` : ""}
        </button>
        <button
          type="button"
          className={tab === "Ranking" ? "button primary" : "button"}
          onClick={() => setTab("Ranking")}
        >
          Ranking y retos ({challenges.length})
          {pendingChallengeCount > 0 ? ` · ${pendingChallengeCount} invitaciones` : ""}
        </button>
      </nav>

      {loading ? (
        <section className="card" role="status">
          <p>Cargando tu red social de hábitos...</p>
        </section>
      ) : null}

      {/* TAB 1: MURO SOCIAL */}
      {!loading && tab === "Muro" ? (
        <div className="social-grid-layout">
          <div className="social-main-col">
            <section className="card">
              <h3>Compartir avance con amigos</h3>
              <p className="field-hint">
                Tus hábitos personales son privados por defecto. Activa con un
                clic los hábitos que quieras mostrar en tu perfil social y usar
                en tus publicaciones:
              </p>

              {habits.filter((h) => h.status !== "archived").length > 0 ? (
                <div className="social-habit-share-strip" role="group" aria-label="Privacidad de tus hábitos">
                  {habits
                    .filter((h) => h.status !== "archived")
                    .map((h) => {
                      const isShared = sharedHabitIds.includes(h.id);
                      return (
                        <button
                          key={h.id}
                          type="button"
                          className={
                            isShared
                              ? "social-share-chip shared"
                              : "social-share-chip"
                          }
                          aria-pressed={isShared}
                          onClick={async () => {
                            await setHabitShared(h.id, !isShared);
                            if (!isShared && !postHabitId) {
                              setPostHabitId(h.id);
                            } else if (isShared && postHabitId === h.id) {
                              setPostHabitId("");
                            }
                            setStatusMessage(
                              !isShared
                                ? `"${h.name}" ahora es visible para tus amigos.`
                                : `"${h.name}" ahora es privado.`,
                            );
                          }}
                        >
                          <span>{isShared ? "🔓" : "🔒"}</span>
                          <span>{h.name}</span>
                        </button>
                      );
                    })}
                </div>
              ) : null}

              <form className="social-compose-form" onSubmit={(e) => void handlePublishPost(e)}>
                <div className="social-compose-row">
                  <label>
                    Tipo
                    <select
                      value={postKind}
                      onChange={(e) =>
                        setPostKind(
                          e.target.value as "checkin" | "streak" | "achievement",
                        )
                      }
                    >
                      <option value="checkin">Avance de hábito</option>
                      <option value="streak">Racha alcanzada</option>
                      <option value="achievement">Logro / hito</option>
                    </select>
                  </label>
                  <label>
                    Hábito compartido ({sharedHabitsList.length})
                    <select
                      value={postHabitId}
                      onChange={(e) => setPostHabitId(e.target.value)}
                    >
                      <option value="">General / Sin hábito específico</option>
                      {sharedHabitsList.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name} ({h.value}/{h.target} {h.unit})
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <label>
                  Título de tu actualización
                  <input
                    type="text"
                    maxLength={120}
                    required
                    placeholder="Ej. ¡Completé 7 días seguidos leyendo por la noche!"
                    value={postTitle}
                    onChange={(e) => setPostTitle(e.target.value)}
                  />
                </label>
                <label>
                  Nota o aprendizaje (opcional)
                  <textarea
                    rows={2}
                    maxLength={320}
                    placeholder="¿Qué te ayudó hoy a cumplir tu meta?"
                    value={postBody}
                    onChange={(e) => setPostBody(e.target.value)}
                  />
                </label>
                <label className="social-fb-check">
                  <input
                    type="checkbox"
                    checked={shareOnFacebook}
                    onChange={(e) => setShareOnFacebook(e.target.checked)}
                  />
                  <span>También compartir en Facebook</span>
                </label>
                <div className="social-compose-footer">
                  <Link to="/habitos" className="field-hint">
                    Configurar qué hábitos compartes desde Editar hábito
                  </Link>
                  <button
                    type="submit"
                    className="button primary"
                    disabled={busyAction === "post" || !postTitle.trim()}
                  >
                    {busyAction === "post" ? "Publicando..." : "Publicar en muro"}
                  </button>
                </div>
              </form>
            </section>

            {feed.length === 0 ? (
              <section className="card">
                <h3>Aún no hay publicaciones en tu muro</h3>
                <p className="field-hint">
                  Agrega amigos por su código o comparte tu primer avance para
                  empezar a motivarse juntos.
                </p>
              </section>
            ) : (
              feed.map((post) => {
                const isOwnPost =
                  post.authorId === me?.id || post.authorId === state.profile.id;
                const displayAuthorName =
                  isOwnPost &&
                  state.profile.displayName &&
                  state.profile.displayName !== "Usuario Quantify"
                    ? state.profile.displayName
                    : post.authorName;
                const displayAuthorAvatar = isOwnPost
                  ? state.profile.avatarDataUrl || post.authorAvatarDataUrl
                  : post.authorAvatarDataUrl;
                const displayAuthorLevel = isOwnPost
                  ? Math.max(post.authorLevel, achievementsSummary.level)
                  : post.authorLevel;
                return (
                <article key={post.id} className="card social-feed-card">
                  <header className="social-feed-head">
                    <button
                      type="button"
                      className="social-author-trigger"
                      onClick={() => {
                        const target =
                          isOwnPost && me
                            ? me
                            : friends.find((f) => f.id === post.authorId);
                        if (target) void openUserProfile(target);
                      }}
                    >
                      <span className="social-mini-avatar">
                        {displayAuthorAvatar ? (
                          <img src={displayAuthorAvatar} alt="" />
                        ) : (
                          initialsOf(displayAuthorName)
                        )}
                      </span>
                      <span>
                        <strong>{displayAuthorName}</strong>
                        <small>
                          Nivel {displayAuthorLevel} · {formatRelativeDate(post.createdAt)}
                        </small>
                      </span>
                    </button>
                    <span className="pill">{FEED_KIND_LABEL[post.kind]}</span>
                  </header>

                  <h4 className="social-post-title">{post.title}</h4>
                  {post.body ? <p className="social-post-body">{post.body}</p> : null}

                  {(post.habitName || post.metricLabel) ? (
                    <div className="social-post-tags">
                      {post.habitName ? (
                        <span className="pill">Hábito: {post.habitName}</span>
                      ) : null}
                      {post.metricLabel ? (
                        <span className="pill social-metric-tag">
                          {post.metricLabel}
                        </span>
                      ) : null}
                    </div>
                  ) : null}

                  {post.imageDataUrl ? (
                    <img
                      className="social-post-image"
                      src={post.imageDataUrl}
                      alt={post.title}
                    />
                  ) : null}

                  <div className="social-reactions-bar">
                    {REACTION_ITEMS.map((item) => {
                      const count = post.reactionCounts[item.key] || 0;
                      const active = post.myReaction === item.key;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          className={
                            active
                              ? "social-reaction-btn active"
                              : "social-reaction-btn"
                          }
                          aria-pressed={active}
                          onClick={() =>
                            void handleToggleReaction(post.id, item.key)
                          }
                          title={item.label}
                        >
                          <span>{item.emoji}</span>
                          {count > 0 ? <span>{count}</span> : null}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      className="social-reaction-btn social-fb-share-btn"
                      onClick={() => {
                        void sharePostToFacebook({
                          title: post.title,
                          body: post.body,
                          habitName: post.habitName,
                          metricLabel: post.metricLabel,
                          kind: post.kind,
                        });
                        setStatusMessage(
                          "Abriendo Facebook para compartir tu publicación.",
                        );
                      }}
                    >
                      Compartir en Facebook
                    </button>
                  </div>

                  {post.comments.length > 0 ? (
                    <ul className="social-comments-list">
                      {post.comments.map((comment) => {
                        const isOwnComment =
                          comment.authorId === me?.id ||
                          comment.authorId === state.profile.id;
                        const cName =
                          isOwnComment &&
                          state.profile.displayName &&
                          state.profile.displayName !== "Usuario Quantify"
                            ? state.profile.displayName
                            : comment.authorName;
                        return (
                          <li key={comment.id} className="social-comment-item">
                            <strong>{cName}:</strong>{" "}
                            <span>{comment.body}</span>
                          </li>
                        );
                      })}
                    </ul>
                  ) : null}

                  <form
                    className="social-comment-form"
                    onSubmit={(e) => void handleAddComment(e, post.id)}
                  >
                    <input
                      type="text"
                      maxLength={280}
                      placeholder="Escribe un comentario corto de apoyo..."
                      value={commentDrafts[post.id] || ""}
                      onChange={(e) =>
                        setCommentDrafts((prev) => ({
                          ...prev,
                          [post.id]: e.target.value,
                        }))
                      }
                    />
                    <button
                      type="submit"
                      className="button"
                      disabled={
                        busyAction === `comment-${post.id}` ||
                        !(commentDrafts[post.id] || "").trim()
                      }
                    >
                      Comentar
                    </button>
                  </form>
                </article>
                );
              })
            )}
          </div>

          <aside className="social-side-col">
            <section className="card">
              <div className="social-section-head">
                <h3>
                  Ánimos{" "}
                  {unreadNudgesCount > 0 ? `(${unreadNudgesCount} nuevos)` : ""}
                </h3>
                {unreadNudgesCount > 0 ? (
                  <button
                    type="button"
                    className="button social-tiny-btn"
                    onClick={() => dismissNudgeAlert(true)}
                  >
                    Marcar vistos
                  </button>
                ) : null}
              </div>
              {nudges.length === 0 ? (
                <p className="field-hint">
                  Envía ánimo a tus amigos desde su perfil o desde un reto activo.
                </p>
              ) : (
                <ul className="social-nudges-list">
                  {nudges.slice(0, 8).map((nudge) => {
                    const isOutgoing =
                      nudge.senderId === me?.id ||
                      nudge.senderId === state.profile.id;
                    return (
                      <li
                        key={nudge.id}
                        className={
                          !isOutgoing
                            ? "social-nudge-item incoming"
                            : "social-nudge-item"
                        }
                      >
                        <div className="social-nudge-head">
                          {!isOutgoing ? (
                            <span className="social-mini-avatar" style={{ width: 28, height: 28, fontSize: "0.72rem" }}>
                              {nudge.senderAvatarDataUrl ? (
                                <img src={nudge.senderAvatarDataUrl} alt="" />
                              ) : (
                                initialsOf(nudge.senderName)
                              )}
                            </span>
                          ) : null}
                          <strong>
                            {isOutgoing
                              ? `Enviaste a ${nudge.recipientName}`
                              : `💪 ${nudge.senderName} te dio ánimo`}
                          </strong>
                        </div>
                        <p>{nudge.message}</p>
                        <div className="social-nudge-foot">
                          <small>{formatRelativeDate(nudge.createdAt)}</small>
                          {!isOutgoing ? (
                            <button
                              type="button"
                              className="button social-tiny-btn"
                              disabled={busyAction === `nudge-${nudge.senderId}`}
                              onClick={() =>
                                void handleSendNudge(
                                  nudge.senderId,
                                  nudge.senderName,
                                )
                              }
                            >
                              Devolver ánimo
                            </button>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className="card">
              <h3>Top semanal</h3>
              {leaderboard.slice(0, 4).map((row) => (
                <div
                  key={row.profileId}
                  className={row.isSelf ? "social-mini-rank self" : "social-mini-rank"}
                >
                  <span className="social-rank-num">#{row.rank}</span>
                  <span className="social-rank-name">
                    {row.displayName} {row.isSelf ? "(Tú)" : ""}
                  </span>
                  <strong>{row.score} pts</strong>
                </div>
              ))}
              <button
                type="button"
                className="button social-full-btn"
                onClick={() => setTab("Ranking")}
              >
                Ver ranking y retos
              </button>
            </section>
          </aside>
        </div>
      ) : null}

      {/* TAB 2: AMIGOS Y BUSQUEDA */}
      {!loading && tab === "Amigos" ? (
        <div className="social-stack">
          <div className="social-two-col">
            <section className="card">
              <h3>Buscar por nombre, correo o código</h3>
              <form
                className="social-search-form"
                onSubmit={(e) => void handleSearch(e)}
              >
                <input
                  type="search"
                  placeholder="Ej. Sofía, correo@ejemplo.com o QC-XXXXXX"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                <button
                  type="submit"
                  className="button primary"
                  disabled={searching}
                >
                  {searching ? "Buscando..." : "Buscar"}
                </button>
              </form>

              {searchResults !== null ? (
                <div className="social-search-results">
                  {searchResults.length === 0 ? (
                    <p className="field-hint">
                      No encontramos cuentas con "{searchQuery}". Prueba con su
                      código de amigo `QC-...`.
                    </p>
                  ) : (
                    searchResults.map((user) => (
                      <div key={user.id} className="social-user-row">
                        <button
                          type="button"
                          className="social-author-trigger"
                          onClick={() => void openUserProfile(user)}
                        >
                          <span className="social-mini-avatar">
                            {user.avatarDataUrl ? (
                              <img src={user.avatarDataUrl} alt="" />
                            ) : (
                              initialsOf(user.displayName)
                            )}
                          </span>
                          <span>
                            <strong>{user.displayName}</strong>
                            <small>
                              {user.friendCode} · Nivel {user.level}
                            </small>
                          </span>
                        </button>
                        <div>
                          {user.relation === "friend" ? (
                            <span className="pill">Ya son amigos</span>
                          ) : user.relation === "outgoing" ? (
                            <span className="pill">Solicitud enviada</span>
                          ) : user.relation === "incoming" ? (
                            <button
                              type="button"
                              className="button primary"
                              onClick={() =>
                                user.friendshipId &&
                                void handleRespondFriend(
                                  user.friendshipId,
                                  "accept",
                                )
                              }
                            >
                              Aceptar
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="button primary"
                              disabled={busyAction === "friend-req"}
                              onClick={() =>
                                void handleSendFriendRequest({
                                  targetId: user.id,
                                })
                              }
                            >
                              Agregar amigo
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              ) : null}
            </section>

            <section className="card">
              <h3>Conectar directo por código</h3>
              <p className="field-hint">
                Si un amigo te compartió su código (ej. <code>QC-8F3K2P</code>),
                escríbelo aquí para enviar la invitación al instante.
              </p>
              <form
                className="social-search-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!friendCodeInput.trim()) return;
                  void handleSendFriendRequest({
                    friendCode: friendCodeInput.trim().toUpperCase(),
                  });
                }}
              >
                <input
                  type="text"
                  placeholder="QC-XXXXXX"
                  value={friendCodeInput}
                  onChange={(e) => setFriendCodeInput(e.target.value)}
                />
                <button
                  type="submit"
                  className="button primary"
                  disabled={
                    busyAction === "friend-req" || !friendCodeInput.trim()
                  }
                >
                  Enviar invitación
                </button>
              </form>
            </section>
          </div>

          {incomingRequests.length > 0 ? (
            <section className="card">
              <h3>Solicitudes recibidas ({incomingRequests.length})</h3>
              <div className="social-cards-grid">
                {incomingRequests.map((req) => (
                  <article key={req.id} className="social-friend-card">
                    <div
                      className="social-friend-banner"
                      style={getBannerStyle(
                        req.user.bannerPreset,
                        req.user.bannerCustomUrl,
                      )}
                    />
                    <div className="social-friend-card-body">
                      <button
                        type="button"
                        className="social-author-trigger"
                        onClick={() => void openUserProfile(req.user)}
                      >
                        <span className="social-mini-avatar">
                          {req.user.avatarDataUrl ? (
                            <img src={req.user.avatarDataUrl} alt="" />
                          ) : (
                            initialsOf(req.user.displayName)
                          )}
                        </span>
                        <span>
                          <strong>{req.user.displayName}</strong>
                          <small>
                            {req.user.friendCode} · Nivel {req.user.level}
                          </small>
                        </span>
                      </button>
                      <div className="social-card-actions">
                        <button
                          type="button"
                          className="button primary"
                          disabled={busyAction === `req-${req.id}`}
                          onClick={() =>
                            void handleRespondFriend(req.id, "accept")
                          }
                        >
                          Aceptar
                        </button>
                        <button
                          type="button"
                          className="button"
                          disabled={busyAction === `req-${req.id}`}
                          onClick={() =>
                            void handleRespondFriend(req.id, "decline")
                          }
                        >
                          Rechazar
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ) : null}

          {outgoingRequests.length > 0 ? (
            <section className="card">
              <h3>Solicitudes enviadas ({outgoingRequests.length})</h3>
              <div className="social-search-results">
                {outgoingRequests.map((req) => (
                  <div key={req.id} className="social-user-row">
                    <button
                      type="button"
                      className="social-author-trigger"
                      onClick={() => void openUserProfile(req.user)}
                    >
                      <span className="social-mini-avatar">
                        {initialsOf(req.user.displayName)}
                      </span>
                      <span>
                        <strong>{req.user.displayName}</strong>
                        <small>{req.user.friendCode} · Pendiente</small>
                      </span>
                    </button>
                    <button
                      type="button"
                      className="button"
                      disabled={busyAction === `req-${req.id}`}
                      onClick={() => void handleRespondFriend(req.id, "cancel")}
                    >
                      Cancelar solicitud
                    </button>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <section className="card">
            <h3>Tus amigos ({friends.length})</h3>
            {friends.length === 0 ? (
              <p className="field-hint">
                Todavía no agregas amigos. Comparte tu código{" "}
                <strong>{me?.friendCode}</strong> o búscalos arriba por nombre.
              </p>
            ) : (
              <div className="social-cards-grid">
                {friends.map((friend) => (
                  <article key={friend.id} className="social-friend-card">
                    <div
                      className="social-friend-banner"
                      style={getBannerStyle(
                        friend.bannerPreset,
                        friend.bannerCustomUrl,
                      )}
                    />
                    <div className="social-friend-card-body">
                      <button
                        type="button"
                        className="social-author-trigger"
                        onClick={() => void openUserProfile(friend)}
                      >
                        <span className="social-mini-avatar">
                          {friend.avatarDataUrl ? (
                            <img src={friend.avatarDataUrl} alt="" />
                          ) : (
                            initialsOf(friend.displayName)
                          )}
                        </span>
                        <span>
                          <strong>{friend.displayName}</strong>
                          <small>
                            {friend.friendCode} · Nivel {friend.level}
                          </small>
                        </span>
                      </button>

                      <p className="field-hint social-friend-bio">
                        {friend.bio || "En camino hacia nuevos hábitos diarios."}
                      </p>

                      <div className="social-stat-pills">
                        <span className="pill">
                          🔥 Racha {friend.bestStreak} d
                        </span>
                        <span className="pill">
                          📋 {(friend.sharedHabits ?? []).length} compartidos
                        </span>
                      </div>

                      {friend.showcaseBadges.length > 0 ? (
                        <div className="social-medal-list">
                          {friend.showcaseBadges.slice(0, 3).map((b) => (
                            <span key={b.id} className="social-medal-chip">
                              <span>{b.icon}</span>
                              <span>{b.title}</span>
                            </span>
                          ))}
                        </div>
                      ) : null}

                      <div className="social-card-actions">
                        <button
                          type="button"
                          className="button"
                          onClick={() => void openUserProfile(friend)}
                        >
                          Ver perfil
                        </button>
                        <button
                          type="button"
                          className="button"
                          onClick={() => startChallengeWithFriend(friend.id)}
                        >
                          Retar
                        </button>
                        <button
                          type="button"
                          className="button primary"
                          disabled={busyAction === `nudge-${friend.id}`}
                          onClick={() =>
                            void handleSendNudge(friend.id, friend.displayName)
                          }
                        >
                          Dar ánimo
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}

      {/* TAB 3: RANKING Y RETOS */}
      {!loading && tab === "Ranking" ? (
        <div className="social-stack">
          <section className="card">
            <div className="social-section-head">
              <div>
                <h3>Ranking semanal entre amigos</h3>
                <p className="field-hint">
                  Puntaje calculado con check-ins de los últimos 7 días, retos
                  completados, mejor racha y nivel.
                </p>
              </div>
            </div>

            <div className="social-leaderboard-table">
              {leaderboard.map((entry) => {
                const medal =
                  entry.rank === 1
                    ? "🥇"
                    : entry.rank === 2
                      ? "🥈"
                      : entry.rank === 3
                        ? "🥉"
                        : `#${entry.rank}`;
                return (
                  <div
                    key={entry.profileId}
                    className={
                      entry.isSelf
                        ? "social-leaderboard-row self"
                        : "social-leaderboard-row"
                    }
                  >
                    <span className="social-lb-rank">{medal}</span>
                    <button
                      type="button"
                      className="social-author-trigger"
                      onClick={() => {
                        const target =
                          entry.profileId === me?.id
                            ? me
                            : friends.find((f) => f.id === entry.profileId);
                        if (target) void openUserProfile(target);
                      }}
                    >
                      <span className="social-mini-avatar">
                        {entry.avatarDataUrl ? (
                          <img src={entry.avatarDataUrl} alt="" />
                        ) : (
                          initialsOf(entry.displayName)
                        )}
                      </span>
                      <span>
                        <strong>
                          {entry.displayName} {entry.isSelf ? "(Tú)" : ""}
                        </strong>
                        <small>
                          Nivel {entry.level} · 🔥 {entry.bestStreak}d racha ·{" "}
                          {entry.weeklyCompletedCount} cumplidos esta semana
                        </small>
                      </span>
                    </button>
                    <div className="social-lb-right">
                      <span className="pill">{entry.challengesCompleted} retos</span>
                      <strong className="social-lb-score">{entry.score} pts</strong>
                      {!entry.isSelf ? (
                        <button
                          type="button"
                          className="button"
                          onClick={() =>
                            void handleSendNudge(entry.profileId, entry.displayName)
                          }
                        >
                          Ánimo
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="card">
            <div className="social-section-head">
              <div>
                <h3>Retos de hábitos entre amigos</h3>
                <p className="field-hint">
                  Compite en un hábito específico con metas diarias y duración
                  definida.
                </p>
              </div>
              <button
                type="button"
                className="button primary"
                onClick={() => setShowChallengeForm((v) => !v)}
              >
                {showChallengeForm ? "Cerrar formulario" : "Crear nuevo reto"}
              </button>
            </div>

            {showChallengeForm ? (
              <form
                className="social-challenge-form"
                onSubmit={(e) => void handleCreateChallenge(e)}
              >
                <div className="social-compose-row">
                  <label>
                    Nombre del reto
                    <input
                      type="text"
                      required
                      minLength={3}
                      maxLength={80}
                      placeholder="Ej. 14 días de lectura constante"
                      value={challengeTitle}
                      onChange={(e) => setChallengeTitle(e.target.value)}
                    />
                  </label>
                  <label>
                    Hábito del reto
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={60}
                      placeholder="Ej. Leer libros"
                      value={challengeHabitName}
                      onChange={(e) => setChallengeHabitName(e.target.value)}
                    />
                  </label>
                </div>

                <div className="social-compose-three">
                  <label>
                    Meta diaria
                    <input
                      type="number"
                      min="1"
                      step="1"
                      required
                      value={challengeTarget}
                      onChange={(e) => setChallengeTarget(e.target.value)}
                    />
                  </label>
                  <label>
                    Unidad
                    <input
                      type="text"
                      required
                      maxLength={40}
                      placeholder="páginas, minutos, vasos..."
                      value={challengeUnit}
                      onChange={(e) => setChallengeUnit(e.target.value)}
                    />
                  </label>
                  <label>
                    Duración (días)
                    <input
                      type="number"
                      min="1"
                      max="90"
                      required
                      value={challengeDuration}
                      onChange={(e) => setChallengeDuration(e.target.value)}
                    />
                  </label>
                </div>

                <label>
                  Reglas o motivación (opcional)
                  <input
                    type="text"
                    maxLength={240}
                    placeholder="Ej. Registrar evidencia antes de las 10:00 p. m."
                    value={challengeDesc}
                    onChange={(e) => setChallengeDesc(e.target.value)}
                  />
                </label>

                <fieldset className="social-invitees-box">
                  <legend>Invitar amigos al reto</legend>
                  {friends.length === 0 ? (
                    <p className="field-hint">
                      Agrega amigos primero para invitarlos (también puedes
                      iniciar el reto solo).
                    </p>
                  ) : (
                    <div className="social-invitees-grid">
                      {friends.map((friend) => {
                        const checked = selectedInvitees.includes(friend.id);
                        return (
                          <label
                            key={friend.id}
                            className={
                              checked
                                ? "social-invite-chip checked"
                                : "social-invite-chip"
                            }
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) =>
                                setSelectedInvitees((prev) =>
                                  e.target.checked
                                    ? [...prev, friend.id]
                                    : prev.filter((id) => id !== friend.id),
                                )
                              }
                            />
                            <span>{friend.displayName}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </fieldset>

                <div className="social-compose-footer">
                  <button
                    type="button"
                    className="button"
                    onClick={() => setShowChallengeForm(false)}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="button primary"
                    disabled={busyAction === "create-challenge"}
                  >
                    {busyAction === "create-challenge"
                      ? "Creando reto..."
                      : "Lanzar reto"}
                  </button>
                </div>
              </form>
            ) : null}

            {challenges.length === 0 ? (
              <p className="field-hint">
                No hay retos activos todavía. Crea uno y reta a tus amigos a
                mantener su racha.
              </p>
            ) : (
              <div className="social-challenges-list">
                {challenges.map((challenge) => (
                  <article key={challenge.id} className="social-challenge-card">
                    <div className="social-challenge-head">
                      <div>
                        <h4>{challenge.title}</h4>
                        <p className="field-hint">
                          Hábito: <strong>{challenge.habitName}</strong> · Meta:{" "}
                          {challenge.targetValue} {challenge.unit}/día ·{" "}
                          {challenge.durationDays} días ({challenge.startDate} al{" "}
                          {challenge.endDate})
                        </p>
                        {challenge.description ? (
                          <p className="social-post-body">
                            {challenge.description}
                          </p>
                        ) : null}
                      </div>
                      <div className="social-stat-pills">
                        <span
                          className={
                            challenge.status === "completed"
                              ? "pill social-winner-pill"
                              : "pill"
                          }
                        >
                          {challenge.status === "completed"
                            ? `🏆 Completado${challenge.winnerName ? ` · ${challenge.winnerName}` : ""}`
                            : "Activo"}
                        </span>
                      </div>
                    </div>

                    {challenge.myStatus === "invited" ? (
                      <div className="social-challenge-invite-bar">
                        <span>
                          <strong>{challenge.creatorName}</strong> te invitó a
                          competir en este reto.
                        </span>
                        <div className="social-card-actions">
                          <button
                            type="button"
                            className="button primary"
                            disabled={busyAction === `ch-resp-${challenge.id}`}
                            onClick={() =>
                              void handleRespondChallenge(challenge.id, "accept")
                            }
                          >
                            Aceptar reto
                          </button>
                          <button
                            type="button"
                            className="button"
                            disabled={busyAction === `ch-resp-${challenge.id}`}
                            onClick={() =>
                              void handleRespondChallenge(challenge.id, "decline")
                            }
                          >
                            Declinar
                          </button>
                        </div>
                      </div>
                    ) : null}

                    <div className="social-participants-list">
                      {challenge.participants.map((p, idx) => (
                        <div key={p.profileId} className="social-participant-row">
                          <div className="social-participant-meta">
                            <span className="social-rank-num">#{idx + 1}</span>
                            <strong>
                              {p.displayName}{" "}
                              {p.profileId === me?.id ? "(Tú)" : ""}
                            </strong>
                            <small>
                              {p.status === "invited"
                                ? "Invitado"
                                : p.status === "declined"
                                  ? "Declinó"
                                  : `${p.completedDays}/${challenge.durationDays} días · ${p.totalProgress} ${challenge.unit}`}
                            </small>
                          </div>
                          <div className="social-participant-bar-wrap">
                            <div className="social-progress-track">
                              <div
                                className="social-progress-fill"
                                style={{ width: `${p.progressPct}%` }}
                              />
                            </div>
                            <span className="social-pct-label">
                              {p.progressPct}%
                            </span>
                            {p.profileId !== me?.id && p.status === "accepted" ? (
                              <button
                                type="button"
                                className="button social-tiny-btn"
                                onClick={() =>
                                  void handleSendNudge(
                                    p.profileId,
                                    p.displayName,
                                    challenge.id,
                                  )
                                }
                              >
                                Ánimo
                              </button>
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>

                    {challenge.myStatus === "accepted" &&
                    challenge.status === "active" ? (
                      <div className="social-challenge-progress-bar">
                        <label>
                          <span>Avance de hoy ({challenge.unit}):</span>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            placeholder={String(challenge.targetValue)}
                            value={challengeProgressInputs[challenge.id] ?? ""}
                            onChange={(e) =>
                              setChallengeProgressInputs((prev) => ({
                                ...prev,
                                [challenge.id]: e.target.value,
                              }))
                            }
                          />
                        </label>
                        <button
                          type="button"
                          className="button primary"
                          disabled={busyAction === `ch-prog-${challenge.id}`}
                          onClick={() => void handleRecordChallengeProgress(challenge)}
                        >
                          {busyAction === `ch-prog-${challenge.id}`
                            ? "Guardando..."
                            : "Registrar en reto"}
                        </button>
                      </div>
                    ) : null}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}

      {/* USER PROFILE MODAL (Portaled to document.body so it stays centered in viewport from anywhere on the page) */}
      {selectedProfile && typeof document !== "undefined"
        ? createPortal(
            <div
              className="social-modal-backdrop"
              role="dialog"
              aria-modal="true"
              aria-label={`Perfil de ${selectedProfile.displayName}`}
              onClick={(e) => {
                if (e.target === e.currentTarget) setSelectedProfile(null);
              }}
            >
              <div className="card social-profile-modal">
                <div
                  className="social-modal-banner"
                  style={getBannerStyle(
                    selectedProfile.bannerPreset,
                    selectedProfile.bannerCustomUrl,
                  )}
                >
                  <button
                    type="button"
                    className="icon-button social-modal-close"
                    aria-label="Cerrar perfil"
                    onClick={() => setSelectedProfile(null)}
                  >
                    <Icon name="cancelar" />
                  </button>
                </div>

                <div className="social-modal-body">
                  <div className="social-hero-identity">
                    <div className="social-avatar-frame">
                      {selectedProfile.avatarDataUrl ? (
                        <img
                          src={selectedProfile.avatarDataUrl}
                          alt={selectedProfile.displayName}
                        />
                      ) : (
                        <span>{initialsOf(selectedProfile.displayName)}</span>
                      )}
                    </div>
                    <div>
                      <h3>{selectedProfile.displayName}</h3>
                      <p className="field-hint">
                        {selectedProfile.friendCode}
                        {selectedProfile.occupation
                          ? ` · ${selectedProfile.occupation}`
                          : ""}
                        {selectedProfile.institution
                          ? ` · ${selectedProfile.institution}`
                          : ""}
                      </p>
                      <p className="social-post-body">
                        {selectedProfile.bio ||
                          "Construyendo hábitos sostenibles en Quantify Core."}
                      </p>
                    </div>
                  </div>

                  <div className="social-stat-pills">
                    <span className="pill">
                      Nivel {selectedProfile.level} · {selectedProfile.xp} XP
                    </span>
                    <span className="pill social-streak-pill">
                      🔥 Mejor racha: {selectedProfile.bestStreak} días
                    </span>
                    <span className="pill">
                      🏅 {selectedProfile.achievementsCount} logros
                    </span>
                  </div>

                  {((selectedProfile.unlockedBadges?.length
                    ? selectedProfile.unlockedBadges
                    : selectedProfile.showcaseBadges) ?? []).length > 0 ? (
                    <div className="social-modal-section">
                      <h4>
                        Logros y medallas (
                        {
                          ((selectedProfile.unlockedBadges?.length
                            ? selectedProfile.unlockedBadges
                            : selectedProfile.showcaseBadges) ?? []).length
                        }
                        )
                      </h4>
                      <div className="social-medal-list">
                        {(selectedProfile.unlockedBadges?.length
                          ? selectedProfile.unlockedBadges
                          : selectedProfile.showcaseBadges
                        ).map((b) => (
                          <span key={b.id} className="social-medal-chip">
                            <span>{b.icon}</span>
                            <span>{b.title}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <div className="social-modal-section">
                    <h4>Hábitos compartidos</h4>
                    {profileLoading ? (
                      <p className="field-hint">Cargando perfil completo...</p>
                    ) : selectedProfile.relation !== "friend" &&
                      selectedProfile.relation !== "self" ? (
                      <p className="field-hint">
                        Los hábitos compartidos son visibles únicamente al conectar
                        como amigos.
                      </p>
                    ) : (selectedProfile.sharedHabits ?? []).length === 0 ? (
                      <p className="field-hint">
                        Este usuario mantiene todos sus hábitos privados por el
                        momento.
                      </p>
                    ) : (
                      <ul className="social-shared-habits-list">
                        {(selectedProfile.sharedHabits ?? []).map((sh) => {
                          const pct = Math.min(
                            100,
                            Math.round(
                              (sh.valueToday / Math.max(1, sh.targetValue)) * 100,
                            ),
                          );
                          return (
                            <li key={sh.id} className="social-shared-habit-item">
                              <div>
                                <strong>{sh.name}</strong>
                                <span>
                                  Hoy: {sh.valueToday} / {sh.targetValue} {sh.unit}
                                  {sh.currentStreak > 0
                                    ? ` · 🔥 ${sh.currentStreak}d cumplidos`
                                    : ""}
                                </span>
                              </div>
                              <div className="social-progress-track">
                                <div
                                  className="social-progress-fill"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>

                  {(selectedProfile.relation === "friend" ||
                    selectedProfile.relation === "self") ? (
                    <div className="social-modal-section">
                      <h4>Publicaciones en el muro</h4>
                      {(() => {
                        const modalPosts =
                          selectedProfile.recentPosts ??
                          feed.filter((p) => p.authorId === selectedProfile.id);
                        if (profileLoading && modalPosts.length === 0) {
                          return (
                            <p className="field-hint">
                              Cargando publicaciones...
                            </p>
                          );
                        }
                        if (modalPosts.length === 0) {
                          return (
                            <p className="field-hint">
                              Aún no tiene publicaciones compartidas en el muro.
                            </p>
                          );
                        }
                        return (
                          <ul className="social-shared-habits-list">
                            {modalPosts.slice(0, 6).map((p) => (
                              <li key={p.id} className="social-shared-habit-item">
                                <div>
                                  <strong>{p.title}</strong>
                                  <small className="field-hint">
                                    {formatRelativeDate(p.createdAt)}
                                  </small>
                                </div>
                                {p.body ? (
                                  <p className="field-hint" style={{ margin: 0 }}>
                                    {p.body}
                                  </p>
                                ) : null}
                                {(p.habitName || p.metricLabel) ? (
                                  <div className="social-post-tags">
                                    {p.habitName ? (
                                      <span className="pill">{p.habitName}</span>
                                    ) : null}
                                    {p.metricLabel ? (
                                      <span className="pill social-metric-tag">
                                        {p.metricLabel}
                                      </span>
                                    ) : null}
                                  </div>
                                ) : null}
                              </li>
                            ))}
                          </ul>
                        );
                      })()}
                    </div>
                  ) : null}

                  {selectedProfile.relation === "friend" ? (
                    <div className="social-modal-nudge">
                      <input
                        type="text"
                        maxLength={200}
                        placeholder={`Escribe un mensaje breve de ánimo para ${selectedProfile.displayName}...`}
                        value={nudgeDraft}
                        onChange={(e) => setNudgeDraft(e.target.value)}
                      />
                      <button
                        type="button"
                        className="button primary"
                        disabled={busyAction === `nudge-${selectedProfile.id}`}
                        onClick={() =>
                          void handleSendNudge(
                            selectedProfile.id,
                            selectedProfile.displayName,
                            null,
                            nudgeDraft,
                          )
                        }
                      >
                        Dar ánimo
                      </button>
                    </div>
                  ) : null}

                  <footer className="social-modal-footer">
                    {selectedProfile.relation === "friend" ? (
                      <>
                        <button
                          type="button"
                          className="button"
                          onClick={() =>
                            void handleRemoveFriend(
                              selectedProfile.id,
                              selectedProfile.displayName,
                            )
                          }
                        >
                          Eliminar amigo
                        </button>
                        <button
                          type="button"
                          className="button primary"
                          onClick={() =>
                            startChallengeWithFriend(selectedProfile.id)
                          }
                        >
                          Retar en un hábito
                        </button>
                      </>
                    ) : selectedProfile.relation === "none" ? (
                      <button
                        type="button"
                        className="button primary"
                        onClick={() =>
                          void handleSendFriendRequest({
                            targetId: selectedProfile.id,
                          })
                        }
                      >
                        Enviar solicitud de amistad
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="button"
                      onClick={() => setSelectedProfile(null)}
                    >
                      Cerrar
                    </button>
                  </footer>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
