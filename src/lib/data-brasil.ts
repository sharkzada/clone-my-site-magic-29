/** Utilitários de data/hora no fuso de Brasília (UTC−3). */

const TZ = "America/Sao_Paulo";

/** datetime-local ou ISO → instante absoluto. Sem fuso = horário de Brasília. */
export function parseDataHoraBrasil(valor: string | null | undefined): Date | null {
  const bruto = String(valor ?? "").trim();
  if (!bruto) return null;
  // Já veio com fuso (ex.: ...Z do banco) — instante absoluto.
  if (/Z$/i.test(bruto) || /[-+]\d{2}:?\d{2}$/.test(bruto)) {
    const d = new Date(bruto);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const m = bruto.match(/^(\d{4}-\d{2}-\d{2})[T\s](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (m) {
    const d = new Date(`${m[1]}T${m[2]}:${m[3]}:${m[4] ?? "00"}-03:00`);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(bruto);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Instant → YYYY-MM-DD no calendário de Brasília. */
export function diaBrasilIso(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);
}

/** Instant → valor para &lt;input type="datetime-local"&gt; em Brasília. */
export function paraInputDataHoraBrasil(iso: string): string {
  const d = parseDataHoraBrasil(iso) ?? new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

/** Instant → "DD/MM/YYYY - HH:mm:ss" em Brasília (linha de emissão do documento). */
export function formatarEmissaoBrasil(d: Date): string {
  const parts = new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${get("day")}/${get("month")}/${get("year")} - ${get("hour")}:${get("minute")}:${get("second")}`;
}
