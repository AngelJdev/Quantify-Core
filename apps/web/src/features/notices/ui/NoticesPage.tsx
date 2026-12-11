import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useDemo } from "@/app/DemoProvider";
import { getHabitSlug } from "@/features/habits/data/model";
import {
  apiGetNotices,
  apiGetReminders,
  apiMarkNoticeRead,
  apiSaveReminder,
} from "@/shared/api/client";
import type { NoticeRecord, ReminderRule, ReminderUpdate } from "@/shared/api/schema";
import { Icon, type IconName } from "@/shared/ui/Icon";

const weekdays = [
  ["1", "L"],
  ["2", "M"],
  ["3", "X"],
  ["4", "J"],
  ["5", "V"],
  ["6", "S"],
  ["7", "D"],
] as const;

const noticeIcons: Record<NoticeRecord["kind"], IconName> = {
  reminder: "recordatorio",
  achievement: "confirmado",
  system: "informacion",
};

export function NoticesPage() {
  const { state, habits } = useDemo();
  const [notices, setNotices] = useState<NoticeRecord[]>([]);
  const [rules, setRules] = useState<ReminderRule[]>([]);
  const [drafts, setDrafts] = useState<Record<string, ReminderUpdate>>({});
  const [loading, setLoading] = useState(false);
  const [savingHabitId, setSavingHabitId] = useState<string | null>(null);
  const [savingNoticeId, setSavingNoticeId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const activeHabits = useMemo(
    () => habits.filter((habit) => habit.status === "active"),
    [habits],
  );

  useEffect(() => {
    if (!state.session) return;
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    void Promise.all([
      apiGetNotices(controller.signal),
      apiGetReminders(controller.signal),
    ])
      .then(([noticeResponse, reminderResponse]) => {
        if (controller.signal.aborted) return;
        setNotices(noticeResponse.items);
        setRules(reminderResponse.items);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : "No se pudieron cargar los avisos.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [state.session]);

  function reminderDraft(habitId: string): ReminderUpdate {
    const draft = drafts[habitId];
    if (draft) return draft;
    const saved = rules.find((rule) => rule.habitId === habitId);
    const habit = activeHabits.find((item) => item.id === habitId);
    return {
      habitId,
      time: saved?.time ?? "09:00",
      weekdays: saved?.weekdays ?? habit?.schedule.weekdays ?? [1, 2, 3, 4, 5, 6, 7],
      channel: saved?.channel ?? "in-app",
      enabled: saved?.enabled ?? false,
    };
  }

  function changeDraft(habitId: string, patch: Partial<ReminderUpdate>) {
    setDrafts((current) => ({
      ...current,
      [habitId]: { ...reminderDraft(habitId), ...patch },
    }));
    setMessage(null);
  }

  async function saveReminder(habitId: string) {
    setSavingHabitId(habitId);
    setError(null);
    setMessage(null);
    try {
      const saved = await apiSaveReminder(reminderDraft(habitId));
      setRules((current) => [saved, ...current.filter((rule) => rule.habitId !== habitId)]);
      setDrafts((current) => {
        const next = { ...current };
        delete next[habitId];
        return next;
      });
      setMessage(`Recordatorio de "${saved.habitName}" guardado por la API.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo guardar el recordatorio.");
    } finally {
      setSavingHabitId(null);
    }
  }

  async function markRead(notice: NoticeRecord) {
    if (notice.read) return;
    setSavingNoticeId(notice.id);
    setError(null);
    try {
      await apiMarkNoticeRead(notice.id);
      setNotices((current) =>
        current.map((item) => item.id === notice.id ? { ...item, read: true } : item),
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo actualizar el aviso.");
    } finally {
      setSavingNoticeId(null);
    }
  }

  if (!state.session) {
    return (
      <section className="card">
        <h2>Centro de avisos</h2>
        <p>Inicia sesión con Keycloak para consultar avisos y guardar recordatorios propios.</p>
        <Link className="button primary" to="/login">Iniciar sesión</Link>
      </section>
    );
  }

  return (
    <div className="stack">
      <section className="card">
        <div className="section-heading">
          <div>
            <h2>Tu centro de avisos</h2>
            <p>{notices.filter((notice) => !notice.read).length} sin leer · fuente: API</p>
          </div>
          <button
            type="button"
            className="button secondary"
            disabled={loading}
            onClick={() => {
              const controller = new AbortController();
              setLoading(true);
              void apiGetNotices(controller.signal)
                .then((response) => setNotices(response.items))
                .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "No se pudieron recargar los avisos."))
                .finally(() => setLoading(false));
            }}
          >
            Actualizar
          </button>
        </div>
        {loading && <p role="status">Consultando avisos confirmados…</p>}
        {error && <p role="alert">{error}</p>}
        {message && <p role="status">{message}</p>}
        {!loading && notices.length === 0 && <p role="status">No hay avisos para mostrar.</p>}
        <ul className="stack" aria-label="Avisos de la API">
          {notices.map((notice) => {
            const habit = notice.habitId
              ? habits.find((item) => item.id === notice.habitId)
              : undefined;
            return (
              <li className={`notice-row ${notice.read ? "" : "unread"}`} key={notice.id}>
                <span className="symbol blue"><Icon name={noticeIcons[notice.kind]} /></span>
                <div>
                  <div className="row-between">
                    <h3>{notice.title}</h3>
                    <time dateTime={notice.createdAt}>{new Date(notice.createdAt).toLocaleString("es-MX")}</time>
                  </div>
                  <p>{notice.body}</p>
                  {habit && <Link to={`/detalle/${getHabitSlug(habit)}`}>Abrir hábito</Link>}
                  {!notice.read && (
                    <button
                      type="button"
                      className="text-link"
                      disabled={savingNoticeId === notice.id}
                      onClick={() => void markRead(notice)}
                    >
                      {savingNoticeId === notice.id ? "Guardando…" : "Marcar como leído"}
                    </button>
                  )}
                  {notice.read && <span className="caption">Leído</span>}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card form-card">
        <h2>Horarios y canales</h2>
        <p>Las reglas se guardan en la API para tu cuenta. La entrega de notificaciones externas depende de los workers pendientes.</p>
        {activeHabits.length === 0 && <p role="status">Crea un hábito activo para configurar un recordatorio.</p>}
        {activeHabits.map((habit) => {
          const draft = reminderDraft(habit.id);
          return (
            <form
              className="card stack"
              key={habit.id}
              onSubmit={(event) => {
                event.preventDefault();
                void saveReminder(habit.id);
              }}
            >
              <h3>{habit.name}</h3>
              <label>
                Hora local
                <input
                  type="time"
                  required
                  value={draft.time}
                  onChange={(event) => changeDraft(habit.id, { time: event.target.value })}
                />
              </label>
              <fieldset>
                <legend>Días de la semana</legend>
                <div className="form-actions">
                  {weekdays.map(([day, label]) => {
                    const number = Number(day);
                    return (
                      <label key={day}>
                        <input
                          type="checkbox"
                          checked={draft.weekdays.includes(number)}
                          onChange={(event) => {
                            const selected = event.target.checked
                              ? [...draft.weekdays, number]
                              : draft.weekdays.filter((value) => value !== number);
                            changeDraft(habit.id, { weekdays: selected.sort((a, b) => a - b) });
                          }}
                        />
                        {label}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
              <label>
                Canal
                <select
                  value={draft.channel}
                  onChange={(event) => changeDraft(habit.id, { channel: event.target.value as ReminderUpdate["channel"] })}
                >
                  <option value="in-app">Dentro de la app</option>
                  <option value="email">Correo</option>
                </select>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={draft.enabled}
                  onChange={(event) => changeDraft(habit.id, { enabled: event.target.checked })}
                />
                Recordatorio activo
              </label>
              {draft.weekdays.length === 0 && <p role="alert">Selecciona al menos un día.</p>}
              <button
                className="button primary"
                disabled={savingHabitId === habit.id || draft.weekdays.length === 0}
              >
                {savingHabitId === habit.id ? "Guardando…" : "Guardar recordatorio"}
              </button>
              {rules.some((rule) => rule.habitId === habit.id) && (
                <p className="caption">Última actualización confirmada por API: {rules.find((rule) => rule.habitId === habit.id)?.updatedAt}</p>
              )}
            </form>
          );
        })}
      </section>
    </div>
  );
}
