// Sistema interactivo de coevaluación · Quantify Core V2 / Nexus Core
// Funciona 100% en cliente (GitHub Pages estático) con persistencia local aislada en localStorage.

export const COEVAL_MEMBERS = [
  {
    id: "angel",
    name: "Ángel de Jesús Baños Tellez",
    role: "Coordinación y arquitectura · móvil y PWA",
    initials: "AB",
    pdfName: "Coevaluacion_Angel.pdf",
    pdfPath: "docs/gestion/coevaluacion/Coevaluacion_Angel.pdf",
  },
  {
    id: "francisco",
    name: "Francisco García García",
    role: "Backend e integración",
    initials: "FG",
    pdfName: "Coevaluacion_Francisco.pdf",
    pdfPath: "docs/gestion/coevaluacion/Coevaluacion_Francisco.pdf",
  },
  {
    id: "al_farias",
    name: "Al Farias Leyva",
    role: "Frontend y datos",
    initials: "AF",
    pdfName: "Coevaluacion_Al_Farias.pdf",
    pdfPath: "docs/gestion/coevaluacion/Coevaluacion_Al_Farias.pdf",
  },
  {
    id: "jesus_alejandro",
    name: "Jesús Alejandro Artiaga Morales",
    role: "Datos y analítica",
    initials: "JA",
    pdfName: "Coevaluacion_Jesus_Alejandro.pdf",
    pdfPath: "docs/gestion/coevaluacion/Coevaluacion_Jesus_Alejandro.pdf",
  },
];

export const COEVAL_COMPLETED_RESULTS = [
  {
    id: "angel",
    evaluatorName: "Ángel de Jesús Baños Tellez",
    role: "Coordinación y arquitectura · móvil y PWA",
    initials: "AB",
    date: "11/12/2026",
    assignedAverage: "9.67",
    receivedAverage: "10.00",
    receivedLevel: "Excelencia y liderazgo",
    pdfName: "Coevaluacion_Resultados_Angel.pdf",
    pdfPath: "docs/gestion/coevaluacion/resultados/Coevaluacion_Resultados_Angel.pdf",
    evaluations: [
      {
        peerName: "Francisco García García",
        score: 10,
        level: "Excelencia y liderazgo",
        note: "le falta mas comunicacion",
      },
      {
        peerName: "Al Farias Leyva",
        score: 10,
        level: "Excelencia y liderazgo",
        note: "es muy bueno pero se distrae",
      },
      {
        peerName: "Jesús Alejandro Artiaga Morales",
        score: 9,
        level: "Desempeño destacado",
        note: "es muy buen desarrollador que estudie mas devops",
      },
    ],
  },
  {
    id: "francisco",
    evaluatorName: "Francisco García García",
    role: "Backend e integración",
    initials: "FG",
    date: "11/12/2026",
    assignedAverage: "9.33",
    receivedAverage: "9.67",
    receivedLevel: "Excelencia y liderazgo",
    pdfName: "Coevaluacion_Resultados_Francisco.pdf",
    pdfPath: "docs/gestion/coevaluacion/resultados/Coevaluacion_Resultados_Francisco.pdf",
    evaluations: [
      {
        peerName: "Ángel de Jesús Baños Tellez",
        score: 10,
        level: "Excelencia y liderazgo",
        note: "excelente compañero de equipo, gran compromiso y increible responsabilidad.",
      },
      {
        peerName: "Al Farias Leyva",
        score: 9,
        level: "Desempeño destacado",
        note: "trabajador en frontend y gran personal de equipo, destacando en comunicacion, compromiso y responsabilidad.",
      },
      {
        peerName: "Jesús Alejandro Artiaga Morales",
        score: 9,
        level: "Desempeño destacado",
        note: "gran colaborador, tanto en base de datos como en el area estudiantil.",
      },
    ],
  },
  {
    id: "al_farias",
    evaluatorName: "Al Farias Leyva",
    role: "Frontend y datos",
    initials: "AF",
    date: "11/12/2026",
    assignedAverage: "9.33",
    receivedAverage: "9.67",
    receivedLevel: "Excelencia y liderazgo",
    pdfName: "Coevaluacion_Resultados_Al_Farias.pdf",
    pdfPath: "docs/gestion/coevaluacion/resultados/Coevaluacion_Resultados_Al_Farias.pdf",
    evaluations: [
      {
        peerName: "Ángel de Jesús Baños Tellez",
        score: 10,
        level: "Excelencia y liderazgo",
        note: "Buen Jefe de equipo, toma de decisiones y reparticion de responsabilidades",
      },
      {
        peerName: "Francisco García García",
        score: 9,
        level: "Desempeño destacado",
        note: "Buena participación dentro de integracion dfel backen del proyecto integrador",
      },
      {
        peerName: "Jesús Alejandro Artiaga Morales",
        score: 9,
        level: "Desempeño destacado",
        note: "Buena dedicación a los datos y analitica del proyecto",
      },
    ],
  },
  {
    id: "jesus_alejandro",
    evaluatorName: "Jesús Alejandro Artiaga Morales",
    role: "Datos y analítica",
    initials: "JA",
    date: "11/12/2026",
    assignedAverage: "10.00",
    receivedAverage: "9.00",
    receivedLevel: "Desempeño destacado",
    pdfName: "Coevaluacion_Resultados_Jesus_Alejandro.pdf",
    pdfPath: "docs/gestion/coevaluacion/resultados/Coevaluacion_Resultados_Jesus_Alejandro.pdf",
    evaluations: [
      {
        peerName: "Ángel de Jesús Baños Tellez",
        score: 10,
        level: "Excelencia y liderazgo",
        note: "Fue el lider de equipo, delego de manera proactiva y motivo al equipo a terminar nuestras tareas de manera exitosa",
      },
      {
        peerName: "Francisco García García",
        score: 10,
        level: "Excelencia y liderazgo",
        note: "El backend tiene las funcionalidades que se esperaban y funcionan a la perfeccion, ademas de una optimizacion bastante buena",
      },
      {
        peerName: "Al Farias Leyva",
        score: 10,
        level: "Excelencia y liderazgo",
        note: "Frontend bastante limpio, bonito, animaciones increibles ademas de ese liquid glass que nos encanto a todo el equipo",
      },
    ],
  },
];

export const COEVAL_TEAM_GLOBAL_AVERAGE = "9.58";

export const COEVAL_CRITERIA = [
  {
    title: "Responsabilidad y cumplimiento",
    detail: "Entrega oportuna de compromisos, seguimiento de tareas y acuerdos del sprint.",
  },
  {
    title: "Calidad técnica",
    detail: "Apego a estándares, arquitectura, contratos compartidos y validación.",
  },
  {
    title: "Colaboración y comunicación",
    detail: "Disposición para revisar PRs, apoyar al equipo y documentar avances.",
  },
  {
    title: "Iniciativa y resolución",
    detail: "Capacidad para detectar riesgos, proponer mejoras y destrabar bloqueos.",
  },
];

export const COEVAL_SCALE = [
  { range: "1 – 3", label: "Requiere apoyo", tier: "tier-low" },
  { range: "4 – 5", label: "En desarrollo", tier: "tier-mid" },
  { range: "6 – 7", label: "Cumple adecuadamente", tier: "tier-good" },
  { range: "8 – 9", label: "Desempeño destacado", tier: "tier-top" },
  { range: "10", label: "Excelencia y liderazgo", tier: "tier-top" },
];

const STORAGE_EVALUATOR_KEY = "qc-coeval-v2:selectedEvaluator";
const STORAGE_DRAFT_PREFIX = "qc-coeval-v2:draft:";

const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

export function getScoreMeta(score) {
  const n = Number(score);
  if (!Number.isFinite(n) || n < 1 || n > 10) {
    return { label: "Sin calificar", tier: "" };
  }
  if (n <= 3) return { label: "Requiere apoyo", tier: "tier-low" };
  if (n <= 5) return { label: "En desarrollo", tier: "tier-mid" };
  if (n <= 7) return { label: "Cumple adecuadamente", tier: "tier-good" };
  if (n <= 9) return { label: "Desempeño destacado", tier: "tier-top" };
  return { label: "Excelencia y liderazgo", tier: "tier-top" };
}

export function getPeersForEvaluator(evaluatorId) {
  return COEVAL_MEMBERS.filter((m) => m.id !== evaluatorId);
}

export function computeAverage(scores) {
  const valid = scores.map(Number).filter((n) => Number.isFinite(n) && n >= 1 && n <= 10);
  if (!valid.length) return null;
  const sum = valid.reduce((acc, n) => acc + n, 0);
  return Math.round((sum / valid.length) * 100) / 100;
}

function loadDraft(evaluatorId) {
  if (!evaluatorId) return {};
  try {
    const raw = localStorage.getItem(STORAGE_DRAFT_PREFIX + evaluatorId);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveDraft(evaluatorId, draft) {
  if (!evaluatorId) return;
  try {
    localStorage.setItem(STORAGE_DRAFT_PREFIX + evaluatorId, JSON.stringify(draft));
  } catch {}
}

function loadSelectedEvaluator() {
  try {
    const id = localStorage.getItem(STORAGE_EVALUATOR_KEY);
    return COEVAL_MEMBERS.some((m) => m.id === id) ? id : COEVAL_MEMBERS[0].id;
  } catch {
    return COEVAL_MEMBERS[0].id;
  }
}

function saveSelectedEvaluator(id) {
  try {
    localStorage.setItem(STORAGE_EVALUATOR_KEY, id);
  } catch {}
}

export function clearAllCoevalLocalData() {
  try {
    localStorage.removeItem(STORAGE_EVALUATOR_KEY);
    for (const m of COEVAL_MEMBERS) {
      localStorage.removeItem(STORAGE_DRAFT_PREFIX + m.id);
    }
  } catch {}
}

// --- Pure-JS Corporate PDF 1.4 Generator (Zero external dependencies) ---
const WINANSI_MAP = {
  "Á": 0xc1, "É": 0xc9, "Í": 0xcd, "Ó": 0xd3, "Ú": 0xda, "Ñ": 0xd1, "Ü": 0xdc,
  "á": 0xe1, "é": 0xe9, "í": 0xed, "ó": 0xf3, "ú": 0xfa, "ñ": 0xf1, "ü": 0xfc,
  "¿": 0xbf, "¡": 0xa1, "·": 0xb7, "—": 0x97, "–": 0x96, "°": 0xb0,
};

function toPdfWinAnsiBytes(str) {
  const bytes = [0x28]; // '('
  for (const ch of String(str ?? "")) {
    const code = WINANSI_MAP[ch] ?? ch.charCodeAt(0);
    if (code === 0x28 || code === 0x29 || code === 0x5c) {
      bytes.push(0x5c, code);
    } else if (code >= 0x20 && code <= 0xff) {
      bytes.push(code);
    } else {
      bytes.push(0x20);
    }
  }
  bytes.push(0x29); // ')'
  return bytes;
}

function wrapText(text, maxChars = 84) {
  const clean = String(text ?? "").trim();
  if (!clean) return ["Sin observaciones adicionales."];
  const words = clean.split(/\s+/);
  const lines = [];
  let current = "";
  for (const word of words) {
    if ((current + " " + word).trim().length > maxChars) {
      if (current) lines.push(current);
      current = word;
    } else {
      current = (current + " " + word).trim();
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 3);
}

export function buildPersonalizedPdfBlob(payload) {
  const ops = [];
  const pushText = (x, y, size, fontKey, colorRgb, text) => {
    ops.push(`BT /${fontKey} ${size} Tf ${colorRgb} rg ${x} ${y} Td `);
    ops.push({ rawBytes: toPdfWinAnsiBytes(text) });
    ops.push(` Tj ET\n`);
  };
  const fillRect = (x, y, w, h, colorRgb) => {
    ops.push(`${colorRgb} rg ${x} ${y} ${w} ${h} re f\n`);
  };
  const strokeRect = (x, y, w, h, colorRgb, lw = 0.8) => {
    ops.push(`${lw} w ${colorRgb} RG ${x} ${y} ${w} ${h} re S\n`);
  };

  // Header banner (Obsidian + Laser Blue accent)
  fillRect(0, 706, 612, 86, "0.043 0.059 0.090");
  fillRect(0, 702, 612, 4, "0.153 0.357 0.753");
  pushText(36, 760, 9, "F2", "0.290 0.490 0.910", "QUANTIFY CORE V2 · NEXUS CORE");
  pushText(36, 738, 17, "F2", "1 1 1", "Reporte Individual de Coevaluación");
  pushText(
    36,
    720,
    9.5,
    "F1",
    "0.847 0.882 0.941",
    "Resultados generados localmente desde el portal oficial · Escala 1 a 10",
  );

  // Evaluator summary card
  fillRect(36, 628, 540, 58, "0.957 0.969 0.992");
  strokeRect(36, 628, 540, 58, "0.847 0.882 0.941");
  fillRect(36, 628, 4, 58, "0.153 0.357 0.753");

  pushText(48, 670, 8, "F2", "0.094 0.239 0.529", "EVALUADOR");
  pushText(48, 654, 12, "F2", "0.043 0.059 0.090", payload.evaluator.name);
  pushText(48, 639, 8.5, "F1", "0.157 0.208 0.282", payload.evaluator.role);

  pushText(410, 670, 8, "F2", "0.094 0.239 0.529", "PROMEDIO ASIGNADO");
  pushText(
    410,
    651,
    16,
    "F2",
    "0.153 0.357 0.753",
    `${payload.average !== null ? payload.average.toFixed(2) : "0.00"} / 10`,
  );
  pushText(410, 638, 8, "F1", "0.392 0.455 0.545", `Fecha: ${payload.dateLabel}`);

  // Peer evaluation cards
  let y = 606;
  payload.evaluations.forEach((ev, idx) => {
    const cardH = 148;
    const bottom = y - cardH;
    fillRect(36, bottom, 540, cardH, "1 1 1");
    strokeRect(36, bottom, 540, cardH, "0.847 0.882 0.941");
    fillRect(36, y - 28, 540, 28, "0.094 0.239 0.529");

    pushText(46, y - 12, 7.5, "F2", "0.580 0.702 0.941", `COMPAÑERO ${idx + 1} DE 3`);
    pushText(46, y - 23, 10, "F2", "1 1 1", `${ev.name} — ${ev.role}`);

    pushText(46, y - 48, 9, "F2", "0.157 0.208 0.282", `Calificación asignada: ${ev.score} / 10`);
    pushText(210, y - 48, 9, "F2", "0.153 0.357 0.753", `Nivel: ${ev.level}`);

    // Score bar
    fillRect(46, y - 64, 520, 8, "0.898 0.922 0.961");
    const barW = Math.max(8, Math.round((ev.score / 10) * 520));
    fillRect(46, y - 64, barW, 8, "0.153 0.357 0.753");

    pushText(46, y - 82, 8.5, "F2", "0.094 0.239 0.529", "Observaciones técnicas:");
    const lines = wrapText(ev.notes, 88);
    lines.forEach((line, lIdx) => {
      pushText(46, y - 97 - lIdx * 13, 8.5, "F1", "0.157 0.208 0.282", line);
    });

    y = bottom - 14;
  });

  // Privacy footer box
  fillRect(36, 48, 540, 44, "0.957 0.969 0.992");
  strokeRect(36, 48, 540, 44, "0.847 0.882 0.941");
  pushText(
    46,
    76,
    8,
    "F2",
    "0.094 0.239 0.529",
    "AVISO DE PRIVACIDAD Y CONSOLIDACIÓN",
  );
  pushText(
    46,
    63,
    7.8,
    "F1",
    "0.280 0.333 0.412",
    "Este documento fue generado localmente en tu navegador. Las calificaciones no se envían ni publican en GitHub.",
  );
  pushText(
    46,
    53,
    7.8,
    "F1",
    "0.280 0.333 0.412",
    "La selección de perfil no constituye autenticación. Entrega este archivo de forma privada para su consolidación.",
  );

  // Assemble stream bytes
  const encoder = new TextEncoder();
  const chunks = [];
  for (const op of ops) {
    if (typeof op === "string") chunks.push(encoder.encode(op));
    else chunks.push(new Uint8Array(op.rawBytes));
  }
  const streamLen = chunks.reduce((sum, c) => sum + c.length, 0);
  const streamBytes = new Uint8Array(streamLen);
  let offset = 0;
  for (const c of chunks) {
    streamBytes.set(c, offset);
    offset += c.length;
  }

  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n",
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n",
  ];

  const header = "%PDF-1.4\n";
  const parts = [encoder.encode(header)];
  const offsets = [0];
  let pos = header.length;

  for (const objStr of objects) {
    offsets.push(pos);
    const b = encoder.encode(objStr);
    parts.push(b);
    pos += b.length;
  }

  offsets.push(pos);
  const streamHeader = encoder.encode(`6 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n`);
  const streamFooter = encoder.encode("\nendstream\nendobj\n");
  parts.push(streamHeader, streamBytes, streamFooter);
  pos += streamHeader.length + streamBytes.length + streamFooter.length;

  const xrefPos = pos;
  let xref = `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    xref += String(offsets[i]).padStart(10, "0") + " 00000 n \n";
  }
  xref += `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  parts.push(encoder.encode(xref));

  return new Blob(parts, { type: "application/pdf" });
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function renderCompletedResultsBlock({ includeOwnViewer = false } = {}) {
  const first = COEVAL_COMPLETED_RESULTS[0];
  return `
    <div class="coeval-island" id="coeval-resultados-oficiales">
      <div class="coeval-header-bar">
        <div>
          <span class="eyebrow">RESULTADOS OFICIALES · CORTE 11/12/2026</span>
          <h3 style="margin-bottom:6px;">Evaluaciones contestadas del equipo Nexus Core</h3>
          <p style="margin:0;color:var(--muted);max-width:68ch;">
            Consulta las cuatro evaluaciones cruzadas emitidas el 11/12/2026, el promedio recibido por cada integrante y sus documentos PDF originales.
          </p>
        </div>
        <span class="coeval-score-badge tier-top">Promedio global: ${COEVAL_TEAM_GLOBAL_AVERAGE} / 10 (12 evaluaciones)</span>
      </div>

      <div class="coeval-summary-strip" aria-label="Promedio recibido por integrante">
        ${COEVAL_COMPLETED_RESULTS.map(
          (item) => `
          <div class="coeval-summary-chip">
            <span class="coeval-summary-name">${esc(item.evaluatorName)}</span>
            <strong class="coeval-summary-score">${esc(item.receivedAverage)} / 10</strong>
            <span class="coeval-summary-meta">Recibido · ${esc(item.receivedLevel)}</span>
          </div>
        `,
        ).join("")}
      </div>

      <div class="coeval-results-grid">
        ${COEVAL_COMPLETED_RESULTS.map(
          (item, idx) => `
          <article class="coeval-result-card" data-result-card="${esc(item.id)}">
            <div class="coeval-peer-head">
              <div class="coeval-peer-identity">
                <span class="coeval-avatar" aria-hidden="true">${esc(item.initials)}</span>
                <div>
                  <strong style="display:block;font-size:15px;">${esc(item.evaluatorName)}</strong>
                  <span style="font-size:12.5px;color:var(--muted);">${esc(item.role)} · ${esc(item.date)}</span>
                </div>
              </div>
              <span class="coeval-score-badge tier-top">Promedio emitido: ${esc(item.assignedAverage)} / 10</span>
            </div>

            <ul class="coeval-result-list">
              ${item.evaluations
                .map(
                  (ev) => `
                <li class="coeval-result-item">
                  <div class="coeval-result-item-head">
                    <strong>${esc(ev.peerName)}</strong>
                    <span class="coeval-mini-score">${ev.score} / 10</span>
                  </div>
                  <p class="coeval-result-note">${esc(ev.note)}</p>
                </li>
              `,
                )
                .join("")}
            </ul>

            <div class="coeval-pdf-card-actions">
              <button
                type="button"
                class="coeval-result-preview-btn"
                data-result-preview="${esc(item.pdfPath)}"
                data-result-title="${esc(item.pdfName)}"
                aria-pressed="false"
              >Ver PDF</button>
              <a class="button" href="${esc(item.pdfPath)}" target="_blank" rel="noopener">Abrir ↗</a>
              <a class="button primary" href="${esc(item.pdfPath)}" download="${esc(item.pdfName)}">Descargar PDF</a>
            </div>
          </article>
        `,
        ).join("")}
      </div>

      ${
        includeOwnViewer
          ? `
        <div id="coeval-results-viewer-box" style="margin-top:18px;display:none;gap:10px;">
          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;">
            <strong id="coeval-results-preview-label">Vista previa de resultados: ${esc(first.pdfName)}</strong>
            <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">
              <a id="coeval-results-preview-open" href="${esc(first.pdfPath)}" target="_blank" rel="noopener">Abrir PDF en pestaña nueva ↗</a>
              <button type="button" id="coeval-results-viewer-close">Ocultar visor</button>
            </div>
          </div>
          <iframe
            id="coeval-results-viewer"
            class="coeval-pdf-viewer"
            title="Visor de resultados oficiales de coevaluación"
            loading="lazy"
          ></iframe>
        </div>
      `
          : ""
      }
    </div>
  `;
}

// --- Biblioteca Documental: Sección Coevaluación del equipo ---
export function renderLibraryCoevaluationSection() {
  return `
  <section class="coeval-library-section" id="biblioteca-coevaluacion" aria-labelledby="coeval-lib-title">
    <div class="coeval-island">
      <div class="coeval-header-bar">
        <div>
          <span class="eyebrow">GESTIÓN DE EQUIPO · NEXUS CORE</span>
          <h2 id="coeval-lib-title" style="margin-bottom:8px;">Coevaluación del equipo</h2>
          <p style="margin:0;color:var(--muted);max-width:68ch;">
            Consulta los resultados oficiales entregados el 11/12/2026 por los cuatro integrantes de Nexus Core, así como los formatos base sin contestar y el evaluador interactivo en navegador.
          </p>
        </div>
        <a class="button primary" href="#coevaluacion">Abrir evaluación interactiva →</a>
      </div>
    </div>

    ${renderCompletedResultsBlock({ includeOwnViewer: false })}

    <div class="coeval-island">
      <h3>Integrantes y formatos individuales (sin contestar)</h3>
      <p style="color:var(--muted);margin-bottom:14px;">
        Descarga el formato PDF rellenable correspondiente a tu perfil o previsualiza cualquier documento (formato base o resultado contestado) en el visor integrado.
      </p>
      <div class="coeval-pdf-grid">
        ${COEVAL_MEMBERS.map(
          (m, idx) => `
          <article class="coeval-pdf-card">
            <div class="coeval-peer-identity">
              <span class="coeval-avatar" aria-hidden="true">${esc(m.initials)}</span>
              <div>
                <strong style="display:block;font-size:14.5px;">${esc(m.name)}</strong>
                <span style="font-size:12.5px;color:var(--muted);">${esc(m.role)}</span>
              </div>
            </div>
            <div class="coeval-pdf-card-actions">
              <button type="button" class="coeval-preview-btn" data-pdf-preview="${esc(m.pdfPath)}" data-pdf-title="${esc(m.pdfName)}" aria-pressed="${idx === 0 ? "true" : "false"}">Ver PDF</button>
              <a class="button" href="${esc(m.pdfPath)}" download="${esc(m.pdfName)}">Descargar PDF</a>
            </div>
          </article>
        `,
        ).join("")}
      </div>

      <div style="margin-top:18px;display:grid;gap:10px;">
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;">
          <strong id="coeval-preview-label">Vista previa: ${esc(COEVAL_MEMBERS[0].pdfName)}</strong>
          <a id="coeval-preview-open" href="${esc(COEVAL_MEMBERS[0].pdfPath)}" target="_blank" rel="noopener">Abrir PDF en pestaña nueva ↗</a>
        </div>
        <iframe
          id="coeval-pdf-viewer"
          class="coeval-pdf-viewer"
          title="Visor de formato individual de coevaluación"
          src="${esc(COEVAL_MEMBERS[0].pdfPath)}"
          loading="lazy"
        ></iframe>
      </div>
    </div>

    <div class="coeval-island">
      <h3>Criterios y escala de calificación (1 al 10)</h3>
      <div class="coeval-criteria-grid" style="margin-bottom:16px;">
        ${COEVAL_CRITERIA.map(
          (c, i) => `
          <div class="coeval-criteria-item">
            <strong style="display:block;margin-bottom:4px;">0${i + 1} · ${esc(c.title)}</strong>
            <span style="font-size:13px;color:var(--muted);">${esc(c.detail)}</span>
          </div>
        `,
        ).join("")}
      </div>
      <div class="table-scroll" tabindex="0" role="region" aria-label="Escala de calificación de coevaluación">
        <table>
          <thead>
            <tr><th>Rango</th><th>Nivel</th><th>Descripción</th></tr>
          </thead>
          <tbody>
            <tr><td><strong>1 – 3</strong></td><td>Requiere apoyo</td><td>Participación por debajo de lo esperado o bloqueos sin seguimiento.</td></tr>
            <tr><td><strong>4 – 5</strong></td><td>En desarrollo</td><td>Cumplimiento parcial de acuerdos con acompañamiento frecuente.</td></tr>
            <tr><td><strong>6 – 7</strong></td><td>Cumple adecuadamente</td><td>Entregas consistentes dentro del alcance y comunicación funcional.</td></tr>
            <tr><td><strong>8 – 9</strong></td><td>Desempeño destacado</td><td>Alta calidad técnica, iniciativa y colaboración activa.</td></tr>
            <tr><td><strong>10</strong></td><td>Excelencia y liderazgo</td><td>Aporte sobresaliente en calidad, resolución y coordinación.</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>`;
}

export function wireLibraryCoevaluation(container) {
  const viewer = container.querySelector("#coeval-pdf-viewer");
  const label = container.querySelector("#coeval-preview-label");
  const openLink = container.querySelector("#coeval-preview-open");
  const templateButtons = container.querySelectorAll("[data-pdf-preview]");
  const resultButtons = container.querySelectorAll("[data-result-preview]");
  if (!viewer || (!templateButtons.length && !resultButtons.length)) return;

  const allButtons = [...templateButtons, ...resultButtons];
  for (const btn of allButtons) {
    btn.addEventListener("click", () => {
      const src = btn.dataset.pdfPreview || btn.dataset.resultPreview;
      const title = btn.dataset.pdfTitle || btn.dataset.resultTitle;
      viewer.src = src;
      if (label) label.textContent = "Vista previa: " + title;
      if (openLink) openLink.href = src;
      for (const b of allButtons) {
        b.setAttribute("aria-pressed", String(b === btn));
      }
      if (btn.dataset.resultPreview) {
        viewer.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    });
  }
}

// --- Full Interactive Coevaluation System (#coevaluacion) ---
export function mountCoevaluation(main) {
  let evaluatorId = loadSelectedEvaluator();
  let draft = loadDraft(evaluatorId);
  let statusMessage = "";

  function render() {
    const evaluator =
      COEVAL_MEMBERS.find((m) => m.id === evaluatorId) || COEVAL_MEMBERS[0];
    const peers = getPeersForEvaluator(evaluator.id);
    const assignedScores = peers.map((p) => Number(draft[p.id]?.score || 0));
    const completedCount = assignedScores.filter((s) => s >= 1 && s <= 10).length;
    const progressPct = Math.round((completedCount / peers.length) * 100);
    const average = computeAverage(assignedScores);
    const allComplete = completedCount === peers.length;

    main.innerHTML = `
      <div class="page-heading">
        <span class="eyebrow">COEVALUACIÓN DEL EQUIPO · NEXUS CORE</span>
        <h1>Evaluación interactiva entre pares</h1>
        <p>Selecciona tu perfil, califica a tus tres compañeros del 1 al 10, revisa el promedio calculado y descarga tu reporte personalizado en PDF o JSON.</p>
      </div>

      <div class="coeval-shell">
        <section class="coeval-island" aria-label="Identidad visual y privacidad">
          <div class="coeval-header-bar">
            <div class="coeval-brand-pair">
              <img src="assets/images/productLogo.jpeg" alt="Quantify Core" width="44" height="44" />
              <img src="assets/images/enterpriseLogo.jpeg" alt="Nexus Core" width="44" height="44" />
              <div>
                <strong style="display:block;font-size:15px;">Quantify Core V2 · Nexus Core</strong>
                <span style="font-size:13px;color:var(--muted);">Formato privado en navegador · GitHub Pages</span>
              </div>
            </div>
            <div class="coeval-actions-row">
              <a class="button" href="#biblioteca#biblioteca-coevaluacion">Ver formatos PDF sin contestar</a>
              <a class="button" href="${esc(evaluator.pdfPath)}" download="${esc(evaluator.pdfName)}">Descargar mi formato en blanco</a>
            </div>
          </div>

          <div class="coeval-privacy-banner" style="margin-top:16px;" role="note">
            <span>
              <strong>Privacidad local:</strong> La selección del evaluador <strong>no constituye autenticación</strong>. Tus avances se guardan únicamente en <code>localStorage</code> de este navegador, nunca se envían a GitHub ni exponen resultados de otros evaluadores.
            </span>
            <button type="button" id="coeval-clear-local" class="coeval-btn-danger">Eliminar datos locales</button>
          </div>
        </section>

        <section class="coeval-island" aria-labelledby="coeval-step-1">
          <div class="coeval-header-bar">
            <div>
              <span class="eyebrow">PASO 1 · EVALUADOR</span>
              <h2 id="coeval-step-1" style="margin-bottom:4px;">¿Quién realiza la evaluación?</h2>
            </div>
            <span class="coeval-self-guard" role="status">
              Autoevaluación bloqueada para: ${esc(evaluator.name)}
            </span>
          </div>

          <div class="coeval-evaluators" role="group" aria-label="Seleccionar evaluador">
            ${COEVAL_MEMBERS.map(
              (m) => `
              <button
                type="button"
                class="coeval-profile-btn"
                data-evaluator-id="${esc(m.id)}"
                aria-pressed="${m.id === evaluator.id ? "true" : "false"}"
              >
                <span class="coeval-avatar" aria-hidden="true">${esc(m.initials)}</span>
                <span class="coeval-profile-name">${esc(m.name)}</span>
                <span class="coeval-profile-role">${esc(m.role)}</span>
              </button>
            `,
            ).join("")}
          </div>
        </section>

        <section class="coeval-island" aria-label="Progreso y promedio">
          <div class="coeval-metrics-grid">
            <div class="coeval-metric-card">
              <span class="coeval-metric-label">Progreso de evaluación</span>
              <span class="coeval-metric-value" id="coeval-progress-text">${completedCount} de ${peers.length} (${progressPct}%)</span>
              <div class="coeval-progress-track" aria-hidden="true">
                <div class="coeval-progress-fill" id="coeval-progress-bar" style="width:${progressPct}%"></div>
              </div>
            </div>
            <div class="coeval-metric-card">
              <span class="coeval-metric-label">Promedio asignado</span>
              <span class="coeval-metric-value" id="coeval-average-text">${average !== null ? average.toFixed(2) + " / 10" : "— / 10"}</span>
              <span style="font-size:12.5px;color:var(--muted);display:block;margin-top:6px;">Calculado automáticamente sobre compañeros calificados</span>
            </div>
            <div class="coeval-metric-card">
              <span class="coeval-metric-label">Estado del borrador</span>
              <span class="coeval-metric-value" style="font-size:18px;">${allComplete ? "Listo para exportar" : "En progreso"}</span>
              <span style="font-size:12.5px;color:var(--muted);display:block;margin-top:6px;">Guardado automático en LocalStorage</span>
            </div>
          </div>
        </section>

        <section class="coeval-island" aria-labelledby="coeval-step-2">
          <span class="eyebrow">PASO 2 · CALIFICACIÓN DEL 1 AL 10</span>
          <h2 id="coeval-step-2" style="margin-bottom:6px;">Evalúa a tus tres compañeros</h2>
          <p style="color:var(--muted);margin-bottom:18px;">
            Asigna una calificación entera del 1 al 10 a cada integrante y añade observaciones técnicas si lo deseas.
          </p>

          <div class="coeval-peers-grid">
            ${peers
              .map((peer, idx) => {
                const entry = draft[peer.id] || {};
                const score = Number(entry.score || 0);
                const meta = getScoreMeta(score);
                return `
                <article class="coeval-peer-card${score >= 1 && score <= 10 ? " is-complete" : ""}" id="coeval-peer-${esc(peer.id)}" data-peer-card="${esc(peer.id)}">
                  <div class="coeval-peer-head">
                    <div class="coeval-peer-identity">
                      <span class="coeval-avatar" aria-hidden="true">${esc(peer.initials)}</span>
                      <div>
                        <span style="font-size:11.5px;color:var(--muted);display:block;">COMPAÑERO ${idx + 1} DE ${peers.length}</span>
                        <strong style="font-size:16px;">${esc(peer.name)}</strong>
                        <span style="display:block;font-size:13px;color:var(--muted);">${esc(peer.role)}</span>
                      </div>
                    </div>
                    <span class="coeval-score-badge ${esc(meta.tier)}" data-peer-badge="${esc(peer.id)}">
                      ${score >= 1 && score <= 10 ? `${score}/10 · ${esc(meta.label)}` : "Sin calificar"}
                    </span>
                  </div>

                  <div>
                    <span style="display:block;font-size:13px;font-weight:600;margin-bottom:8px;">Calificación (1 al 10):</span>
                    <div class="coeval-score-pills" role="group" aria-label="Calificación para ${esc(peer.name)}">
                      ${Array.from({ length: 10 }, (_, i) => i + 1)
                        .map(
                          (val) => `
                        <button
                          type="button"
                          class="coeval-score-pill"
                          data-peer-score="${esc(peer.id)}"
                          data-value="${val}"
                          aria-pressed="${score === val ? "true" : "false"}"
                        >${val}</button>
                      `,
                        )
                        .join("")}
                    </div>
                  </div>

                  <label class="coeval-notes-label">
                    Observaciones técnicas (opcional, se incluye en tu PDF y JSON local)
                    <textarea
                      class="coeval-notes-input"
                      data-peer-notes="${esc(peer.id)}"
                      placeholder="Ej. Excelente coordinación en PRs, entrega puntual de contratos..."
                    >${esc(entry.notes || "")}</textarea>
                  </label>
                </article>
              `;
              })
              .join("")}
          </div>
        </section>

        <section class="coeval-island" aria-labelledby="coeval-step-3">
          <span class="eyebrow">PASO 3 · REVISIÓN Y EXPORTACIÓN</span>
          <h2 id="coeval-step-3" style="margin-bottom:8px;">Revisar, modificar y descargar resultados</h2>
          <p style="color:var(--muted);margin-bottom:14px;">
            Verifica tus calificaciones antes de generar el PDF personalizado o el JSON de consolidación.
          </p>

          <div class="table-scroll" tabindex="0" role="region" aria-label="Resumen de coevaluación">
            <table class="coeval-review-table">
              <thead>
                <tr>
                  <th>Compañero</th>
                  <th>Calificación</th>
                  <th>Nivel</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                ${peers
                  .map((peer) => {
                    const score = Number(draft[peer.id]?.score || 0);
                    const meta = getScoreMeta(score);
                    return `
                    <tr>
                      <td><strong>${esc(peer.name)}</strong></td>
                      <td>${score >= 1 && score <= 10 ? `<strong>${score} / 10</strong>` : "Pendiente"}</td>
                      <td>${esc(meta.label)}</td>
                      <td><button type="button" data-focus-peer="${esc(peer.id)}">Modificar</button></td>
                    </tr>
                  `;
                  })
                  .join("")}
              </tbody>
            </table>
          </div>

          <div class="coeval-actions-row" style="margin-top:18px;">
            <button type="button" id="coeval-download-pdf" class="button primary"${allComplete ? "" : " disabled"}>
              Descargar PDF personalizado
            </button>
            <button type="button" id="coeval-download-json" class="button"${allComplete ? "" : " disabled"}>
              Exportar resultados en JSON
            </button>
            <span class="coeval-status-toast" id="coeval-status" role="status" aria-live="polite">
              ${esc(statusMessage || (allComplete ? "Todas las calificaciones están completas y listas para descargar." : `Completa los ${peers.length - completedCount} compañeros restantes para habilitar la descarga.`))}
            </span>
          </div>
        </section>

        ${renderCompletedResultsBlock({ includeOwnViewer: true })}
      </div>
    `;

    // Wire evaluator switch
    for (const btn of main.querySelectorAll("[data-evaluator-id]")) {
      btn.addEventListener("click", () => {
        const nextId = btn.dataset.evaluatorId;
        if (!COEVAL_MEMBERS.some((m) => m.id === nextId)) return;
        evaluatorId = nextId;
        saveSelectedEvaluator(evaluatorId);
        draft = loadDraft(evaluatorId);
        statusMessage = "";
        render();
      });
    }

    // Wire 1-10 score pills
    for (const pill of main.querySelectorAll("[data-peer-score]")) {
      pill.addEventListener("click", () => {
        const peerId = pill.dataset.peerScore;
        if (peerId === evaluatorId) return; // Self-evaluation guard
        const val = Number(pill.dataset.value);
        if (!Number.isInteger(val) || val < 1 || val > 10) return;
        draft[peerId] = { ...(draft[peerId] || {}), score: val };
        saveDraft(evaluatorId, draft);
        statusMessage = `Calificación ${val}/10 guardada localmente.`;
        render();
      });
    }

    // Wire notes inputs without losing focus
    for (const textarea of main.querySelectorAll("[data-peer-notes]")) {
      textarea.addEventListener("input", () => {
        const peerId = textarea.dataset.peerNotes;
        if (peerId === evaluatorId) return;
        draft[peerId] = { ...(draft[peerId] || {}), notes: textarea.value };
        saveDraft(evaluatorId, draft);
      });
    }

    // Wire review "Modificar" buttons
    for (const btn of main.querySelectorAll("[data-focus-peer]")) {
      btn.addEventListener("click", () => {
        const target = main.querySelector("#coeval-peer-" + btn.dataset.focusPeer);
        if (target) {
          target.scrollIntoView({ behavior: "smooth", block: "center" });
          const firstPill = target.querySelector(".coeval-score-pill");
          firstPill?.focus();
        }
      });
    }

    // Wire Clear Local Data
    main.querySelector("#coeval-clear-local")?.addEventListener("click", () => {
      clearAllCoevalLocalData();
      draft = {};
      statusMessage = "Datos locales eliminados de este navegador.";
      render();
    });

    // Build export payload
    function buildPayload() {
      const now = new Date();
      return {
        schemaVersion: "2.0",
        project: "Quantify Core V2",
        team: "Nexus Core",
        privacy: {
          storage: "local-browser-only",
          authenticated: false,
          publishedToGitHub: false,
        },
        generatedAt: now.toISOString(),
        dateLabel: now.toLocaleDateString("es-MX"),
        evaluator: {
          id: evaluator.id,
          name: evaluator.name,
          role: evaluator.role,
        },
        evaluations: peers.map((peer) => {
          const score = Number(draft[peer.id]?.score || 0);
          const meta = getScoreMeta(score);
          return {
            id: peer.id,
            name: peer.name,
            role: peer.role,
            score,
            level: meta.label,
            notes: (draft[peer.id]?.notes || "").trim(),
          };
        }),
        average: computeAverage(peers.map((p) => Number(draft[p.id]?.score || 0))),
      };
    }

    // Wire PDF download
    main.querySelector("#coeval-download-pdf")?.addEventListener("click", () => {
      const payload = buildPayload();
      const blob = buildPersonalizedPdfBlob(payload);
      const stamp = payload.generatedAt.slice(0, 10);
      const filename = `Coevaluacion_Resultados_${evaluator.id}_${stamp}.pdf`;
      triggerDownload(blob, filename);
      statusMessage = `PDF generado y descargado: ${filename}`;
      const statusEl = main.querySelector("#coeval-status");
      if (statusEl) statusEl.textContent = statusMessage;
    });

    // Wire JSON download
    main.querySelector("#coeval-download-json")?.addEventListener("click", () => {
      const payload = buildPayload();
      const blob = new Blob([JSON.stringify(payload, null, 2) + "\n"], {
        type: "application/json;charset=utf-8",
      });
      const stamp = payload.generatedAt.slice(0, 10);
      const filename = `Coevaluacion_Resultados_${evaluator.id}_${stamp}.json`;
      triggerDownload(blob, filename);
      statusMessage = `JSON exportado: ${filename}`;
      const statusEl = main.querySelector("#coeval-status");
      if (statusEl) statusEl.textContent = statusMessage;
    });

    // Wire completed results PDF viewer buttons
    const resBox = main.querySelector("#coeval-results-viewer-box");
    const resViewer = main.querySelector("#coeval-results-viewer");
    const resLabel = main.querySelector("#coeval-results-preview-label");
    const resOpen = main.querySelector("#coeval-results-preview-open");
    const resClose = main.querySelector("#coeval-results-viewer-close");
    const resBtns = main.querySelectorAll("[data-result-preview]");
    for (const btn of resBtns) {
      btn.addEventListener("click", () => {
        const src = btn.dataset.resultPreview;
        const title = btn.dataset.resultTitle;
        if (resBox) resBox.style.display = "grid";
        if (resViewer && src) resViewer.src = src;
        if (resLabel && title) resLabel.textContent = "Vista previa de resultados: " + title;
        if (resOpen && src) resOpen.href = src;
        for (const b of resBtns) {
          b.setAttribute("aria-pressed", String(b === btn));
        }
        resViewer?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
    }
    resClose?.addEventListener("click", () => {
      if (resBox) resBox.style.display = "none";
      if (resViewer) resViewer.removeAttribute("src");
      for (const b of resBtns) {
        b.setAttribute("aria-pressed", "false");
      }
    });
  }

  render();
}
