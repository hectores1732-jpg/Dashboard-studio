// Exportación de reportes: CSV descargable y reporte imprimible (Guardar como PDF).

export type Cell = string | number | null | undefined

/**
 * Escapa una celda CSV. Las celdas que empiezan con = + - @ se prefijan con
 * apóstrofo para que Excel no las interprete como fórmulas (inyección CSV).
 */
export function csvCell(value: Cell): string {
  if (value === null || value === undefined) return ""
  let text = String(value)
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`
  if (/[";\n\r,]/.test(text)) text = `"${text.replace(/"/g, '""')}"`
  return text
}

export function toCSV(headers: string[], rows: Cell[][]): string {
  return [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n")
}

export function downloadCSV(filename: string, headers: string[], rows: Cell[][]): void {
  // BOM para que Excel abra correctamente los acentos.
  const blob = new Blob(["﻿" + toCSV(headers, rows)], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename.endsWith(".csv") ? filename : `${filename}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function escapeHtml(value: Cell): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

export interface ReportSection {
  title: string
  kpis?: { label: string; value: string; hint?: string }[]
  table?: { headers: string[]; rows: Cell[][]; align?: ("left" | "right")[] }
  note?: string
}

export interface ReportDocument {
  title: string
  subtitle?: string
  workspace: string
  sections: ReportSection[]
}

export function reportHTML(doc: ReportDocument): string {
  const generated = new Intl.DateTimeFormat("es-CL", { dateStyle: "long", timeStyle: "short" }).format(new Date())
  const sections = doc.sections.map((section) => {
    const kpis = section.kpis?.length
      ? `<div class="kpis">${section.kpis.map((k) => `
          <div class="kpi"><div class="label">${escapeHtml(k.label)}</div><div class="value">${escapeHtml(k.value)}</div>${k.hint ? `<div class="hint">${escapeHtml(k.hint)}</div>` : ""}</div>`).join("")}</div>`
      : ""
    const table = section.table
      ? `<table><thead><tr>${section.table.headers.map((h, i) => `<th style="text-align:${section.table!.align?.[i] ?? "left"}">${escapeHtml(h)}</th>`).join("")}</tr></thead>
         <tbody>${section.table.rows.map((row) => `<tr>${row.map((c, i) => `<td style="text-align:${section.table!.align?.[i] ?? "left"}">${escapeHtml(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`
      : ""
    const note = section.note ? `<p class="note">${escapeHtml(section.note)}</p>` : ""
    return `<section><h2>${escapeHtml(section.title)}</h2>${kpis}${table}${note}</section>`
  }).join("")

  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${escapeHtml(doc.title)}</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:Inter,Segoe UI,Arial,sans-serif;color:#111421;padding:36px;font-size:12px;line-height:1.5}
  header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #6366f1;padding-bottom:14px;margin-bottom:22px}
  .brand{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#6366f1;font-weight:700}
  h1{font-size:22px;margin-top:4px} .sub{color:#555c70;margin-top:2px}
  .meta{text-align:right;color:#555c70;font-size:11px}
  section{margin-bottom:22px;page-break-inside:avoid} h2{font-size:14px;margin-bottom:10px}
  .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
  .kpi{border:1px solid #e4e6ee;border-radius:8px;padding:10px}
  .kpi .label{font-size:10px;text-transform:uppercase;letter-spacing:.06em;color:#555c70}
  .kpi .value{font-size:18px;font-weight:700;margin-top:2px} .kpi .hint{color:#828a9c;font-size:10px}
  table{width:100%;border-collapse:collapse} th{background:#f3f4f8;font-size:10px;text-transform:uppercase;letter-spacing:.05em}
  th,td{padding:7px 8px;border-bottom:1px solid #e4e6ee}
  .note{color:#555c70;margin-top:8px}
  footer{margin-top:28px;padding-top:10px;border-top:1px solid #e4e6ee;color:#828a9c;font-size:10px;text-align:center}
</style></head><body>
<header><div><div class="brand">${escapeHtml(doc.workspace)}</div><h1>${escapeHtml(doc.title)}</h1>${doc.subtitle ? `<div class="sub">${escapeHtml(doc.subtitle)}</div>` : ""}</div>
<div class="meta">Generado el<br>${escapeHtml(generated)}</div></header>
${sections}
<footer>Reporte generado en entorno de demostración · Datos sintéticos, sin valor comercial ni financiero.</footer>
</body></html>`
}

/**
 * Imprime el reporte en un iframe oculto (no lo bloquean los bloqueadores de
 * ventanas emergentes). El usuario elige «Guardar como PDF» en el diálogo.
 */
export function printReport(doc: ReportDocument): Promise<void> {
  return new Promise((resolve, reject) => {
    const iframe = document.createElement("iframe")
    iframe.setAttribute("aria-hidden", "true")
    iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden"
    document.body.appendChild(iframe)
    const frameDoc = iframe.contentDocument
    const frameWin = iframe.contentWindow
    if (!frameDoc || !frameWin) {
      iframe.remove()
      reject(new Error("No se pudo preparar el reporte para imprimir."))
      return
    }
    frameDoc.open()
    frameDoc.write(reportHTML(doc))
    frameDoc.close()
    setTimeout(() => {
      try {
        frameWin.focus()
        frameWin.print()
        resolve()
      } catch (error) {
        reject(error instanceof Error ? error : new Error("No se pudo abrir el diálogo de impresión."))
      } finally {
        setTimeout(() => iframe.remove(), 1000)
      }
    }, 150)
  })
}
