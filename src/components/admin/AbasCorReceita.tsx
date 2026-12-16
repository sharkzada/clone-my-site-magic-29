import {
  ABAS_COR_RECEITA,
  COR_BRANCA,
  COR_PERSONALIZADA_PADRAO,
  abaDaCor,
  clarearPapel,
  normalizarHex,
} from "@/lib/cor-receita";

/** Abas de cor do papel da receita, no lugar da escolha da matriz. */
export function AbasCorReceita({
  valor,
  onChange,
}: {
  valor: string;
  onChange: (hex: string) => void;
}) {
  const aba = abaDaCor(valor);
  const atual = normalizarHex(valor) ?? COR_BRANCA;
  const corPersonalizada = aba === "personalizada" ? atual : COR_PERSONALIZADA_PADRAO;

  return (
    <div>
      <p className="text-sm font-semibold">Cor da matriz</p>
      <div className="mt-2 flex flex-wrap gap-2" role="tablist" aria-label="Cor da matriz da receita">
        {ABAS_COR_RECEITA.map((item) => {
          const ativa = aba === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={ativa}
              onClick={() => onChange(item.cor)}
              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition ${
                ativa
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-background hover:bg-muted/40"
              }`}
            >
              <span
                className="size-4 rounded-full border border-black/15"
                style={{ backgroundColor: item.cor }}
                aria-hidden
              />
              {item.rotulo}
            </button>
          );
        })}
        <button
          type="button"
          role="tab"
          aria-selected={aba === "personalizada"}
          onClick={() => onChange(corPersonalizada)}
          className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition ${
            aba === "personalizada"
              ? "border-primary bg-primary/10 text-primary"
              : "border-border bg-background hover:bg-muted/40"
          }`}
        >
          <span
            className="size-4 rounded-full border border-black/15"
            style={{ backgroundColor: corPersonalizada }}
            aria-hidden
          />
          Personalizar
        </button>
      </div>
      {aba === "personalizada" ? (
        <label className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <input
            type="color"
            value={atual.toLowerCase()}
            onChange={(e) => onChange(clarearPapel(e.target.value))}
            className="h-8 w-12 cursor-pointer rounded border border-border bg-background p-0.5"
            aria-label="Escolher cor clara do papel"
          />
          <span>
            Entra bem clara no papel ({atual}). O azul de referência é {COR_PERSONALIZADA_PADRAO}.
          </span>
        </label>
      ) : null}
    </div>
  );
}
