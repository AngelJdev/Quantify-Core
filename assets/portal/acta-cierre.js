// Sección Acta de cierre · Quantify Core V2 / Nexus Core
// Presenta el expediente QC-REL-11 (Edición 2.0, 18/11/2026) con firmas autógrafas y visor PDF integrado.

const ACTA_PDF_PATH = "docs/gestion/Acta_Cierre_Version_Firmada.pdf";
const ACTA_PDF_DOWNLOAD = "11_Registro_cierre_version_firmas_fecha_firmada.pdf";

const ACTA_SIGNATORIES = [
  {
    name: "Ángel de Jesús Baños Tellez",
    initials: "AB",
    role: "Dirección del proyecto / desarrollador",
    date: "04/11/26",
    signed: true,
  },
  {
    name: "Francisco García García",
    initials: "FG",
    role: "Backend / desarrollador",
    date: "04/11/26",
    signed: true,
  },
  {
    name: "Al Farias Leyva",
    initials: "AF",
    role: "Frontend / desarrollador",
    date: "04/11/26",
    signed: true,
  },
  {
    name: "Jesús Alejandro Artiaga Morales",
    initials: "JA",
    role: "Base de datos / desarrollador",
    date: "04/11/26",
    signed: true,
  },
  {
    name: "M.T.I. Marco Antonio Ramírez Hernández",
    initials: "MR",
    role: "Cliente del proyecto · recepción y conformidad",
    date: "04/11/26",
    signed: false,
  },
];

export function mountClosingAct(main) {
  main.innerHTML = `
    <div class="page-heading">
      <span class="eyebrow">ACTA DE CIERRE · QC-REL-11 · EDICIÓN 2.0</span>
      <h1>Registro de cierre de versión y firmas</h1>
      <p>Control de liberación, verificación de las 8 puertas de cierre (G01–G08), límites de alcance, inventario de artefactos y firmas autógrafas del equipo Nexus Core.</p>
    </div>

    <div class="coeval-shell">
      <section class="coeval-island" aria-labelledby="acta-meta-title">
        <div class="coeval-header-bar">
          <div>
            <span class="eyebrow">DOCUMENTACIÓN DE INGENIERÍA / ENTREGA 11</span>
            <h2 id="acta-meta-title" style="margin-bottom:6px;">Expediente oficial firmado (19 páginas)</h2>
            <p style="margin:0;color:var(--muted);max-width:68ch;">
              Edición documental 2.0 fechada el <strong>18 de noviembre de 2026</strong>, basada en el corte técnico <code>16/11/2026</code> y vinculada al documento fuente <code>docs/gestion/acta-cierre.md</code>.
            </p>
          </div>
          <span class="coeval-score-badge tier-top">4 firmas autógrafas registradas · 04/11/26</span>
        </div>

        <div class="coeval-metrics-grid" style="margin-top:16px;">
          <div class="coeval-metric-card">
            <span class="coeval-metric-label">Clave documental</span>
            <span class="coeval-metric-value" style="font-size:20px;">QC-REL-11 · v2.0</span>
            <span style="font-size:12.5px;color:var(--muted);display:block;margin-top:6px;">18 noviembre 2026 · 19 páginas</span>
          </div>
          <div class="coeval-metric-card">
            <span class="coeval-metric-label">Puertas y evidencia</span>
            <span class="coeval-metric-value" style="font-size:20px;">G01 – G08 · CA-01 a CA-20</span>
            <span style="font-size:12.5px;color:var(--muted);display:block;margin-top:6px;">Trazabilidad Jira QUANCORE-40 y SHA</span>
          </div>
          <div class="coeval-metric-card">
            <span class="coeval-metric-label">Estado de recepción</span>
            <span class="coeval-metric-value" style="font-size:20px;">Firmado por Nexus Core</span>
            <span style="font-size:12.5px;color:var(--muted);display:block;margin-top:6px;">Sección 19 · Recepción sujeta a conformidad</span>
          </div>
        </div>

        <div class="coeval-actions-row" style="margin-top:18px;">
          <a class="button primary" href="${ACTA_PDF_PATH}" download="${ACTA_PDF_DOWNLOAD}">
            Descargar Acta de cierre (PDF)
          </a>
          <a class="button" href="${ACTA_PDF_PATH}" target="_blank" rel="noopener">
            Abrir PDF en pestaña nueva ↗
          </a>
          <a class="button" href="#documento?src=docs%2Fgestion%2Facta-cierre.md">
            Consultar fuente Markdown
          </a>
        </div>
      </section>

      <section class="coeval-island" aria-labelledby="acta-firmas-title">
        <span class="eyebrow">SECCIÓN 19 · FIRMAS DE CIERRE Y RECEPCIÓN</span>
        <h2 id="acta-firmas-title" style="margin-bottom:6px;">Conformidad y participantes del proyecto</h2>
        <p style="color:var(--muted);margin-bottom:14px;">
          Firmantes y roles registrados en el expediente PDF oficial con fecha indicada <code>04/11/26</code>.
        </p>

        <div class="acta-signatures-grid">
          ${ACTA_SIGNATORIES.map(
            (person) => `
            <article class="coeval-metric-card acta-sign-card">
              <div class="coeval-peer-identity">
                <span class="coeval-avatar" aria-hidden="true">${person.initials}</span>
                <div>
                  <strong style="display:block;font-size:14.5px;">${person.name}</strong>
                  <span style="font-size:12.5px;color:var(--muted);">${person.role}</span>
                </div>
              </div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:10px;flex-wrap:wrap;">
                <span class="coeval-score-badge ${person.signed ? "tier-top" : "tier-good"}">
                  ${person.signed ? "Firma registrada" : "Espacio de recepción"}
                </span>
                <span style="font-size:12px;color:var(--muted);">Fecha: ${person.date}</span>
              </div>
            </article>
          `,
          ).join("")}
        </div>
      </section>

      <section class="coeval-island" aria-labelledby="acta-visor-title">
        <div class="coeval-header-bar" style="margin-bottom:14px;">
          <div>
            <span class="eyebrow">DOCUMENTO COMPLETO INTEGRADO</span>
            <h2 id="acta-visor-title" style="margin-bottom:4px;">Visor directo · Registro de cierre de versión (QC-REL-11)</h2>
            <p class="acta-file-hint" style="margin:0;color:var(--muted);font-size:12.5px;">Archivo PDF: <code>${ACTA_PDF_DOWNLOAD}</code></p>
          </div>
          <a href="${ACTA_PDF_PATH}" target="_blank" rel="noopener">Pantalla completa / nueva pestaña ↗</a>
        </div>

        <iframe
          id="acta-cierre-viewer"
          class="coeval-pdf-viewer coeval-pdf-viewer-tall"
          title="Visor oficial del Acta de cierre de versión QC-REL-11"
          src="${ACTA_PDF_PATH}"
          loading="lazy"
        ></iframe>
      </section>
    </div>
  `;
}
