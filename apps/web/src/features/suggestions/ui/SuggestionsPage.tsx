import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDemo } from "@/app/DemoProvider";
import { Icon, type IconName } from "@/shared/ui/Icon";
import { apiGetConsents, apiRunGeminiAi, getBusinessDateInZone } from "@/shared/api/client";
import { clearDraft, readDraft, writeDraft } from "@/shared/api/draftStorage";
import ritual from "../../../../../../docs/GUI/assets/ritual-cotidiano.png";

type SuggestionTemplate = {
  id: string;
  name: string;
  targetValue: number;
  unit: string;
  detail: string;
  intention: string;
  color: "blue" | "cyan" | "emerald";
  icon: IconName;
  reason: string;
};

type SuggestionDraft = {
  id: string;
  name: string;
  targetValue: number;
  unit: string;
  weekdays: number[];
  detail: string;
  intention: string;
  attempt: { fingerprint: string; key: string } | null;
};

const SUGGESTION_CATALOG: SuggestionTemplate[] = [
  {
    id: "sug-pausa-visual",
    name: "Pausa visual 20-20-20",
    targetValue: 15,
    unit: "min",
    detail: "Por la tarde",
    intention: "Descansar la vista tras bloques intensos de estudio o código",
    color: "cyan",
    icon: "descanso",
    reason:
      "Intercalar 15 min de pausa consciente ayuda a sostener tu ritmo durante el día.",
  },
  {
    id: "sug-hidratacion",
    name: "Hidratación constante",
    targetValue: 8,
    unit: "vasos",
    detail: "Por la mañana",
    intention: "Mantener energía y concentración a lo largo del día",
    color: "blue",
    icon: "habitos",
    reason: "Hábito base para anclar al inicio de tu rutina matutina.",
  },
  {
    id: "sug-lectura-enfoque",
    name: "Lectura sin pantallas",
    targetValue: 25,
    unit: "min",
    detail: "Por la noche",
    intention: "Preparar un descanso reparador lejos de notificaciones",
    color: "emerald",
    icon: "lectura",
    reason:
      "Favorece la desconexión nocturna y mejora el descanso para el día siguiente.",
  },
  {
    id: "sug-caminata-activa",
    name: "Caminata ligera al aire libre",
    targetValue: 5000,
    unit: "pasos",
    detail: "Por la mañana",
    intention: "Activar el cuerpo antes de iniciar la jornada",
    color: "emerald",
    icon: "movimiento",
    reason: "Balancea tus bloques de estudio con movimiento sostenible.",
  },
];

function isSuggestionDraft(value: unknown): value is SuggestionDraft {
  if (!value || typeof value !== "object") return false;
  const draft = value as Record<string, unknown>;
  const attempt = draft.attempt;
  return SUGGESTION_CATALOG.some((item) => item.id === draft.id) &&
    typeof draft.name === "string" &&
    typeof draft.targetValue === "number" &&
    typeof draft.unit === "string" &&
    Array.isArray(draft.weekdays) &&
    draft.weekdays.every((day) => typeof day === "number") &&
    typeof draft.detail === "string" &&
    typeof draft.intention === "string" &&
    (attempt === null || (
      typeof attempt === "object" &&
      typeof (attempt as Record<string, unknown>).fingerprint === "string" &&
      typeof (attempt as Record<string, unknown>).key === "string"
    ));
}

export function SuggestionsPage() {
  const { state, habits, saveHabit } = useDemo();
  const navigate = useNavigate();
  const draftDialog = useRef<HTMLDialogElement>(null);
  const [preparingId, setPreparingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [consentGranted, setConsentGranted] = useState<boolean | null>(null);
  const [draft, setDraft] = useState<SuggestionDraft | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);
  const [draftStorageError, setDraftStorageError] = useState<string | null>(null);
  const suggestionDraftKey = `qc:suggestion-draft:${state.session?.subject || "demo"}`;
  const sessionSubject = state.session?.subject;
  const [restoredDraftKey, setRestoredDraftKey] = useState<string | null>(null);
  const [draftOwnerKey, setDraftOwnerKey] = useState<string | null>(null);

  useEffect(() => {
    const dialog = draftDialog.current;
    if (!dialog) return;
    if (draft && draftOwnerKey === suggestionDraftKey && !dialog.open) dialog.showModal();
    else if ((!draft || draftOwnerKey !== suggestionDraftKey) && dialog.open) dialog.close();
  }, [draft, draftOwnerKey, suggestionDraftKey]);

  useEffect(() => {
    if (!sessionSubject) {
      setConsentGranted(false);
      return;
    }
    const controller = new AbortController();
    void apiGetConsents(controller.signal)
      .then(({ items }) => {
        if (!controller.signal.aborted) {
          setConsentGranted(items.some((item) => item.purpose === "suggestions" && item.granted));
        }
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setConsentGranted(false);
          setFeedback(cause instanceof Error ? cause.message : "No se pudo verificar el consentimiento.");
        }
      });
    return () => controller.abort();
  }, [sessionSubject]);

  useEffect(() => {
    if (restoredDraftKey === suggestionDraftKey) return;
    try {
      const saved = readDraft(suggestionDraftKey, isSuggestionDraft);
      setDraft(saved || null);
      setDraftOwnerKey(suggestionDraftKey);
      setDraftStorageError(null);
    } catch (cause) {
      setDraftStorageError(cause instanceof Error ? cause.message : "No se pudo recuperar el borrador.");
    }
    setRestoredDraftKey(suggestionDraftKey);
  }, [restoredDraftKey, suggestionDraftKey]);

  useEffect(() => {
    if (restoredDraftKey !== suggestionDraftKey) return;
    try {
      if (draft) writeDraft(suggestionDraftKey, draft);
      else clearDraft(suggestionDraftKey);
      setDraftStorageError(null);
    } catch (cause) {
      setDraftStorageError(cause instanceof Error ? cause.message : "No se pudo conservar el borrador.");
    }
  }, [draft, restoredDraftKey, suggestionDraftKey]);

  const existingNames = new Set(
    habits.map((h) => h.name.toLocaleLowerCase("es")),
  );

  const availableSuggestions = SUGGESTION_CATALOG.filter(
    (s) => !existingNames.has(s.name.toLocaleLowerCase("es")),
  );

  async function handlePrepareSuggestion(s: SuggestionTemplate) {
    if (!state.session) {
      setFeedback("Inicia sesión con Keycloak para consultar sugerencias vinculadas a tu cuenta.");
      return;
    }
    if (!consentGranted) {
      setFeedback("Abstención: el consentimiento para sugerencias no está activo. Puedes activarlo en Privacidad o crear el hábito manualmente.");
      return;
    }
    setPreparingId(s.id);
    setFeedback(null);
    try {
      const response = await apiRunGeminiAi({ mode: "optimize-habit", habitName: s.name });
      if (response.abstained) {
        setFeedback(`Abstención del asistente: ${response.message || response.reason || "no se puede procesar la solicitud."}`);
        return;
      }
      if (!response.suggestion) {
        setFeedback(response.reply || response.message || "El asistente no preparó un borrador. Puedes crear el hábito manualmente.");
        return;
      }
      setDraft({
        id: s.id,
        name: s.name,
        targetValue: response.suggestion.targetValue,
        unit: response.suggestion.unit,
        weekdays: response.suggestion.weekdays,
        detail: response.suggestion.detail,
        intention: `${response.suggestion.intention} ${response.suggestion.rationale}`.trim(),
        attempt: null,
      });
      setDraftOwnerKey(suggestionDraftKey);
    } catch (cause) {
      setFeedback(cause instanceof Error ? cause.message : "El asistente no está disponible. Puedes crear el hábito manualmente.");
    } finally {
      setPreparingId(null);
    }
  }

  async function acceptDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || !state.session) return;
    setSavingDraft(true);
    setFeedback(null);
    try {
      const timeZone = state.profile.timeZone || "America/Mexico_City";
      const effectiveFrom = getBusinessDateInZone(timeZone);
      const { attempt, ...submission } = draft;
      const fingerprint = JSON.stringify(submission);
      const idempotencyKey = attempt?.fingerprint === fingerprint
        ? attempt.key
        : crypto.randomUUID();
      setDraft({ ...draft, attempt: { fingerprint, key: idempotencyKey } });
      const newId = await saveHabit(undefined, {
        dto: {
          name: draft.name,
          targetValue: draft.targetValue,
          unit: draft.unit,
          timeZone,
          schedule: { weekdays: draft.weekdays, effectiveFrom },
        },
        detail: draft.detail,
        intention: draft.intention,
        color: SUGGESTION_CATALOG.find((item) => item.id === draft.id)?.color || "blue",
        icon: SUGGESTION_CATALOG.find((item) => item.id === draft.id)?.icon || "habitos",
      }, idempotencyKey);
      setDraft(null);
      setFeedback(`Hábito "${draft.name}" creado tras tu confirmación.`);
      navigate(`/detalle/${newId}`);
    } catch (cause) {
      setFeedback(cause instanceof Error ? cause.message : "No se pudo guardar el borrador. Reintenta para conservar la misma clave idempotente.");
    } finally {
      setSavingDraft(false);
    }
  }

  return (
    <div className="two-columns">
      <section className="card suggestion-empty">
        <div className="section-heading">
          <div>
            <span className="eyebrow">IDEAS QUE RESPETAN TU RITMO</span>
            <h2>Rutinas listas para integrar</h2>
            <p>
              Explora hábitos diseñados para equilibrar tu energía, enfoque y
              descanso, e intégralos a tu agenda con un clic.
            </p>
          </div>
          <span className="symbol cyan">
            <Icon name="sugerencias" />
          </span>
        </div>

        {consentGranted === false && (
          <div style={{ marginBottom: "14px" }}>
            <p role="status">Abstención: las sugerencias del asistente requieren consentimiento activo. No se consultan datos ni se guarda ningún hábito.</p>
            <Link to="/ajustes?seccion=Privacidad" className="button secondary">
              Revisar consentimiento
            </Link>
          </div>
        )}

        {feedback && (
          <p className="form-note" role="status">
            {feedback}
          </p>
        )}
        {draftStorageError && <p role="alert">{draftStorageError}</p>}

        <div className="qc-suggestion-grid">
          {availableSuggestions.map((s) => (
            <article key={s.id} className="qc-suggestion-card">
              <div>
                <div className="row-between" style={{ marginBottom: "10px" }}>
                  <span className={`symbol ${s.color}`}>
                    <Icon name={s.icon} />
                  </span>
                  <span className="pill">
                    {s.targetValue.toLocaleString("es-MX")} {s.unit} · {s.detail}
                  </span>
                </div>
                <h3>{s.name}</h3>
                <p
                  className="caption"
                  style={{ marginTop: "6px", color: "var(--qc-muted)" }}
                >
                  {s.reason}
                </p>
              </div>
              <button
                type="button"
                className="button primary full"
                style={{ marginTop: "8px" }}
                disabled={preparingId !== null || consentGranted !== true}
                onClick={() => void handlePrepareSuggestion(s)}
              >
                {preparingId === s.id ? "Preparando borrador…" : "Preparar borrador"}
              </button>
            </article>
          ))}
        </div>

        <div
          className="row-between"
          style={{ marginTop: "18px", flexWrap: "wrap", gap: "12px" }}
        >
          <Link to="/habitos" className="button secondary">
            Explorar mis hábitos
          </Link>
          <Link to="/ajustes?seccion=Privacidad" className="text-link">
            Revisar mis preferencias →
          </Link>
        </div>
      </section>

      <div className="stack">
        <div className="photo-card">
          <img
            src={ritual}
            alt="Un espacio tranquilo para una pausa cotidiana"
          />
          <div>
            <h2>Lo pequeño también importa</h2>
            <p>No todos los días se ven igual. Encuentra un momento para ti.</p>
          </div>
        </div>
        <section className="quiet-card">
          <Icon name="privacidad" />
          <div>
            <h3>Tú decides</h3>
            <p>
              Las recomendaciones respetan tu espacio. Puedes revisar cada
              opción en tus ajustes de privacidad.
            </p>
            <Link to="/ajustes?seccion=Privacidad" className="text-link">
              Consultar privacidad →
            </Link>
          </div>
        </section>
      </div>
      <dialog
        ref={draftDialog}
        aria-labelledby="suggestion-draft-title"
        onCancel={(event) => {
          event.preventDefault();
          if (!savingDraft) setDraft(null);
        }}
      >
        {draft && draftOwnerKey === suggestionDraftKey && (
          <form
            className="form-card"
            onSubmit={(event) => void acceptDraft(event)}
          >
            <h2 id="suggestion-draft-title">Revisa tu borrador</h2>
            <p>{draft.intention}</p>
            <label htmlFor="suggestion-draft-name">Nombre</label>
            <input id="suggestion-draft-name" required maxLength={80} value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
            <label htmlFor="suggestion-draft-target">Meta diaria ({draft.unit})</label>
            <input id="suggestion-draft-target" type="number" min="0.01" step="any" required value={draft.targetValue} onChange={(event) => setDraft({ ...draft, targetValue: event.target.valueAsNumber })} />
            <div className="form-actions">
              <button type="button" className="button secondary" disabled={savingDraft} onClick={() => setDraft(null)}>Cancelar</button>
              <button type="submit" className="button primary" disabled={savingDraft || !draft.name.trim() || !Number.isFinite(draft.targetValue) || draft.targetValue <= 0}>
                {savingDraft ? "Guardando…" : "Confirmar y crear hábito"}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </div>
  );
}
