/** Marca MedVitta — visual do centro médico para header, auth, convite e conta. */
import logoMedVitta from "@/assets/medvitta-logo.png";

export const MARCA = {
  nome: "MedVitta",
  tagline: "Centro médico",
} as const;

/** Ícone / logo da marca. */
export function MarcaIcone({
  className = "size-11",
  titulo = MARCA.nome,
}: {
  className?: string;
  titulo?: string;
}) {
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-black shadow-md shadow-black/25 ring-1 ring-white/10 ${className}`}
      role="img"
      aria-label={titulo}
    >
      {/* Recorte só do símbolo à esquerda do PNG (ícone + texto juntos no asset). */}
      <img
        src={logoMedVitta}
        alt=""
        className="absolute left-0 top-1/2 h-[118%] w-auto max-w-none -translate-y-1/2 object-cover object-left"
        style={{ marginLeft: "-6%" }}
        draggable={false}
      />
    </span>
  );
}

/** Logo + nome (usa no header, auth, convite…). */
export function BrandLogo({
  variante = "completo",
  claro = false,
  className = "",
}: {
  /** completo = ícone + nome + tagline; compacto = ícone + nome; icone = só selo */
  variante?: "completo" | "compacto" | "icone";
  /** Texto claro (sobre fundo escuro/verde) */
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
            claro ? "text-white" : "text-slate-900"
          }`}
        >
          {MARCA.nome}
        </span>
        {variante === "completo" && (
          <span
            className={`mt-0.5 block text-[11px] font-medium uppercase tracking-[0.14em] sm:text-xs ${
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
