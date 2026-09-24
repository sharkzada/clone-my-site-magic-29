import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { minhaConta, solicitarSaque, type MinhaConta, type Saque } from "@/lib/clientes.functions";
import { linkIndicacao, prepararContaCliente } from "@/lib/conta-cliente";

export const Route = createFileRoute("/_authenticated/minha-conta")({
  head: () => ({
    meta: [
      { title: "Minha conta — ValidDoc" },
      { name: "description", content: "Histórico de atestados, saldo e link de indicação." },
      { property: "og:title", content: "Minha conta — ValidDoc" },
      { property: "og:description", content: "Histórico de atestados, saldo e link de indicação." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Conta,
});

const brl = (v: number) => `R$ ${v.toFixed(2).replace(".", ",")}`;
const MIN_SAQUE = 15;

const TIPOS_CHAVE = ["CPF", "CNPJ", "E-mail", "Telefone", "Chave aleatória"];

const STATUS_SAQUE: Record<string, string> = {
  pendente: "Em processamento",
  pago: "Pago",
  recusado: "Recusado (valor estornado)",
};

function Conta() {
  const navigate = useNavigate();
  const [conta, setConta] = useState<MinhaConta | null | undefined>(undefined);
  const [copiado, setCopiado] = useState(false);

  function carregar() {
    void prepararContaCliente().then(() => minhaConta()).then(setConta).catch(() => setConta(null));
  }

  useEffect(carregar, []);

  async function sair() {
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  if (conta === undefined) return <p className="p-10 text-center">Carregando…</p>;
  if (conta === null)
    return <p className="p-10 text-center">Esta conta não é de paciente. <button onClick={() => void sair()} className="underline">Sair</button></p>;

  const link = linkIndicacao(conta.codigo);
  return (
    <main className="min-h-screen bg-surface px-4 py-10">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex flex-wrap items-center gap-3">
          <Link to="/" className="text-sm text-primary underline">← Início</Link>
          <h1 className="mr-auto text-2xl font-extrabold">Olá{conta.nome ? `, ${conta.nome}` : ""}</h1>
          <Link to="/solicitar-atestado" className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Novo atestado</Link>
          <button onClick={() => void sair()} className="rounded-xl border border-border px-4 py-2 text-sm">Sair</button>
        </div>

        <section className="rounded-3xl bg-background p-6 shadow-sm">
          <h2 className="text-lg font-bold">Indique e ganhe</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Você ganha {brl(conta.valorIndicacao)} a cada atestado pago por quem se cadastrar pelo seu link.
            Use o saldo como desconto a partir de {brl(conta.minimo)} ou saque via Pix a partir de {brl(MIN_SAQUE)}.
          </p>
          <div className="mt-4 flex gap-2">
            <input readOnly value={link} className="flex-1 rounded-xl border border-border bg-surface px-3 py-2 text-sm" />
            <button
              onClick={() => { void navigator.clipboard.writeText(link); setCopiado(true); setTimeout(() => setCopiado(false), 2000); }}
              className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
            >{copiado ? "Copiado!" : "Copiar"}</button>
          </div>
          <div className="mt-5 grid grid-cols-3 gap-3 text-center">
            <div className="rounded-2xl bg-surface p-4"><p className="text-xs text-muted-foreground">Saldo disponível</p><p className="text-xl font-extrabold text-primary">{brl(conta.saldo)}</p></div>
            <div className="rounded-2xl bg-surface p-4"><p className="text-xs text-muted-foreground">Indicados</p><p className="text-xl font-extrabold">{conta.indicados}</p></div>
            <div className="rounded-2xl bg-surface p-4"><p className="text-xs text-muted-foreground">Total ganho</p><p className="text-xl font-extrabold">{brl(conta.ganhos.reduce((a, g) => a + g.valor, 0))}</p></div>
          </div>
        </section>

        <SaqueSecao conta={conta} onAtualizado={carregar} />

        <section className="rounded-3xl bg-background p-6 shadow-sm">
          <h2 className="text-lg font-bold">Meus atestados</h2>
          {conta.atestados.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">Nenhum atestado ainda.</p>
          ) : (
            <ul className="mt-3 divide-y divide-border">
              {conta.atestados.map((a) => (
                <li key={a.codigo} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                  <span className="font-mono font-bold">{a.codigo}</span>
                  <span className="text-muted-foreground">{new Date(a.created_at).toLocaleDateString("pt-BR")}</span>
                  <span>{a.dias} dia(s)</span>
                  <span className="mr-auto">{brl(a.valor)}</span>
                  <span className="rounded-full bg-surface px-2 py-0.5 text-xs font-semibold">
                    {a.pagamento_status === "pago" ? "Pago" : "Aguardando pagamento"} · {a.status}
                  </span>
                  <Link to="/consultar/$codigo" params={{ codigo: a.codigo }} className="text-primary underline">Ver</Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}

function SaqueSecao({ conta, onAtualizado }: { conta: MinhaConta; onAtualizado: () => void }) {
  const [valor, setValor] = useState("");
  const [chaveTipo, setChaveTipo] = useState("CPF");
  const [chavePix, setChavePix] = useState("");
  const [documento, setDocumento] = useState("");
  const [msg, setMsg] = useState("");
  const [enviando, setEnviando] = useState(false);

  const valorNum = Number(valor.replace(/\./g, "").replace(",", ".")) || 0;
  const podeSacar = conta.saldo >= MIN_SAQUE && valorNum >= MIN_SAQUE && valorNum <= conta.saldo && !enviando;

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setEnviando(true);
    try {
      await solicitarSaque({ data: { valor: valorNum, chaveTipo, chavePix, documento } });
      setValor("");
      setChavePix("");
      setDocumento("");
      setMsg("Saque solicitado! O valor será enviado para a sua chave Pix.");
      onAtualizado();
    } catch (err) {
      setMsg((err as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section className="grid gap-6 md:grid-cols-2">
      <form onSubmit={enviar} className="rounded-3xl bg-background p-6 shadow-sm">
        <h2 className="text-lg font-bold">Sacar saldo</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Sem taxa. Mínimo {brl(MIN_SAQUE)} · máximo {brl(Math.min(conta.saldo, 5000))}
        </p>
        <label className="mt-4 block text-sm font-semibold">Valor</label>
        <input
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          inputMode="decimal"
          placeholder="0,00"
          className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary"
        />
        <label className="mt-3 block text-sm font-semibold">Tipo de chave</label>
        <select
          value={chaveTipo}
          onChange={(e) => setChaveTipo(e.target.value)}
          className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary"
        >
          {TIPOS_CHAVE.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <label className="mt-3 block text-sm font-semibold">Chave Pix</label>
        <input
          value={chavePix}
          onChange={(e) => setChavePix(e.target.value)}
          placeholder="Sua chave Pix"
          className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary"
        />
        <div className="mt-3 rounded-xl border border-gold/40 bg-gold/10 p-3 text-xs leading-relaxed">
          <p className="font-bold">Documento do titular da chave Pix</p>
          <p className="mt-1 text-muted-foreground">
            O CPF ou CNPJ abaixo precisa ser de quem é dono da chave Pix informada. Se não bater com o
            titular, o banco recusa o saque.
          </p>
        </div>
        <label className="mt-3 block text-sm font-semibold">Documento do titular (CPF ou CNPJ)</label>
        <input
          value={documento}
          onChange={(e) => setDocumento(e.target.value)}
          inputMode="numeric"
          placeholder="Somente números"
          className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary"
        />
        <button
          disabled={!podeSacar}
          className="mt-4 w-full rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-40"
        >
          {enviando ? "Enviando…" : "Solicitar saque"}
        </button>
        {conta.saldo < MIN_SAQUE && (
          <p className="mt-2 text-xs text-muted-foreground">
            Saldo insuficiente — o mínimo para saque é {brl(MIN_SAQUE)}.
          </p>
        )}
        {msg && <p className="mt-2 text-xs font-semibold text-primary">{msg}</p>}
      </form>

      <div className="rounded-3xl bg-background p-6 shadow-sm">
        <h2 className="text-lg font-bold">Histórico de saques</h2>
        {conta.saques.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">Nenhum saque ainda.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {conta.saques.map((s: Saque) => (
              <li key={s.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                <span className="font-bold">{brl(s.valor)}</span>
                <span className="text-muted-foreground">
                  {s.chave_tipo}: {s.chave_pix}
                </span>
                <span className="mr-auto text-muted-foreground">
                  {new Date(s.created_at).toLocaleDateString("pt-BR")}
                </span>
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                  s.status === "pago"
                    ? "bg-primary/15 text-primary"
                    : s.status === "recusado"
                      ? "bg-destructive/15 text-destructive"
                      : "bg-gold/20 text-gold-foreground"
                }`}>
                  {STATUS_SAQUE[s.status] ?? s.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
