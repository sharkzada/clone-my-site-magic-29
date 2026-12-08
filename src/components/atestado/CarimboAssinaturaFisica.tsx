/**
 * Carimbo padrão da matriz física:
 * rubrica preta fixa (atrás) + nome/CRM azul dinâmicos (na frente).
 */

import { RUBRICA_FISICA_URL } from "@/lib/assinatura-fisica";

type Props = {
  nome: string;
  crm: string;
  uf?: string | null;
  /** Compacto para preview no painel admin. */
  compacto?: boolean;
};

export function CarimboAssinaturaFisica({ nome, crm, uf, compacto = false }: Props) {
  const nomeLimpo = nome.replace(/^Dr[a]?\.\s*/i, "").trim() || "—";
  const ufLimpa = (uf || "").trim().toUpperCase();
  const crmLimpo = (crm || "").trim();
  const crmLinha = ufLimpa
    ? `--------- CRM ${ufLimpa} ${crmLimpo} ---------`
    : `--------- CRM ${crmLimpo} ---------`;

  if (compacto) {
    return (
      <div className="flex items-center gap-3">
        <div className="relative h-14 w-32 shrink-0">
          <img
            src={RUBRICA_FISICA_URL}
            alt=""
            aria-hidden
            className="absolute inset-0 m-auto h-full w-full object-contain opacity-90"
          />
          <div
            className="absolute inset-0 z-[1] flex flex-col items-center justify-center select-none text-center leading-tight"
            style={{
              color: "#6b9eef",
              transform: "rotate(-7deg)",
              fontFamily: "Georgia, 'Times New Roman', serif",
              fontWeight: 700,
            }}
          >
            <p className="m-0 max-w-[95%] truncate text-[9px] uppercase tracking-wide">{nomeLimpo}</p>
            <p className="m-0 text-[8px] tracking-wide">{crmLinha}</p>
          </div>
        </div>
        <div className="border-l border-border pl-3 text-xs leading-relaxed">
          <p className="font-semibold">{nomeLimpo}</p>
          <p className="text-muted-foreground">
            CRM {crmLimpo}
            {ufLimpa ? ` / ${ufLimpa}` : ""}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="text-center">
      <div className="relative mx-auto w-full" style={{ minHeight: "15cqw" }}>
        {/* Rubrica preta atrás */}
        <img
          src={RUBRICA_FISICA_URL}
          alt=""
          aria-hidden
          className="absolute inset-x-[2%] top-0 z-0 mx-auto block w-[96%] object-contain object-center"
          style={{ maxHeight: "13cqw" }}
        />
        {/* Carimbo azul (nome/CRM) na frente */}
        <div
          className="relative z-[1] mx-auto select-none px-[2%] pt-[3.5cqw]"
          style={{
            color: "#6b9eef",
            transform: "rotate(-8deg)",
            fontFamily: "Georgia, 'Times New Roman', serif",
            fontWeight: 700,
            letterSpacing: "0.02em",
            lineHeight: 1.12,
          }}
        >
          <div className="text-[2.05cqw] uppercase">{nomeLimpo}</div>
          <div className="mt-[0.25cqw] text-[1.5cqw] tracking-wide">{crmLinha}</div>
        </div>
      </div>
      <div className="mt-[0.4cqw] border-t border-black pt-[0.6cqw] text-[1.7cqw]">
        (Dr {nomeLimpo})
      </div>
    </div>
  );
}
