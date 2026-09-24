import { useEffect, useState } from "react";
import { Copy, Plus, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  excluirOperador,
  listarOperadores,
  meuOperador,
  salvarOperador,
  type Operador,
} from "@/lib/operadores.functions";

const REGIOES = [
  { valor: "RJ", rotulo: "RJ — Dra. Karine Mendes" },
  { valor: "SP", rotulo: "SP — Dra. Helena (padrão do site)" },
];





export function OperadoresPainel({ restrito = false }: { restrito?: boolean }) {
  const [lista, setLista] = useState<Operador[]>([]);
  const [meuOp, setMeuOp] = useState<Operador | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [nome, setNome] = useState("");
  const [regiao, setRegiao] = useState("RJ");
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");

  async function carregar() {
    setCarregando(true);
    try {
      if (restrito) {
        setMeuOp(await meuOperador());
      } else {
        setLista(await listarOperadores());
      }
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    void carregar();
  }, []);

  function linkDe(op: Operador) {
    const base = typeof window === "undefined" ? "" : window.location.origin;
    return `${base}/consultar/${op.codigo}`;
  }

  // Visão do operador: apenas o próprio nome e o link dele, sem funções administrativas.
  if (restrito) {
    return (
      <div className="rounded-2xl bg-background p-6 shadow-sm">
        <h2 className="text-lg font-bold">Meu link de atendimento</h2>
        {carregando ? (
          <p className="mt-2 text-sm text-muted-foreground">Carregando…</p>
        ) : !meuOp ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Seu e-mail ainda não está vinculado a um operador. Peça ao administrador para
            cadastrar seu e-mail nesta aba.
          </p>
        ) : (
          <div className="mt-4 max-w-lg rounded-xl border border-border bg-surface p-5">
            <p className="text-base font-bold">{meuOp.nome}</p>
            <p className="text-sm text-muted-foreground">Região: {meuOp.regiao}</p>
            <p className="mt-3 break-all text-sm text-muted-foreground">{linkDe(meuOp)}</p>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(linkDe(meuOp));
                toast.success("Link copiado.");
              }}
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
            >
              <Copy className="size-4" /> Copiar meu link
            </button>
          </div>
        )}
      </div>
    );
  }

  async function criar() {
    if (!nome.trim()) {
      toast.error("Informe o nome do operador.");
      return;
    }
    try {
      await salvarOperador({ data: { nome, regiao, whatsapp, email } });
      setNome("");
      setWhatsapp("");
      setEmail("");
      toast.success("Operador criado com link próprio.");
      await carregar();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  async function remover(op: Operador) {
    if (!confirm(`Excluir o operador ${op.nome}?`)) return;
    try {
      await excluirOperador({ data: { id: op.id } });
      toast.success("Operador excluído.");
      await carregar();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-background p-6 shadow-sm">
        <h2 className="text-lg font-bold">Novo operador</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Cada operador recebe um link próprio. Os pedidos que chegam por esse link já ficam
          marcados com o nome do operador e com a região da médica responsável.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-5">
          <input
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Nome do operador"
            className="rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary"
          />
          <select
            value={regiao}
            onChange={(e) => setRegiao(e.target.value)}
            className="rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary"
          >
            {REGIOES.map((r) => (
              <option key={r.valor} value={r.valor}>
                {r.rotulo}
              </option>
            ))}
          </select>
          <input
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
            placeholder="WhatsApp (opcional) 5521999999999"
            className="rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary"
          />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="E-mail do operador (conta Google)"
            className="rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary"
          />
          <button
            type="button"
            onClick={() => void criar()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground"
          >
            <Plus className="size-4" /> Criar link
          </button>
        </div>
      </div>

      <div className="rounded-2xl bg-background p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Operadores</h2>
          <button
            type="button"
            onClick={() => void carregar()}
            className="inline-flex items-center gap-2 text-sm text-muted-foreground"
          >
            <RefreshCw className="size-4" /> Atualizar
          </button>
        </div>

        {carregando ? (
          <p className="mt-4 text-sm text-muted-foreground">Carregando…</p>
        ) : lista.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">Nenhum operador cadastrado.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {lista.map((op) => (
              <div key={op.id} className="rounded-2xl border border-border p-4">
                <div className="sm:flex sm:items-center sm:gap-4">
                  <div className="flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-base font-semibold">
                      {op.nome}
                      <span className="rounded bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">
                        {op.regiao}
                      </span>
                    </p>
                    <p className="mt-1 break-all text-sm text-muted-foreground">{linkDe(op)}</p>
                    <EmailOperador op={op} onSalvo={carregar} />
                    <GatewayOperador op={op} onSalvo={carregar} />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2 sm:mt-0">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(linkDe(op));
                        toast.success("Link copiado.");
                      }}
                      className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
                    >
                      <Copy className="size-4" /> Copiar link
                    </button>
                    <button
                      type="button"
                      onClick={() => void remover(op)}
                      className="inline-flex items-center gap-2 rounded-full border border-destructive/40 px-4 py-2 text-sm font-semibold text-destructive"
                    >
                      <Trash2 className="size-4" /> Excluir
                    </button>
                  </div>
                </div>
              </div>
            ))}

          </div>
        )}
      </div>
    </div>
  );
}

function EmailOperador({ op, onSalvo }: { op: Operador; onSalvo: () => void }) {
  const [editando, setEditando] = useState(false);
  const [valor, setValor] = useState(op.email ?? "");

  async function salvar() {
    try {
      await salvarOperador({
        data: {
          id: op.id,
          nome: op.nome,
          regiao: op.regiao,
          whatsapp: op.whatsapp,
          email: valor.trim(),
          ativo: op.ativo,
          gateway_api_key: op.gateway_api_key ?? "",
          gateway_webhook_secret: op.gateway_webhook_secret ?? "",
        },
      });
      toast.success("E-mail do operador salvo.");
      setEditando(false);
      onSalvo();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  if (!editando) {
    return (
      <button
        type="button"
        onClick={() => setEditando(true)}
        className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
      >
        {op.email ? op.email : "Adicionar e-mail do operador"}
      </button>
    );
  }

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <input
        type="email"
        value={valor}
        onChange={(e) => setValor(e.target.value)}
        placeholder="e-mail@exemplo.com"
        className="max-w-xs rounded-lg border border-border bg-background px-3 py-1.5 text-xs outline-none focus:border-primary"
      />
      <button
        type="button"
        onClick={() => void salvar()}
        className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
      >
        Salvar
      </button>
      <button
        type="button"
        onClick={() => {
          setEditando(false);
          setValor(op.email ?? "");
        }}
        className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold"
      >
        Cancelar
      </button>
    </div>
  );
}

function GatewayOperador({ op, onSalvo }: { op: Operador; onSalvo: () => void }) {
  const [aberto, setAberto] = useState(false);
  const [whats, setWhats] = useState(op.whatsapp ?? "");
  const [apiKey, setApiKey] = useState(op.gateway_api_key ?? "");
  const [segredo, setSegredo] = useState(op.gateway_webhook_secret ?? "");
  const [salvando, setSalvando] = useState(false);

  async function salvar() {
    setSalvando(true);
    try {
      await salvarOperador({
        data: {
          id: op.id,
          nome: op.nome,
          regiao: op.regiao,
          whatsapp: whats.trim(),
          email: op.email ?? "",
          ativo: op.ativo,
          gateway_api_key: apiKey.trim(),
          gateway_webhook_secret: segredo.trim(),
        },
      });
      toast.success("Configurações salvas.");
      setAberto(false);
      onSalvo();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  if (!aberto) {
    return (
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="mt-2 block text-xs font-semibold text-primary underline"
      >
        Configurações (WhatsApp e conta OnePay)
      </button>
    );
  }

  return (
    <div className="mt-3 space-y-2 rounded-xl border border-border bg-surface p-3">
      <p className="text-xs text-muted-foreground">
        Se preencher a conta OnePay, os Pix desse link caem na conta do operador. Em branco, usa a
        conta padrão do site.
      </p>
      <input
        value={whats}
        onChange={(e) => setWhats(e.target.value)}
        placeholder="WhatsApp de atendimento (Dra. Karine) 5521999999999"
        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
      />
      <input
        value={apiKey}
        onChange={(e) => setApiKey(e.target.value)}
        placeholder="Chave de API OnePay (hp_live_...)"
        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
      />
      <input
        value={segredo}
        onChange={(e) => setSegredo(e.target.value)}
        placeholder="Segredo do webhook OnePay"
        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs outline-none focus:border-primary"
      />
      <div className="flex gap-2">
        <button
          type="button"
          disabled={salvando}
          onClick={() => void salvar()}
          className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-60"
        >
          {salvando ? "Salvando…" : "Salvar"}
        </button>
        <button
          type="button"
          onClick={() => setAberto(false)}
          className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold"
        >
          Cancelar
        </button>
      </div>
    </div>
  );
}
