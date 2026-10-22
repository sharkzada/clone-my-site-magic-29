import { FileText } from "lucide-react";

/** Link/card de PDF anexado numa mensagem do chat. */
export function AnexoPdfChat({ anexo, escuro }: { anexo: string; escuro?: boolean }) {
  return (
    <a
      href={anexo}
      download="documento.pdf"
      target="_blank"
      rel="noreferrer"
      className={`mb-1 flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold ${
        escuro
          ? "bg-primary-foreground/15 text-primary-foreground"
          : "border border-border bg-surface text-foreground"
      }`}
    >
      <FileText className="size-4 shrink-0" />
      <span>Documento PDF — tocar para abrir</span>
    </a>
  );
}
