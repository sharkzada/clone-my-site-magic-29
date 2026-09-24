import { useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { CIDS, descricaoCid } from "@/lib/cid";

type Props = {
  value: string;
  onChange: (codigo: string) => void;
  className?: string;
  /** Permite digitar um CID livre fora da lista (padrão: true). */
  permitirLivre?: boolean;
};

function normalizar(t: string) {
  return t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

/** Campo de CID com busca: digite o sintoma ("enxaqueca", "covid") ou o código. */
export function CampoCid({ value, onChange, className = "", permitirLivre = true }: Props) {
  const [texto, setTexto] = useState("");
  const [aberto, setAberto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const selecionado = CIDS.find((c) => c.codigo === value);
  const livre = value.trim() !== "" && !selecionado;

  const resultados = useMemo(() => {
    const q = normalizar(texto.trim());
    if (!q) return CIDS;
    return CIDS.filter(
      (c) => normalizar(c.codigo).includes(q) || normalizar(c.descricao).includes(q),
    );
  }, [texto]);

  function escolher(codigo: string) {
    onChange(codigo);
    setTexto("");
    setAberto(false);
  }

  function aoSair() {
    // pequeno atraso para o clique na opção acontecer antes de fechar
    setTimeout(() => {
      setAberto(false);
      if (permitirLivre) {
        const digitado = texto.trim();
        if (digitado && !selecionado && digitado !== value.trim()) onChange(digitado);
      }
      setTexto("");
    }, 150);
  }

  return (
    <div ref={ref} className={`relative ${className}`}>
      <div className="mt-1 flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 focus-within:border-primary">
        <Search className="size-4 shrink-0 text-muted-foreground" />
        {selecionado || livre ? (
          <div className="flex w-full items-center justify-between gap-2">
            <span className="truncate text-sm font-normal">
              {selecionado
                ? `${selecionado.codigo} — ${selecionado.descricao}`
                : value.trim()}
            </span>
            <button
              type="button"
              onClick={() => escolher("")}
              className="shrink-0 text-muted-foreground hover:text-foreground"
              aria-label="Limpar CID"
            >
              <X className="size-4" />
            </button>
          </div>
        ) : (
          <input
            value={texto}
            onChange={(e) => {
              setTexto(e.target.value);
              setAberto(true);
            }}
            onFocus={() => setAberto(true)}
            onBlur={aoSair}
            placeholder="Buscar por sintoma ou código (ex.: enxaqueca, J11)…"
            className="w-full bg-transparent text-sm font-normal outline-none placeholder:text-muted-foreground/70"
          />
        )}
      </div>

      {aberto && !selecionado && !livre && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-64 overflow-y-auto rounded-xl border border-border bg-background shadow-lg">
          {resultados.length === 0 ? (
            <p className="px-3 py-2 text-xs text-muted-foreground">
              Nenhum CID encontrado{permitirLivre ? " — saia do campo para usar o texto digitado" : ""}.
            </p>
          ) : (
            resultados.map((c) => (
              <button
                key={c.codigo}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => escolher(c.codigo)}
                className="block w-full px-3 py-2 text-left text-sm hover:bg-muted/50"
              >
                <span className="font-semibold">{c.codigo}</span> — {c.descricao}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

export { descricaoCid };
