import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useDemo } from "@/app/DemoProvider";
import {
  findHabitByParam,
  getHabitSlug,
  type HabitView,
} from "@/features/habits/data/model";
import { FIXTURE_DATE } from "@/shared/fixtures/demo";
import { StatePanel } from "@/shared/ui/StatePanel";
import {
  getBusinessDateInZone,
  resizeImageToDataUrl,
} from "@/shared/api/client";
import {
  captureCurrentLocation,
  capturePhotoFromVideo,
  requestScreenWakeLock,
  startLiveCameraStream,
  stopMediaStream,
  triggerHapticFeedback,
  type GeoPositionSnapshot,
  type WakeLockHandle,
} from "@/app/pwa/deviceApis";

export function CheckInPage() {
  const { habitId } = useParams(),
    { habits } = useDemo(),
    navigate = useNavigate();
  const activeHabits = habits.filter((h) => h.status === "active");
  const habit = habitId
    ? findHabitByParam(habits, habitId)
    : activeHabits[0];
  if (!habit)
    return (
      <StatePanel
        title="No hay un hábito disponible"
        description="Crea un hábito para explorar el registro de avances."
        to="/habitos"
        action="Mis hábitos"
      />
    );
  if (habit.status !== "active")
    return (
      <StatePanel
        title="Registro no disponible"
        description="Un hábito pausado o archivado no admite nuevos avances."
        to={`/detalle/${getHabitSlug(habit)}`}
        action="Ver hábito"
      />
    );
  return (
    <CheckInForm
      key={habit.id}
      habit={habit}
      activeHabits={activeHabits}
      onSelectHabit={(slug) => navigate(`/check-ins/${slug}`)}
    />
  );
}

function CheckInForm({
  habit,
  activeHabits,
  onSelectHabit,
}: {
  habit: HabitView;
  activeHabits: HabitView[];
  onSelectHabit: (slug: string) => void;
}) {
  const { state, recordHabitProgress } = useDemo();
  const businessDate = state.session
    ? getBusinessDateInZone(habit.timeZone)
    : FIXTURE_DATE;
  const existingEntry = state.entries.find(
    (e) => e.habitId === habit.id && e.date === businessDate,
  );
  const [value, setValue] = useState(String(habit.value));
  const [reason, setReason] = useState("Actualización de avance diario");
  const [note, setNote] = useState(existingEntry?.note ?? "");
  const [mood, setMood] = useState(existingEntry?.mood ?? "enfocado");
  const [energyLevel, setEnergyLevel] = useState(
    existingEntry?.energyLevel ?? 8,
  );
  const [imageDataUrl, setImageDataUrl] = useState<string | undefined>(
    existingEntry?.imageDataUrl,
  );
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraBusy, setCameraBusy] = useState(false);
  const [locationData, setLocationData] = useState<GeoPositionSnapshot | null>(
    null,
  );
  const [locBusy, setLocBusy] = useState(false);
  const [locError, setLocError] = useState("");
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const wakeLockRef = useRef<WakeLockHandle | null>(null);

  useEffect(() => {
    return () => {
      stopMediaStream(streamRef.current);
      streamRef.current = null;
      void wakeLockRef.current?.release().catch(() => {});
      wakeLockRef.current = null;
    };
  }, []);

  async function toggleCamera() {
    if (cameraOpen) {
      stopMediaStream(streamRef.current);
      streamRef.current = null;
      setCameraOpen(false);
      return;
    }
    setCameraBusy(true);
    setError("");
    try {
      const stream = await startLiveCameraStream();
      streamRef.current = stream;
      setCameraOpen(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo iniciar la cámara del dispositivo.",
      );
    } finally {
      setCameraBusy(false);
    }
  }

  function handleCapturePhoto() {
    if (!videoRef.current) return;
    const dataUrl = capturePhotoFromVideo(videoRef.current);
    if (dataUrl) {
      setImageDataUrl(dataUrl);
      triggerHapticFeedback([15, 25]);
      stopMediaStream(streamRef.current);
      streamRef.current = null;
      setCameraOpen(false);
    }
  }

  async function handleCaptureLocation() {
    setLocBusy(true);
    setLocError("");
    setError("");
    try {
      const loc = await captureCurrentLocation();
      setLocationData(loc);
      triggerHapticFeedback(12);
    } catch (err) {
      setLocError(
        err instanceof Error
          ? err.message
          : "No se pudo obtener la ubicación GPS.",
      );
    } finally {
      setLocBusy(false);
    }
  }

  function handleUseTimezoneLocationFallback() {
    setLocError("");
    setLocationData({
      latitude: 0,
      longitude: 0,
      accuracyMeters: 0,
      capturedAt: new Date().toISOString(),
      label: `Zona horaria del dispositivo (${habit.timeZone})`,
    });
    triggerHapticFeedback(10);
  }

  async function handleToggleWakeLock() {
    if (wakeLockActive && wakeLockRef.current) {
      await wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
      setWakeLockActive(false);
      return;
    }
    const sentinel = await requestScreenWakeLock();
    if (sentinel) {
      wakeLockRef.current = sentinel;
      setWakeLockActive(true);
      triggerHapticFeedback(10);
    } else {
      setError("Tu navegador no soporta Screen Wake Lock o bloqueó la solicitud.");
    }
  }

  async function handleImageUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const resized = await resizeImageToDataUrl(file, 320, 0.78);
      setImageDataUrl(resized);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo procesar la imagen.",
      );
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const amount = Number(value);
    if (!value.trim() || !Number.isFinite(amount) || amount < 0) {
      setError("Introduce un valor acumulado no negativo.");
      setMessage("");
      return;
    }
    setSubmitting(true);
    try {
      const geoSuffix = locationData
        ? ` [GPS: ${locationData.label}]`
        : "";
      const composedNote = note.trim()
        ? `${note.trim()}${geoSuffix}`
        : geoSuffix.trim();

      await recordHabitProgress(habit, amount, businessDate, reason, {
        note: composedNote,
        mood,
        energyLevel,
        imageDataUrl,
      });
      setError("");
      setMessage(
        navigator.onLine
          ? `Avance de ${amount} ${habit.unit} registrado correctamente para ${businessDate}.`
          : `Sin conexión: avance de ${amount} ${habit.unit} guardado en IndexedDB y encolado en Background Sync.`,
      );
    } catch (err) {
      setMessage("");
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo registrar el check-in.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  function addDelta(delta: number) {
    const current = Number(value);
    const base = Number.isFinite(current) && current >= 0 ? current : 0;
    setValue(String(base + delta));
  }

  const slug = getHabitSlug(habit);

  return (
    <form className="card qc-habit-editor-form" noValidate onSubmit={submit}>
      <div className="qc-editor-fields">
        {activeHabits.length > 1 && (
          <div className="qc-field-group">
            <label htmlFor="checkin-habit-select">Seleccionar hábito activo</label>
            <select
              id="checkin-habit-select"
              value={slug}
              onChange={(e) => onSelectHabit(e.target.value)}
            >
              {activeHabits.map((h) => (
                <option key={h.id} value={getHabitSlug(h)}>
                  {h.name} (Meta: {h.target} {h.unit})
                </option>
              ))}
            </select>
          </div>
        )}
        <div>
          <span className="eyebrow">REGISTRO DIARIO CON EVIDENCIA</span>
          <h2>{habit.name}</h2>
          <p className="caption">
            Fecha: {businessDate} · Zona horaria: {habit.timeZone} · Meta
            diaria: {habit.target} {habit.unit}
          </p>
        </div>

        <div className="qc-field-group">
          <label htmlFor="progress-value">Valor acumulado ({habit.unit})</label>
          <input
            id="progress-value"
            type="number"
            min="0"
            step="any"
            value={value}
            aria-invalid={!!error}
            aria-describedby={error ? "progress-error" : "progress-help"}
            onChange={(e) => setValue(e.target.value)}
          />
          <div className="form-actions" style={{ marginTop: "6px" }}>
            <button
              type="button"
              className="button secondary qc-quick-btn"
              onClick={() => addDelta(1)}
            >
              +1 {habit.unit}
            </button>
            <button
              type="button"
              className="button secondary qc-quick-btn"
              onClick={() => addDelta(5)}
            >
              +5 {habit.unit}
            </button>
            <button
              type="button"
              className="button primary qc-quick-btn"
              onClick={() => setValue(String(habit.target))}
            >
              ✓ Completar meta ({habit.target})
            </button>
          </div>
        </div>

        <div className="qc-form-row-2">
          <div className="qc-field-group">
            <label htmlFor="checkin-mood">Estado de ánimo / enfoque</label>
            <select
              id="checkin-mood"
              value={mood}
              onChange={(e) => setMood(e.target.value)}
            >
              <option value="excelente">Excelente · Alta energía</option>
              <option value="enfocado">Enfocado · Ritmo constante</option>
              <option value="estable">Estable · Cumplimiento tranquilo</option>
              <option value="cansado">Cansado · Esfuerzo moderado</option>
            </select>
          </div>
          <div className="qc-field-group">
            <label htmlFor="checkin-energy">
              Nivel de energía percibida ({energyLevel}/10)
            </label>
            <input
              id="checkin-energy"
              type="range"
              min="1"
              max="10"
              value={energyLevel}
              onChange={(e) => setEnergyLevel(Number(e.target.value))}
            />
          </div>
        </div>

        <div className="qc-field-group">
          <label htmlFor="checkin-note">
            Nota de contexto o reflexión <small>Opcional</small>
          </label>
          <textarea
            id="checkin-note"
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ej. Completé la sesión sin interrupciones..."
          />
        </div>

        <div className="qc-field-group">
          <label htmlFor="checkin-photo">
            Evidencia multimedia y sensores del dispositivo{" "}
            <small>Cámara WebRTC · GPS · Wake Lock</small>
          </label>
          <div className="form-actions" style={{ marginBottom: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="button secondary qc-quick-btn"
              disabled={cameraBusy}
              onClick={() => void toggleCamera()}
            >
              {cameraOpen ? "Cerrar cámara" : cameraBusy ? "Abriendo..." : "📷 Usar cámara en vivo"}
            </button>
            <button
              type="button"
              className="button secondary qc-quick-btn"
              disabled={locBusy}
              onClick={() => void handleCaptureLocation()}
            >
              {locBusy ? "Localizando..." : locationData ? "📍 Actualizar GPS" : "📍 Adjuntar GPS"}
            </button>
            <button
              type="button"
              className={`button ${wakeLockActive ? "primary" : "secondary"} qc-quick-btn`}
              onClick={() => void handleToggleWakeLock()}
            >
              {wakeLockActive ? "☀ Pantalla activa (ON)" : "☀ Mantener pantalla activa"}
            </button>
          </div>
          {cameraOpen && (
            <div className="qc-camera-preview">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="qc-camera-video"
              />
              <div className="form-actions" style={{ marginTop: "8px" }}>
                <button
                  type="button"
                  className="button primary"
                  onClick={handleCapturePhoto}
                >
                  Capturar fotografía
                </button>
              </div>
            </div>
          )}
          {locationData && (
            <p className="form-note" style={{ marginBottom: "8px" }}>
              Ubicación adjunta: {locationData.label}{" "}
              <button
                type="button"
                className="text-link"
                onClick={() => setLocationData(null)}
              >
                (Quitar)
              </button>
            </p>
          )}
          {locError && (
            <div className="form-note" style={{ marginBottom: "8px", flexWrap: "wrap", justifyContent: "space-between" }}>
              <span>{locError}</span>
              <button
                type="button"
                className="button secondary qc-quick-btn"
                onClick={handleUseTimezoneLocationFallback}
              >
                Usar zona ({habit.timeZone})
              </button>
            </div>
          )}
          <input
            id="checkin-photo"
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => void handleImageUpload(e)}
          />
          {imageDataUrl && (
            <div>
              <img
                src={imageDataUrl}
                alt="Evidencia adjunta del hábito"
                className="evidence-thumb"
              />
              <div>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => setImageDataUrl(undefined)}
                >
                  Quitar imagen
                </button>
              </div>
            </div>
          )}
        </div>

        {state.session && existingEntry && (
          <div className="qc-field-group">
            <label htmlFor="correction-reason">
              Motivo de actualización (revisión #{existingEntry.version})
            </label>
            <input
              id="correction-reason"
              value={reason}
              maxLength={120}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
        )}
      </div>

      <p id="progress-help" className="caption">
        Precisión soportada hasta tres decimales. Agregar notas o fotografías
        también suma para tus logros de Evidencia y Reflexión.
      </p>
      {error && (
        <p id="progress-error" role="alert" className="field-error">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="form-note">
          {message}
        </p>
      )}
      <div className="form-actions">
        <Link className="button secondary" to={`/detalle/${slug}`}>
          Volver al hábito
        </Link>
        <button className="button primary" disabled={submitting}>
          {submitting ? "Guardando..." : "Guardar avance y evidencia"}
        </button>
      </div>
      <Link className="text-link" to="/historial">
        Ver historial de avances →
      </Link>
    </form>
  );
}
