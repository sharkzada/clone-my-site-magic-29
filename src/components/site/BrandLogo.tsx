/** Marca Clicou Consulta — visual hospitalar para header, auth, convite e conta. */

export const MARCA = {
  nome: "Clicou Consulta",
  tagline: "Atendimento médico hospitalar",
} as const;

/** Ícone da marca (estrela / selo clínico no quadrado verde). */
export function MarcaIcone({
  className = "size-11",
  titulo = MARCA.nome,
}: {
  className?: string;
  titulo?: string;
}) {
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#0f5c4c] shadow-md shadow-teal-900/20 ring-1 ring-black/5 ${className}`}
      role="img"
      aria-label={titulo}
    >
      <svg viewBox="0 0 48 48" className="size-[62%] text-white" aria-hidden>
        {/* Estrela de 4 pontas */}
        <path
          fill="currentColor"
          d="M24 8.5c.55 0 1 .28 1.22.74l3.4 7.1 7.7 1.2c1.1.17 1.55 1.5.76 2.27l-5.6 5.5 1.35 7.7c.2 1.1-.95 1.95-1.93 1.42L24 30.9l-6.9 3.53c-.98.5-2.13-.32-1.93-1.42l1.35-7.7-5.6-5.5c-.79-.77-.34-2.1.76-2.27l7.7-1.2 3.4-7.1c.22-.46.67-.74 1.22-.74Z"
        />
        {/* Cruz / plus clínica */}
        <path
          fill="currentColor"
          opacity="0.95"
          d="M33.2 12.2h2.2v2.2h2.2v2.2h-2.2v2.2h-2.2v-2.2h-2.2v-2.2h2.2z"
        />
        {/* Ponto de validação */}
        <circle cx="15.2" cy="33.5" r="2.35" fill="currentColor" />
      </svg>
    </span>
  );
}

/** Logo + nome hospitalar (usa no header, auth, convite…). */
export function BrandLogo({
  variante = "completo",
  claro = false,
  className = "",
}: {
  /** completo = ícone + nome + tagline; compacto = ícone + nome; icone = só selo */
  variante?: "completo" | "compacto" | "icone";
  /** Texto claro (sobre fundo verde) */
  claro?: boolean;
  className?: string;
}) {
  if (variante === "icone") {
    return <MarcaIcone className={className || "size-11"} />;
  }

  return (
    <span className={`inline-flex items-center gap-3 ${className}`}>
      <MarcaIcone className="size-11" />
      <span className="min-w-0 leading-tight">
        <span
          className={`block text-[15px] font-extrabold tracking-tight sm:text-base ${
            claro ? "text-white" : "text-[#0f5c4c]"
          }`}
        >
          {MARCA.nome}
        </span>
        {variante === "completo" && (
          <span
            className={`mt-0.5 block text-[11px] font-medium sm:text-xs ${
              claro ? "text-white/80" : "text-slate-500"
            }`}
          >
            {MARCA.tagline}
          </span>
        )}
      </span>
    </span>
  );
}
