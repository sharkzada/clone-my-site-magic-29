import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { type PrecoDia } from "@/lib/site-config";

type Linha = PrecoDia & { novo?: boolean };

const moeda = (v: number) => `R$ ${v.toFixed(2).replace(".", ",")}`;

export default function InformacoesPainel({ ehAdmin }: { ehAdmin: boolean }) {
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [msg, setMsg] = useState("");

  const carregar = useCallback(async () => {
    setCarregando(true);
    const { data } = await supabase
      .from("precos_dias")
      .select("*")
      .order("ordem", { ascending: true });
    setLinhas(
      ((data ?? []) as unknown as PrecoDia[]).map((p) => ({
        ...p,
        preco: Number(p.preco),
        dias: Number(p.dias),
      })),
    );
    setCarregando(false);
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const alterar = (id: string, patch: Partial<Linha>) =>
    setLinhas((l) => l.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  const adicionar = () =>
    setLinhas((l) => [
      ...l,
      {
        id: `novo-${Date.now()}`,
        dias: 0,
        preco: 0,
        rotulo: "",
        destaque: false,
        ordem: l.length + 1,
        visivel: true,
        novo: true,
      },
    ]);

  const remover = async (linha: Linha) => {
    if (!linha.novo) {
      const { error } = await supabase.from("precos_dias").delete().eq("id", linha.id);
      if (error) {
        setMsg(error.message);
        return;
      }
    }
    setLinhas((l) => l.filter((x) => x.id !== linha.id));
    setMsg("Faixa removida.");
  };

  const salvar = async () => {
    setMsg("");
    for (const l of linhas) {
      const payload = {
        dias: Math.max(1, Math.round(Number(l.dias) || 1)),
        preco: Math.max(0, Number(l.preco) || 0),
        rotulo: (l.rotulo ?? "").slice(0, 60),
        destaque: !!l.destaque,
        ordem: Math.round(Number(l.ordem) || 0),
        visivel: !!l.visivel,
      };
      const { error } = l.novo
        ? await supabase.from("precos_dias").insert(payload)
        : await supabase.from("precos_dias").update(payload).eq("id", l.id);
      if (error) {
        setMsg(error.message);
        return;
      }
    }
    setMsg("Tabela de preços salva com sucesso.");
    void carregar();
  };

  const menor = linhas.length ? Math.min(...linhas.map((l) => l.preco)) : 0;
  const maior = linhas.length ? Math.max(...linhas.map((l) => l.preco)) : 0;

  const previa = (
    <div className="rounded-2xl bg-background p-5 shadow-sm">
      <h3 className="text-base font-semibold text-foreground">Prévia para o cliente</h3>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {linhas
          .filter((l) => l.visivel)
          .sort((a, b) => a.ordem - b.ordem)
          .map((l) => (
            <div
              key={l.id}
              className={`rounded-xl border p-3 text-center ${
                l.destaque ? "border-primary bg-primary/5" : "border-border"
              }`}
            >
              <p className="text-lg font-semibold text-foreground">{l.dias} dia(s)</p>
              <p className="text-sm text-primary">{moeda(l.preco)}</p>
              {l.rotulo && <p className="text-xs text-muted-foreground">{l.rotulo}</p>}
            </div>
          ))}
      </div>
    </div>
  );

  if (!ehAdmin) return <div className="space-y-6">{previa}</div>;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { t: "Faixas cadastradas", v: String(linhas.length) },
          { t: "Menor preço", v: moeda(menor) },
          { t: "Maior preço", v: moeda(maior) },
        ].map((c) => (
          <div key={c.t} className="rounded-2xl bg-background p-5 shadow-sm">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">{c.t}</p>
            <p className="mt-1 text-2xl font-semibold text-foreground">{c.v}</p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl bg-background p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-foreground">
              Preço por dias de afastamento
            </h2>
            <p className="text-sm text-muted-foreground">
              Estes valores aparecem na etapa "Dias de afastamento" do formulário do cliente.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={adicionar}
              className="rounded-full border border-border px-4 py-2 text-sm font-medium text-foreground"
            >
              Adicionar faixa
            </button>
            <button
              type="button"
              onClick={() => void salvar()}
              className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground"
            >
              Salvar
            </button>
          </div>
        </div>

        {msg && <p className="mt-3 text-sm text-primary">{msg}</p>}

        {carregando ? (
          <p className="mt-4 text-sm text-muted-foreground">Carregando…</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="py-2">Dias</th>
                  <th className="py-2">Preço (R$)</th>
                  <th className="py-2">Etiqueta</th>
                  <th className="py-2">Ordem</th>
                  <th className="py-2">Destaque</th>
                  <th className="py-2">Visível</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody>
                {linhas.map((l) => (
                  <tr key={l.id} className="border-t border-border">
                    <td className="py-2 pr-3">
                      <input
                        type="number"
                        min={1}
                        value={l.dias}
                        onChange={(e) => alterar(l.id, { dias: Number(e.target.value) })}
                        className="w-20 rounded-lg border border-border bg-background px-2 py-1"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        type="number"
                        step="0.01"
                        min={0}
                        value={l.preco}
                        onChange={(e) => alterar(l.id, { preco: Number(e.target.value) })}
                        className="w-28 rounded-lg border border-border bg-background px-2 py-1"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        value={l.rotulo ?? ""}
                        placeholder="Ex.: Mais vendido"
                        onChange={(e) => alterar(l.id, { rotulo: e.target.value })}
                        className="w-40 rounded-lg border border-border bg-background px-2 py-1"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        type="number"
                        value={l.ordem}
                        onChange={(e) => alterar(l.id, { ordem: Number(e.target.value) })}
                        className="w-20 rounded-lg border border-border bg-background px-2 py-1"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        type="checkbox"
                        checked={l.destaque}
                        onChange={(e) => alterar(l.id, { destaque: e.target.checked })}
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        type="checkbox"
                        checked={l.visivel}
                        onChange={(e) => alterar(l.id, { visivel: e.target.checked })}
                      />
                    </td>
                    <td className="py-2 text-right">
                      {(ehAdmin || l.novo) && (
                        <button
                          type="button"
                          onClick={() => void remover(l)}
                          className="text-xs font-medium text-destructive"
                        >
                          Remover
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {previa}
    </div>
  );
}
