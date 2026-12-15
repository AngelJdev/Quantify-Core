import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useDemo } from "@/app/DemoProvider";
import { FIXTURE_DATE } from "@/shared/fixtures/demo";
import { BottomSheet } from "@/shared/ui/BottomSheet";
import { formatQuantity } from "../data/units";
import { StatePanel } from "@/shared/ui/StatePanel";
import { Icon } from "@/shared/ui/Icon";
import "./habits-mobile.css";
import {
  findHabitByParam,
  getHabitSlug,
  validateDraft,
  weekdayLabels,
  type HabitDraft,
  type HabitView,
} from "../data/model";
import { getBusinessDateInZone } from "@/shared/api/client";
import { ApiClientError } from "@/shared/api/ports";
import { clearDraft, readDraft, writeDraft } from "@/shared/api/draftStorage";

type StoredHabitDraft = {
  draft: HabitDraft;
  attempt: { fingerprint: string; key: string } | null;
};

function isStoredHabitDraft(value: unknown): value is StoredHabitDraft {
  if (!value || typeof value !== "object") return false;
  const stored = value as Record<string, unknown>;
  if (!stored.draft || typeof stored.draft !== "object") return false;
  const draft = stored.draft as Record<string, unknown>;
  if (!draft.dto || typeof draft.dto !== "object") return false;
  const dto = draft.dto as Record<string, unknown>;
  if (!dto.schedule || typeof dto.schedule !== "object") return false;
  const schedule = dto.schedule as Record<string, unknown>;
  const attempt = stored.attempt;
  return typeof dto.name === "string" &&
    typeof dto.targetValue === "number" &&
    typeof dto.unit === "string" &&
    typeof dto.timeZone === "string" &&
    Array.isArray(schedule.weekdays) &&
    typeof schedule.effectiveFrom === "string" &&
    typeof draft.detail === "string" &&
    typeof draft.intention === "string" &&
    ["blue", "cyan", "emerald"].includes(String(draft.color)) &&
    typeof draft.icon === "string" &&
    (attempt === null || (
      typeof attempt === "object" &&
      typeof (attempt as Record<string, unknown>).fingerprint === "string" &&
      typeof (attempt as Record<string, unknown>).key === "string"
    ));
}

const DAY_SHORT = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const DAY_INITIAL = ["L", "M", "X", "J", "V", "S", "D"];

export function HabitEditorPage() {
  const { habitId } = useParams(),
    { habits, saveHabit, reloadHabit, state } = useDemo(),
    navigate = useNavigate();
  const [saveError, setSaveError] = useState<string | null>(null);
  const [versionConflict, setVersionConflict] = useState(false);
  const habit = findHabitByParam(habits, habitId);
  if (habitId && !habit)
    return (
      <StatePanel
        title="Este hábito no está disponible"
        description="No existe en los registros actuales."
        to="/habitos"
        action="Mis hábitos"
      />
    );
  if (habit?.status === "archived")
    return (
      <StatePanel
        title="Hábito archivado"
        description="El historial se conserva; la edición no está disponible."
        to={`/detalle/${getHabitSlug(habit)}`}
      />
    );
  return (
    <Editor
      key={habit?.id || "new"}
      habit={habit}
      externalError={saveError}
      sessionSubject={state.session?.subject || "demo"}
      versionConflict={versionConflict}
      onReloadConflict={async () => {
        if (!habit) return;
        try {
          await reloadHabit(habit.id);
          setVersionConflict(false);
          setSaveError(null);
        } catch (cause) {
          setSaveError(cause instanceof Error ? cause.message : "No se pudo recargar la versión vigente.");
        }
      }}
      onSave={async (draft, idempotencyKey) => {
        setSaveError(null);
        setVersionConflict(false);
        try {
          const savedSlug = await saveHabit(habit?.id, draft, idempotencyKey);
          navigate(`/detalle/${savedSlug}`);
          return true;
        } catch (err) {
          const conflict = err instanceof ApiClientError && err.status === 409 && err.code === "VERSION_CONFLICT";
          setVersionConflict(conflict);
          setSaveError(conflict
            ? "Este hábito cambió en otro dispositivo. Carga la versión vigente; tu borrador se conservará para reintentar."
            : err instanceof Error ? err.message : "No se pudo guardar el hábito.");
          return false;
        }
      }}
    />
  );
}

function Editor({
  habit,
  externalError,
  versionConflict,
  sessionSubject,
  onReloadConflict,
  onSave,
}: {
  habit?: HabitView;
  externalError?: string | null;
  versionConflict: boolean;
  sessionSubject: string;
  onReloadConflict: () => Promise<void>;
  onSave: (draft: HabitDraft, idempotencyKey: string) => Promise<boolean>;
}) {
  const { state } = useDemo();
  const navigate = useNavigate();
  const [previewOpen, setPreviewOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const defaultDate = state.session
    ? getBusinessDateInZone(state.profile.timeZone || "America/Mexico_City")
    : FIXTURE_DATE;
  const [draft, setDraft] = useState<HabitDraft>({
    dto: {
      name: habit?.name ?? "",
      targetValue: habit?.target ?? 20,
      unit: habit?.unit ?? "min",
      schedule: habit?.schedule ?? {
        weekdays: [1, 2, 3, 4, 5, 6, 7],
        effectiveFrom: defaultDate,
      },
      timeZone:
        habit?.timeZone ?? state.profile.timeZone ?? "America/Mexico_City",
    },
    detail:
      habit?.detail && habit.detail !== "Rutina de ejemplo"
        ? habit.detail
        : "Por la mañana",
    intention: habit?.intention ?? "",
    color: habit?.color ?? "blue",
    icon: habit?.icon ?? "habitos",
  });
  const initialDraft = useRef<string | null>(null);
  const draftStorageKey = `qc:habit-draft:${sessionSubject}:${habit?.id || "new"}`;
  const { sharedHabitIds: editorSharedHabitIds, setHabitShared } = useDemo();
  const [saveAttempt, setSaveAttempt] = useState<StoredHabitDraft["attempt"]>(null);
  const [restoredDraftKey, setRestoredDraftKey] = useState<string | null>(null);
  const [draftSaved, setDraftSaved] = useState(false);
  const [draftStorageError, setDraftStorageError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const summary = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (restoredDraftKey === draftStorageKey) return;
    try {
      const saved = readDraft(draftStorageKey, isStoredHabitDraft);
      if (saved) {
        setDraft(saved.draft);
        setSaveAttempt(saved.attempt);
      } else {
        setSaveAttempt(null);
      }
      setDraftStorageError(null);
    } catch (cause) {
      setDraftStorageError(cause instanceof Error ? cause.message : "No se pudo recuperar el borrador.");
    }
    setRestoredDraftKey(draftStorageKey);
  }, [draftStorageKey, restoredDraftKey]);

  useEffect(() => {
    if (restoredDraftKey !== draftStorageKey) return;
    try {
      if (draftSaved) {
        clearDraft(draftStorageKey);
        return;
      }
      writeDraft(draftStorageKey, { draft, attempt: saveAttempt } satisfies StoredHabitDraft);
      setDraftStorageError(null);
    } catch (cause) {
      setDraftStorageError(cause instanceof Error ? cause.message : "No se pudo conservar el borrador en esta pestaña.");
    }
  }, [draft, draftSaved, draftStorageKey, restoredDraftKey, saveAttempt]);

  // Cambios sin guardar respecto a lo que se abrió (o al borrador restaurado).
  const serialized = JSON.stringify(draft);
  if (restoredDraftKey === draftStorageKey && initialDraft.current === null) initialDraft.current = serialized;
  const dirty = !draftSaved && initialDraft.current !== null && initialDraft.current !== serialized;
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const leave = () => {
    try {
      clearDraft(draftStorageKey);
    } catch (cause) {
      setDraftStorageError(cause instanceof Error ? cause.message : "No se pudo descartar el borrador.");
    }
    navigate(habit ? `/detalle/${getHabitSlug(habit)}` : "/habitos");
  };

  const updateDraft = (next: HabitDraft) => {
    setDraftSaved(false);
    setDraft(next);
  };
  const update = (dto: Partial<HabitDraft["dto"]>) =>
    updateDraft({ ...draft, dto: { ...draft.dto, ...dto } });

  function setPresetDays(days: number[]) {
    update({
      schedule: {
        ...draft.dto.schedule,
        weekdays: days,
      },
    });
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    // Safari no enfoca un botón al pulsarlo; sin esto la hoja no devuelve el foco al abrirla desde aquí.
    (e.nativeEvent as SubmitEvent).submitter?.focus();
    const next = validateDraft(draft);
    setErrors(next);
    if (Object.keys(next).length) {
      requestAnimationFrame(() => summary.current?.focus());
      return;
    }
    setPreviewOpen(true);
  }

  const selectedDaysCount = draft.dto.schedule.weekdays.length;
  const selectedDaysNames =
    selectedDaysCount === 7
      ? "Todos los días de la semana"
      : selectedDaysCount === 0
        ? "Ningún día seleccionado"
        : draft.dto.schedule.weekdays.map((d) => weekdayLabels[d - 1]).join(", ");

  if (restoredDraftKey !== draftStorageKey) {
    return <p role="status">Cargando borrador de esta cuenta…</p>;
  }

  return (
    <>
      <form className="card qc-habit-editor-form" noValidate onSubmit={submit}>
        <div className="section-heading">
          <div>
            <span className="eyebrow">
              {habit ? "ACTUALIZAR RUTINA" : "NUEVA RUTINA"}
            </span>
            <h2>{habit ? "Ajusta tu rutina" : "Diseña tu hábito"}</h2>
            <p>
              Configura el nombre, tu meta diaria y los días en los que deseas
              practicarlo.
            </p>
          </div>
          <span className={`symbol ${draft.color}`}>
            <Icon name={draft.icon} />
          </span>
        </div>

        {(Object.keys(errors).length > 0 || externalError) && (
          <div
            className="form-note error"
            ref={summary}
            tabIndex={-1}
            role="alert"
          >
            <p>{externalError || "Revisa los campos indicados."}</p>
            {versionConflict && (
              <button
                type="button"
                className="button secondary"
                onClick={() => void onReloadConflict()}
              >
                Cargar versión vigente y conservar borrador
              </button>
            )}
            {draftStorageError && <p role="alert">{draftStorageError}</p>}
            {!draftStorageError && <p className="caption">Borrador conservado en esta pestaña; no se guardan tokens.</p>}
            {Object.keys(errors).length > 0 && (
              <ul>
                {Object.entries(errors).map(([key, error]) => (
                  <li key={key}>{error}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="qc-editor-fields">
          <div className="qc-field-group">
            <label htmlFor="habit-name">Nombre del hábito</label>
            <input
              id="habit-name"
              required
              maxLength={80}
              autoComplete="off"
              enterKeyHint="next"
              placeholder="Ej. Lectura enfocada, Hidratación, Caminata..."
              value={draft.dto.name}
              aria-invalid={!!errors.name}
              aria-describedby={errors.name ? "name-error" : undefined}
              onChange={(e) => update({ name: e.target.value })}
            />
            {errors.name && (
              <p id="name-error" className="field-error">
                {errors.name}
              </p>
            )}
          </div>

          <div className="qc-form-row-2">
            <div className="qc-field-group">
              <label htmlFor="habit-target">Meta diaria</label>
              <input
                id="habit-target"
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                required
                value={
                  Number.isNaN(draft.dto.targetValue) ? "" : draft.dto.targetValue
                }
                aria-invalid={!!errors.target}
                aria-describedby={errors.target ? "target-error" : undefined}
                onChange={(e) => update({ targetValue: e.target.valueAsNumber })}
              />
              {errors.target && (
                <p id="target-error" className="field-error">
                  {errors.target}
                </p>
              )}
            </div>
            <div className="qc-field-group">
              <label htmlFor="habit-unit">Unidad</label>
              <span className="qc-select"><select
                id="habit-unit"
                value={draft.dto.unit}
                onChange={(e) => update({ unit: e.target.value })}
              >
                <option value="min">minutos</option>
                <option value="vasos">vasos</option>
                <option value="pasos">pasos</option>
                <option value="veces">veces</option>
                <option value="páginas">páginas</option>
                <option value="km">kilómetros</option>
                <option value="horas">horas</option>
              </select></span>
            </div>
          </div>

          <label className="habit-share-card" htmlFor="habit-share-friends">
            <input
              id="habit-share-friends"
              type="checkbox"
              checked={
                draft.sharedWithFriends ??
                (habit ? editorSharedHabitIds.includes(habit.id) : false)
              }
              onChange={(e) => {
                const checked = e.target.checked;
                updateDraft({
                  ...draft,
                  sharedWithFriends: checked,
                });
                if (habit?.id) {
                  void setHabitShared(habit.id, checked);
                }
              }}
            />
            <span>
              <strong>Compartir avance con amigos</strong>
              <span className="field-hint" style={{ display: "block", marginTop: "2px" }}>
                Desactivado por defecto. Si lo activas, tus amigos aceptados
                podrán ver este hábito y su progreso diario en tu perfil social.
              </span>
            </span>
          </label>

          <fieldset
            className="qc-days-fieldset"
            aria-describedby={errors.days ? "days-error" : undefined}
          >
            <div className="qc-days-header">
              <legend>¿Qué días quieres dedicarle?</legend>
              <div className="qc-days-presets">
                <button
                  type="button"
                  className={`qc-preset-chip ${selectedDaysCount === 7 ? "is-active" : ""}`}
                  onClick={() => setPresetDays([1, 2, 3, 4, 5, 6, 7])}
                >
                  Todos
                </button>
                <button
                  type="button"
                  className={`qc-preset-chip ${draft.dto.schedule.weekdays.join(",") === "1,2,3,4,5" ? "is-active" : ""}`}
                  onClick={() => setPresetDays([1, 2, 3, 4, 5])}
                >
                  Lun – Vie
                </button>
                <button
                  type="button"
                  className={`qc-preset-chip ${draft.dto.schedule.weekdays.join(",") === "6,7" ? "is-active" : ""}`}
                  onClick={() => setPresetDays([6, 7])}
                >
                  Fin de semana
                </button>
              </div>
            </div>

            <div className="day-picker qc-glowing-day-picker">
              {weekdayLabels.map((day, i) => {
                const dayNum = i + 1;
                const isSelected = draft.dto.schedule.weekdays.includes(dayNum);
                return (
                  <label
                    key={day}
                    className={`qc-day-tile ${isSelected ? "is-selected" : ""}`}
                  >
                    <input
                      type="checkbox"
                      aria-label={day}
                      checked={isSelected}
                      onChange={(e) =>
                        update({
                          schedule: {
                            ...draft.dto.schedule,
                            weekdays: e.target.checked
                              ? [...draft.dto.schedule.weekdays, dayNum].sort()
                              : draft.dto.schedule.weekdays.filter(
                                  (d) => d !== dayNum,
                                ),
                          },
                        })
                      }
                    />
                    <span className="qc-day-initial">{DAY_INITIAL[i]}</span>
                    <small className="qc-day-short">{DAY_SHORT[i]}</small>
                    <i className="qc-day-dot" aria-hidden="true">
                      {isSelected ? "✓" : ""}
                    </i>
                  </label>
                );
              })}
            </div>

            <p className="qc-days-summary">
              <strong>
                {selectedDaysCount} {selectedDaysCount === 1 ? "día activo" : "días activos"}:
              </strong>{" "}
              {selectedDaysNames}
            </p>

            {errors.days && (
              <p id="days-error" className="field-error">
                {errors.days}
              </p>
            )}
          </fieldset>

          <div className="qc-form-row-2">
            <div className="qc-field-group">
              <label htmlFor="habit-moment">Momento del día</label>
              <span className="qc-select"><select
                id="habit-moment"
                value={draft.detail}
                onChange={(e) => updateDraft({ ...draft, detail: e.target.value })}
              >
                {[
                  ...new Set([
                    draft.detail,
                    "Por la mañana",
                    "Durante el día",
                    "Por la tarde",
                    "Por la noche",
                  ]),
                ].map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select></span>
            </div>
            <div className="qc-field-group">
              <label htmlFor="habit-color">Color del hábito</label>
              <span className="qc-select"><select
                id="habit-color"
                value={draft.color}
                onChange={(e) =>
                  updateDraft({
                    ...draft,
                    color: e.target.value as HabitView["color"],
                  })
                }
              >
                <option value="blue">Laser Blue</option>
                <option value="cyan">Electric Cyan</option>
                <option value="emerald">Emerald</option>
              </select></span>
            </div>
          </div>

          <div className="qc-field-group">
            <label htmlFor="habit-intention">
              Una intención personal <small>Opcional</small>
            </label>
            <textarea
              id="habit-intention"
              rows={3}
              placeholder="Ej. Dedicar este momento a mi bienestar y concentración..."
              value={draft.intention}
              onChange={(e) => updateDraft({ ...draft, intention: e.target.value })}
            />
          </div>
        </div>

        <div className="qc-editor-footer">
          <p className="caption">
            Zona horaria: {draft.dto.timeZone} · Vigente desde:{" "}
            {draft.dto.schedule.effectiveFrom}.
          </p>
          <div className="form-actions">
            {dirty ? (
              <button type="button" className="button secondary" onClick={() => setDiscardOpen(true)}>
                Cancelar
              </button>
            ) : (
              // Sin cambios es una navegación simple: se conserva como enlace.
              <Link
                className="button secondary"
                to={habit ? `/detalle/${getHabitSlug(habit)}` : "/habitos"}
                onClick={() => {
                  try {
                    clearDraft(draftStorageKey);
                  } catch (cause) {
                    setDraftStorageError(cause instanceof Error ? cause.message : "No se pudo descartar el borrador.");
                  }
                }}
              >
                Cancelar
              </Link>
            )}
            <button className="button primary">Previsualizar hábito</button>
          </div>
        </div>
      </form>
      <BottomSheet
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title="Así se verá tu hábito"
        footer={
          <div className="form-actions">
            <button type="button" className="button secondary" onClick={() => setPreviewOpen(false)}>
              Seguir editando
            </button>
            <button
              type="button"
              className="button primary"
              disabled={saving}
              onClick={async () => {
                setPreviewOpen(false);
                setSaving(true);
                try {
                  const fingerprint = JSON.stringify(draft);
                  const idempotencyKey = saveAttempt?.fingerprint === fingerprint
                    ? saveAttempt.key
                    : crypto.randomUUID();
                  setSaveAttempt({ fingerprint, key: idempotencyKey });
                  const saved = await onSave({
                    ...draft,
                    dto: { ...draft.dto, name: draft.dto.name.trim() },
                  }, idempotencyKey);
                  if (saved) setDraftSaved(true);
                } finally {
                  setSaving(false);
                }
              }}
            >
              {saving ? "Guardando..." : "Ver en mi rutina"}
            </button>
          </div>
        }
      >
        <div className="habit-preview">
          <h3>{draft.dto.name}</h3>
          <p>
            {formatQuantity(draft.dto.targetValue, draft.dto.unit)} · {draft.detail}
          </p>
          <p>
            {draft.dto.schedule.weekdays
              .map((d) => weekdayLabels[d - 1])
              .join(" · ")}
          </p>
          {draft.intention && <p>{draft.intention}</p>}
        </div>
        <p className="caption">Se guardará de forma permanente en tu cuenta.</p>
      </BottomSheet>
      <BottomSheet
        open={discardOpen}
        onClose={() => setDiscardOpen(false)}
        title="¿Descartar los cambios?"
        footer={
          <div className="form-actions">
            <button type="button" className="button secondary" onClick={() => setDiscardOpen(false)}>
              Seguir editando
            </button>
            <button type="button" className="button primary" onClick={leave}>
              Descartar
            </button>
          </div>
        }
      >
        <p>Lo que escribiste en este hábito no se guardará.</p>
      </BottomSheet>
    </>
  );
}
