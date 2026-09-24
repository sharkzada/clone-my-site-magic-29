import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { minhaConta, type MinhaConta } from "@/lib/clientes.functions";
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

function Conta() {
  const navigate = useNavigate();
  const [conta, setConta] = useState<MinhaConta | null | undefined>(undefined);
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    void prepararContaCliente().then(() => minhaConta()).then(setConta).catch(() => setConta(null));
  }, []);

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
            Você ganha {brl(conta.valorIndicacao)} de crédito a cada atestado pago por quem se cadastrar pelo seu link.
            Use o saldo como desconto a partir de {brl(conta.minimo)}.
          </p>
          <div className="mt-4 flex gap-2">
            <input readOnly value={link} className="flex-1 rounded-xl border border-border bg-surface px-3 py-2 text-sm" />
            <button
              onClick={() => { void navigator.clipboard.writeText(link); setCopiado(true); setTimeout(() => setCopiado(false), 2000); }}
              className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
            >{copiado ? "Copiado!" : "Copiar"}</button>
          </div>
          <div className="mt-5 grid grid-cols-3 gap-3 text-center">
            <div className="rounded-2xl bg-surface p-4"><p className="text-xs text-muted-foreground">Saldo</p><p className="text-xl font-extrabold text-primary">{brl(conta.saldo)}</p></div>
            <div className="rounded-2xl bg-surface p-4"><p className="text-xs text-muted-foreground">Indicados</p><p className="text-xl font-extrabold">{conta.indicados}</p></div>
            <div className="rounded-2xl bg-surface p-4"><p className="text-xs text-muted-foreground">Total ganho</p><p className="text-xl font-extrabold">{brl(conta.ganhos.reduce((a, g) => a + g.valor, 0))}</p></div>
          </div>
        </section>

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
