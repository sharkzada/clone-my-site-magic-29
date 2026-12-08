/**
 * Carimbo padrão da matriz física: mesmo estilo visual do PDF Celso,
 * com nome + CRM dinâmicos do médico escolhido no sistema.
 */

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
        <div
          className="select-none text-center leading-tight"
          style={{
            color: "#1e4db7",
            transform: "rotate(-7deg)",
            fontFamily: "Georgia, 'Times New Roman', serif",
            fontWeight: 700,
          }}
        >
          <p className="m-0 text-[11px] uppercase tracking-wide">{nomeLimpo}</p>
          <p className="m-0 text-[9px] tracking-wide">{crmLinha}</p>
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
      <div
        className="mx-auto select-none"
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
      <div className="mt-[2cqw] border-t border-black pt-[0.6cqw] text-[1.7cqw]">
        (Dr {nomeLimpo})
      </div>
    </div>
  );
}
