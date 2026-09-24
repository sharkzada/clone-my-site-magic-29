import { useMemo, useState } from "react";
import { Children, type ReactNode } from "react";
import { Loader2, Search, X } from "lucide-react";
import { ESTADOS } from "@/lib/localidades";
import { useCidades } from "@/lib/useCidades";

function normalizar(t: string) {
  return t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

const NOMES_UF: Record<string, string> = {
  AC: "Acre", AL: "Alagoas", AP: "Amapá", AM: "Amazonas", BA: "Bahia",
  CE: "Ceará", DF: "Distrito Federal", ES: "Espírito Santo", GO: "Goiás",
  MA: "Maranhão", MT: "Mato Grosso", MS: "Mato Grosso do Sul", MG: "Minas Gerais",
  PA: "Pará", PB: "Paraíba", PR: "Paraná", PE: "Pernambuco", PI: "Piauí",
  RJ: "Rio de Janeiro", RN: "Rio Grande do Norte", RS: "Rio Grande do Sul",
  RO: "Rondônia", RR: "Roraima", SC: "Santa Catarina", SP: "São Paulo",
  SE: "Sergipe", TO: "Tocantins",
};

type PropsBase = {
  value: string;
  onChange: (valor: string) => void;
  className?: string;
  placeholder?: string;
};

/** Campo de UF com busca: digite o código ou o nome do estado ("sp", "são paulo"). */
export function CampoUf({ value, onChange, className = "", placeholder }: PropsBase) {
  const [texto, setTexto] = useState("");
  const [aberto, setAberto] = useState(false);

  const resultados = useMemo(() => {
    const q = normalizar(texto.trim());
    if (!q) return ESTADOS;
    return ESTADOS.filter(
      (uf) => normalizar(uf).includes(q) || normalizar(NOMES_UF[uf] ?? "").includes(q),
    );
  }, [texto]);

  function escolher(uf: string) {
    onChange(uf);
    setTexto("");
    setAberto(false);
  }

  return (
    <CampoDropdown
      className={className}
      aberto={aberto && !value}
      valorSelecionado={value}
      onLimpar={() => escolher("")}
      texto={texto}
      setTexto={(t) => {
        setTexto(t);
        setAberto(true);
      }}
      abrir={() => setAberto(true)}
      fechar={() => {
        setTimeout(() => setAberto(false), 150);
        setTexto("");
      }}
      placeholder={placeholder ?? "Buscar estado (ex.: SP, São Paulo)…"}
      vazio="Nenhum estado encontrado."
    >
      {resultados.map((uf) => (
        <button
          key={uf}
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => escolher(uf)}
          className="block w-full px-3 py-2 text-left text-sm hover:bg-muted/50"
        >
          <span className="font-semibold">{uf}</span> — {NOMES_UF[uf]}
        </button>
      ))}
    </CampoDropdown>
  );
}

/** Campo de cidade com busca, alimentado pela API do IBGE a partir da UF. */
export function CampoCidade({
  value,
  onChange,
  uf,
  className = "",
  placeholder,
}: PropsBase & { uf: string }) {
  const [texto, setTexto] = useState("");
  const [aberto, setAberto] = useState(false);
  const { cidades, carregando } = useCidades(uf);

  const resultados = useMemo(() => {
    const q = normalizar(texto.trim());
    if (!q) return cidades;
    return cidades.filter((c) => normalizar(c).includes(q));
  }, [texto, cidades]);

  function escolher(cidade: string) {
    onChange(cidade);
    setTexto("");
    setAberto(false);
  }

  function aoSair() {
    // pequeno atraso para o clique na opção acontecer antes de fechar
    setTimeout(() => {
      setAberto(false);
      const digitado = texto.trim();
      if (digitado && digitado !== value.trim()) onChange(digitado);
      setTexto("");
    }, 150);
  }

  return (
    <CampoDropdown
      className={className}
      aberto={aberto && !value}
      valorSelecionado={value}
      onLimpar={() => escolher("")}
      texto={texto}
      setTexto={(t) => {
        setTexto(t);
        setAberto(true);
      }}
      abrir={() => setAberto(true)}
      fechar={aoSair}
      placeholder={
        placeholder ??
        (uf
          ? carregando
            ? "Carregando cidades…"
            : "Buscar cidade…"
          : "Selecione a UF primeiro…")
      }
      vazio={
        carregando
          ? "Carregando cidades…"
          : uf
            ? "Nenhuma cidade encontrada — saia do campo para usar o texto digitado."
            : "Escolha a UF antes de buscar a cidade."
      }
    >
      {resultados.slice(0, 300).map((c) => (
        <button
          key={c}
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => escolher(c)}
          className="block w-full px-3 py-2 text-left text-sm hover:bg-muted/50"
        >
          {c}
        </button>
      ))}
    </CampoDropdown>
  );
}

type DropdownProps = {
  children: ReactNode;
  aberto: boolean;
  valorSelecionado: string;
  onLimpar: () => void;
  texto: string;
  setTexto: (t: string) => void;
  abrir: () => void;
  fechar: () => void;
  placeholder: string;
  vazio: string;
  className?: string;
};

function CampoDropdown({
  children,
  aberto,
  valorSelecionado,
  onLimpar,
  texto,
  setTexto,
  abrir,
  fechar,
  placeholder,
  vazio,
  className = "",
}: DropdownProps) {
  const temValor = valorSelecionado.trim() !== "";
  const temOpcoes = Children.count(children) > 0;
  return (
    <div className={`relative ${className}`}>
      <div className="mt-1 flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 focus-within:border-primary">
        <Search className="size-4 shrink-0 text-muted-foreground" />
        {temValor && !aberto ? (
          <div className="flex w-full items-center justify-between gap-2">
            <span className="truncate text-sm font-normal">{valorSelecionado}</span>
            <button
              type="button"
              onClick={onLimpar}
              className="shrink-0 text-muted-foreground hover:text-foreground"
              aria-label="Limpar"
            >
              <X className="size-4" />
            </button>
          </div>
        ) : (
          <input
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onFocus={abrir}
            onBlur={fechar}
            placeholder={placeholder}
            className="w-full bg-transparent text-sm font-normal outline-none placeholder:text-muted-foreground/70"
          />
        )}
      </div>

      {aberto && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-64 overflow-y-auto rounded-xl border border-border bg-background shadow-lg">
          {temOpcoes ? (
            children
          ) : (
            <p className="flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground">
              {vazio.startsWith("Carregando") ? (
                <Loader2 className="size-3 animate-spin" />
              ) : null}
              {vazio}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
