import { useCallback, useEffect, useState } from "react";
import { carregarClarity, type ClarityMetrica } from "@/lib/clarity.functions";
import { useSiteConfig } from "@/lib/site-config";

const ROTULOS: Record<string, string> = {
  Traffic: "Tráfego",
  EngagementTime: "Tempo de engajamento",
  ScrollDepth: "Profundidade de rolagem",
  RageClickCount: "Cliques de raiva (rage clicks)",
  DeadClickCount: "Cliques mortos (dead clicks)",
  ExcessiveScroll: "Rolagem excessiva",
  QuickbackClick: "Voltas rápidas (quick back)",
  ScriptErrorCount: "Erros de JavaScript",
  ErrorClickCount: "Cliques com erro",
  PopularPages: "Páginas mais vistas",
};

const DICAS: Record<string, string> = {
  RageClickCount:
    "O visitante clicou várias vezes no mesmo ponto. Normalmente é algo que parece clicável mas não é, ou um botão lento.",
  DeadClickCount:
    "Clique que não gerou nenhuma reação na página. Vale revisar se o elemento deveria ser clicável.",
  ExcessiveScroll:
    "A pessoa rolou muito procurando algo. Considere subir as informações principais.",
  QuickbackClick:
    "Entrou e voltou rápido: a página não entregou o que a pessoa esperava.",
  ScriptErrorCount: "Erros de código no navegador do visitante. Costumam quebrar etapas do formulário.",
  ErrorClickCount: "Cliques que dispararam um erro na página.",
};

const CAMPOS: Record<string, string> = {
  sessionsCount: "Sessões",
  sessionsWithMetricPercentage: "% das sessões",
  sessionsWithoutMetricPercentage: "% sem o problema",
  pagesViews: "Visualizações",
  subTotal: "Total",
  totalSessionCount: "Sessões",
  totalBotSessionCount: "Sessões de robôs",
  distinctUserCount: "Visitantes únicos",
  pagesPerSessionPercentage: "Páginas por sessão",
  averageScrollDepth: "Rolagem média (%)",
  totalTime: "Tempo total (s)",
  activeTime: "Tempo ativo (s)",
  url: "Página",
  Url: "Página",
  Device: "Dispositivo",
  Browser: "Navegador",
  Country: "País",
  OS: "Sistema",
  Source: "Origem",
  Channel: "Canal",
};

function rotuloCampo(chave: string) {
  return CAMPOS[chave] ?? chave;
}

function Cartao({ titulo, valor, nota }: { titulo: string; valor: string; nota?: string }) {
  return (
    <div className="rounded-2xl bg-muted/40 p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{titulo}</p>
      <p className="mt-1 text-2xl font-bold text-foreground">{valor}</p>
      {nota ? <p className="mt-1 text-xs text-muted-foreground">{nota}</p> : null}
    </div>
  );
}

function Tabela({ linhas }: { linhas: Record<string, string>[] }) {
  const colunas = Array.from(new Set(linhas.flatMap((l) => Object.keys(l))));
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="text-xs uppercase tracking-wide text-muted-foreground">
            {colunas.map((c) => (
              <th key={c} className="whitespace-nowrap px-3 py-2 font-medium">
                {rotuloCampo(c)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.slice(0, 12).map((linha, i) => (
            <tr key={i} className="border-t border-border/60">
              {colunas.map((c) => (
                <td key={c} className="max-w-[280px] truncate px-3 py-2">
                  {linha[c] ?? "—"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ClarityPainel() {
  const config = useSiteConfig();
  const [dias, setDias] = useState(1);
  const [dimensao, setDimensao] = useState("");
  const [metricas, setMetricas] = useState<ClarityMetrica[]>([]);
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);

  const buscar = useCallback(async () => {
    setCarregando(true);
    setErro("");
    try {
      const r = await carregarClarity({ data: { dias, dimensao } });
      setMetricas(r.metricas);
      if (!r.ok) setErro(r.erro ?? "Não foi possível carregar os dados.");
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setCarregando(false);
    }
  }, [dias, dimensao]);

  useEffect(() => {
    void buscar();
    // busca inicial apenas; o Clarity limita a 10 consultas por dia
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const trafego = metricas.find((m) => m.metricName === "Traffic")?.information?.[0];
  const engajamento = metricas.find((m) => m.metricName === "EngagementTime")?.information?.[0];
  const fricoes = metricas.filter((m) => DICAS[m.metricName]);
  const demais = metricas.filter(
    (m) => !DICAS[m.metricName] && m.metricName !== "Traffic" && m.metricName !== "EngagementTime",
  );

  return (
    <div className="mt-6 space-y-6">
      {!config.clarity_id ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
          <p className="font-bold">Clarity ainda não está ligado neste site</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-[13px] leading-relaxed">
            <li>
              Abra{" "}
              <a
                href="https://clarity.microsoft.com"
                target="_blank"
                rel="noreferrer"
                className="font-semibold underline"
              >
                clarity.microsoft.com
              </a>{" "}
              e crie um projeto com o domínio do site.
            </li>
            <li>Copie o Project ID (Settings → Overview, ou na URL do projeto).</li>
            <li>
              No painel, vá em <b>Site / Integrações</b>, cole em{" "}
              <b>Microsoft Clarity (Project ID)</b> e salve.
            </li>
            <li>
              Confirme que <b>Rastreamento ativo</b> está ligado. O script só carrega se o visitante
              aceitar cookies de análise.
            </li>
          </ol>
          <p className="mt-3 text-[12px] text-amber-800">
            Com o ID salvo, as gravações de tela mostram se o paciente abandona o atestado e cai no
            chat — ideal pra achar esse erro de fluxo.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900">
          Clarity ativo · projeto <code className="font-mono text-xs">{config.clarity_id}</code>
          {" · "}
          <a
            href={`https://clarity.microsoft.com/projects/view/${config.clarity_id}/dashboard`}
            target="_blank"
            rel="noreferrer"
            className="font-semibold underline"
          >
            abrir gravações
          </a>
        </div>
      )}

      <div className="rounded-2xl bg-background p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="mr-auto text-lg font-bold">Clarity — desempenho e fricção</h2>
          <select
            value={dias}
            onChange={(e) => setDias(Number(e.target.value))}
            className="rounded-xl border border-input bg-background px-3 py-2 text-sm"
          >
            <option value={1}>Último dia</option>
            <option value={2}>Últimos 2 dias</option>
            <option value={3}>Últimos 3 dias</option>
          </select>
          <select
            value={dimensao}
            onChange={(e) => setDimensao(e.target.value)}
            className="rounded-xl border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="">Sem separação</option>
            <option value="OS">Por sistema</option>
            <option value="Browser">Por navegador</option>
            <option value="Device">Por dispositivo</option>
            <option value="Country">Por país</option>
            <option value="Source">Por origem</option>
          </select>
          <button
            onClick={() => void buscar()}
            disabled={carregando}
            className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          >
            {carregando ? "Carregando…" : "Atualizar"}
          </button>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          O Clarity libera no máximo os últimos 3 dias e 10 consultas por dia. Gravações de tela e
          mapas de calor continuam em clarity.microsoft.com.
        </p>

        {erro ? (
          <p className="mt-4 rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {erro}
          </p>
        ) : null}

        {trafego || engajamento ? (
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {trafego?.["totalSessionCount"] ? (
              <Cartao titulo="Sessões" valor={trafego["totalSessionCount"]} />
            ) : null}
            {trafego?.["distinctUserCount"] ? (
              <Cartao titulo="Visitantes únicos" valor={trafego["distinctUserCount"]} />
            ) : null}
            {trafego?.["pagesPerSessionPercentage"] ? (
              <Cartao titulo="Páginas por sessão" valor={trafego["pagesPerSessionPercentage"]} />
            ) : null}
            {engajamento?.["activeTime"] ? (
              <Cartao
                titulo="Tempo ativo"
                valor={`${engajamento["activeTime"]}s`}
                nota="Somatório do tempo com interação"
              />
            ) : null}
          </div>
        ) : null}
      </div>

      {fricoes.length ? (
        <div className="rounded-2xl bg-background p-5 shadow-sm">
          <h3 className="text-base font-bold">O que melhorar</h3>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {fricoes.map((m) => {
              const info = m.information?.[0] ?? {};
              const valor =
                info["sessionsWithMetricPercentage"] ??
                info["subTotal"] ??
                info["sessionsCount"] ??
                "0";
              return (
                <div key={m.metricName} className="rounded-2xl border border-border/60 p-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="font-semibold">{ROTULOS[m.metricName] ?? m.metricName}</p>
                    <p className="text-xl font-bold text-primary">{valor}</p>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{DICAS[m.metricName]}</p>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {demais.map((m) =>
        m.information?.length ? (
          <div key={m.metricName} className="rounded-2xl bg-background p-5 shadow-sm">
            <h3 className="mb-3 text-base font-bold">{ROTULOS[m.metricName] ?? m.metricName}</h3>
            <Tabela linhas={m.information} />
          </div>
        ) : null,
      )}

      {!carregando && !erro && !metricas.length ? (
        <p className="rounded-2xl bg-background p-5 text-sm text-muted-foreground shadow-sm">
          Ainda não há dados no período. O Clarity precisa de visitas recentes para gerar métricas.
        </p>
      ) : null}
    </div>
  );
}
