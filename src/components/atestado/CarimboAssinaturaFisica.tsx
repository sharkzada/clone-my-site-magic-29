/**
 * Carimbo padrão da matriz física: rubrica fixa (rabisco tipo L) +
 * nome/CRM dinâmicos do médico escolhido no sistema.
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
        <div className="relative h-14 w-28 shrink-0 overflow-hidden">
          <img
            src={RUBRICA_FISICA_URL}
            alt=""
            aria-hidden
            className="absolute inset-0 m-auto h-[90%] w-[90%] object-contain"
          />
          <div
            className="absolute inset-0 flex flex-col items-center justify-center select-none text-center leading-tight"
            style={{
              color: "#1e4db7",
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
      {/* Rubrica fixa por baixo + carimbo azul do médico por cima */}
      <div className="relative mx-auto w-full" style={{ minHeight: "14cqw" }}>
        <img
          src={RUBRICA_FISICA_URL}
          alt=""
          aria-hidden
          className="pointer-events-none absolute inset-x-[4%] bottom-[18%] top-0 m-auto w-[92%] object-contain object-bottom"
          style={{ filter: "contrast(1.4) brightness(0.35)" }}
        />
        <div
          className="relative z-[1] mx-auto select-none px-[4%] py-[2cqw]"
          style={{
            color: "#1e4db7",
            transform: "rotate(-8deg)",
            fontFamily: "Georgia, 'Times New Roman', serif",
            fontWeight: 700,
            letterSpacing: "0.02em",
            lineHeight: 1.15,
            filter: "contrast(1.15)",
          }}
        >
          <div className="text-[2.1cqw] uppercase">{nomeLimpo}</div>
          <div className="mt-[0.3cqw] text-[1.55cqw] tracking-wide">{crmLinha}</div>
        </div>
      </div>
      <div className="mt-[0.4cqw] border-t border-black pt-[0.6cqw] text-[1.7cqw]">
        (Dr {nomeLimpo})
      </div>
    </div>
  );
}
