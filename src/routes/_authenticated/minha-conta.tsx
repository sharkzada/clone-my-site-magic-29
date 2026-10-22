import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { notificar } from "@/lib/notificar";
import { toast } from "sonner";
import { AvisoNotificacoes } from "@/components/site/AvisoNotificacoes";
import { formatarCpf } from "@/lib/formato";
import { supabase } from "@/integrations/supabase/client";
import { minhaConta, solicitarSaque, type MinhaConta, type Saque } from "@/lib/clientes.functions";
import { AtestadoAcoes } from "@/components/site/AtestadoContaItem";
import { ChatAtendimento } from "@/components/site/ChatAtendimento";
import { linkIndicacao, prepararContaCliente } from "@/lib/conta-cliente";
import { MIN_DEBITO_SAQUE, MIN_SAQUE_PIX, TAXA_SAQUE_PIX, valorLiquidoSaque } from "@/lib/saque";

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
const MIN_SAQUE = MIN_SAQUE_PIX;
const TAXA_SAQUE = TAXA_SAQUE_PIX;

/** Botão que abre o chat e o robô já inicia as perguntas do novo atestado. */
function BotaoNovoAtestado({
  className,
  children,
  onIniciar,
}: {
  className: string;
  children: React.ReactNode;
  onIniciar: () => void;
}) {
  return (
    <button onClick={onIniciar} className={className}>
      {children}
    </button>
  );
}

const TIPOS_CHAVE = ["CPF", "CNPJ", "E-mail", "Telefone", "Chave aleatória"];

const STATUS_SAQUE: Record<string, string> = {
  pendente: "Aguardando aprovação (até ~5 min)",
  processando: "Enviando Pix",
  pago: "Pago",
  recusado: "Recusado (valor estornado)",
};

type Aba = "atestados" | "documentos" | "solicitar" | "chat" | "saques" | "afiliado";

const ABAS: { id: Aba; rotulo: string }[] = [
  { id: "atestados", rotulo: "Histórico de atestados" },
  { id: "documentos", rotulo: "Histórico de documentos" },
  { id: "solicitar", rotulo: "Solicitar atestado" },
  { id: "chat", rotulo: "Chat" },
  { id: "saques", rotulo: "Saques" },
  { id: "afiliado", rotulo: "Área do afiliado" },
];

function rotuloCanalDoc(c: string) {
  if (c === "encaminhamento") return "Encaminhamento";
  if (c === "suporte") return "Suporte médico";
  return "Atestado / documento";
}

function Conta() {
  const navigate = useNavigate();
  const [conta, setConta] = useState<MinhaConta | null | undefined>(undefined);
  const [copiado, setCopiado] = useState(false);
  const [aba, setAba] = useState<Aba>("atestados");
  // Cada clique abre o chat e o robô já começa as perguntas.
  const [iniciarChatTick, setIniciarChatTick] = useState(0);
  const [iniciarChatTipo, setIniciarChatTipo] = useState<"padrao" | "encaminhamento" | "suporte_medico">("padrao");

  function novoAtestado() {
    setIniciarChatTipo("padrao");
    setAba("chat");
    setIniciarChatTick((t) => t + 1);
  }

  function novoEncaminhamento() {
    setIniciarChatTipo("encaminhamento");
    setAba("chat");
    setIniciarChatTick((t) => t + 1);
  }

  function abrirSuporteMedico() {
    setIniciarChatTipo("suporte_medico");
    setAba("chat");
    setIniciarChatTick((t) => t + 1);
  }

  function carregar() {
    void prepararContaCliente()
      .then(() => minhaConta())
      .then(setConta)
      .catch(() => setConta(null));
  }

  useEffect(carregar, []);

  // Vindo de "Solicitar atestado": abre o chat e o robô já começa.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("novo") === "1") {
      novoAtestado();
      window.history.replaceState(null, "", "/minha-conta");
    }
  }, []);

  // Avisa (som + notificação) quando chega atestado novo ou é liberado.
  const assinatura = useRef<string | null>(null);
  useEffect(() => {
    if (!conta) return;
    const chave = (c: MinhaConta) => c.atestados.map((a) => `${a.codigo}:${a.pagamento_status}`).join("|");
    if (assinatura.current === null) assinatura.current = chave(conta);
    const id = setInterval(() => {
      void minhaConta()
        .then((nova) => {
          if (!nova) return;
          const k = chave(nova);
          if (assinatura.current !== null && k !== assinatura.current) {
            notificar("Seu atestado está disponível", 'Abra a aba "Histórico de atestados" para ver.');
            setConta(nova);
          }
          assinatura.current = k;
        })
        .catch(() => {});
    }, 20000);
    return () => clearInterval(id);
  }, [conta]);

  async function sair() {
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  if (conta === undefined) return <p className="p-10 text-center">Carregando…</p>;
  if (conta === null)
    return (
      <p className="p-10 text-center">
        Esta conta não é de paciente.{" "}
        <button onClick={() => void sair()} className="underline">
          Sair
        </button>
      </p>
    );

  const link = linkIndicacao(conta.codigo);
  return (
    <main className="min-h-screen bg-surface px-4 py-8">
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <Link to="/" className="text-sm text-primary underline">
            ← Início
          </Link>
          <h1 className="mr-auto text-2xl font-extrabold">Olá{conta.nome ? `, ${conta.nome}` : ""}</h1>
          <button onClick={() => void sair()} className="rounded-xl border border-border px-4 py-2 text-sm">
            Sair
          </button>
        </div>

        <div className="flex items-center justify-between rounded-3xl bg-background p-5 shadow-sm">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Saldo disponível</p>
            <p className="text-2xl font-extrabold text-primary">{brl(conta.saldo)}</p>
          </div>
          <div className="text-right text-xs text-muted-foreground">
            <p>Total ganho</p>
            <p className="text-base font-bold text-foreground">{brl(conta.ganhos.reduce((a, g) => a + g.valor, 0))}</p>
          </div>
        </div>

        <AvisoNotificacoes />

        <nav aria-label="Seções da conta" className="flex gap-2 overflow-x-auto pb-1">
          {ABAS.map((t) => (
            <button
              key={t.id}
              onClick={() => setAba(t.id)}
              aria-current={aba === t.id ? "page" : undefined}
              className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                aba === t.id
                  ? "bg-primary text-primary-foreground"
                  : "border border-border bg-background text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.rotulo}
            </button>
          ))}
        </nav>

        {aba === "atestados" && (
          <section className="rounded-3xl bg-background p-6 shadow-sm">
            <h2 className="text-lg font-bold">Meus atestados</h2>
            {conta.atestados.length === 0 ? (
              <div className="mt-4 rounded-2xl bg-surface p-5 text-center">
                <p className="text-sm text-muted-foreground">Nenhum atestado ainda.</p>
                <BotaoNovoAtestado
                  onIniciar={novoAtestado}
                  className="mt-3 inline-block rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
                >
                  Solicitar o primeiro
                </BotaoNovoAtestado>
              </div>
            ) : (
              <ul className="mt-3 divide-y divide-border">
                {conta.atestados.map((a) => (
                  <li key={a.codigo} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                    <span className="font-mono font-bold">{a.codigo}</span>
                    <span className="text-muted-foreground">{new Date(a.created_at).toLocaleDateString("pt-BR")}</span>
                    <span>{a.dias} dia(s)</span>
                    <span className="mr-auto">{brl(a.valor)}</span>
                    {a.pagamento_status === "pago" ? (
                      <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
                        Pago
                      </span>
                    ) : (
                      <span className="rounded-full bg-gold px-2 py-0.5 text-xs font-semibold text-gold-foreground">
                        Aguardando pagamento
                      </span>
                    )}
                    <AtestadoAcoes codigo={a.codigo} pago={a.pagamento_status === "pago"} onPago={carregar} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {aba === "documentos" && (
          <section className="rounded-3xl bg-background p-6 shadow-sm">
            <h2 className="text-lg font-bold">Histórico de solicitações de documentos</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Aparece aqui quando o médico finaliza o atendimento (receita, encaminhamento, laudo, PDF…).
            </p>
            {(conta.documentos ?? []).length === 0 ? (
              <p className="mt-6 text-sm text-muted-foreground">
                Nenhuma solicitação finalizada ainda. Quando o atendimento for concluído, o registro fica salvo nesta
                aba.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-border">
                {(conta.documentos ?? []).map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                    <div className="mr-auto min-w-0">
                      <p className="font-semibold">{d.titulo}</p>
                      <p className="text-xs text-muted-foreground">
                        {rotuloCanalDoc(d.canal)}
                        {d.codigo_ref ? ` · ${d.codigo_ref}` : ""}
                        {" · "}
                        {new Date(d.finalizada_em).toLocaleString("pt-BR")}
                      </p>
                    </div>
                    <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                      Finalizado
                    </span>
                    {d.tem_pdf && d.pdf_anexo && (
                      <a
                        href={d.pdf_anexo}
                        download="documento.pdf"
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold"
                      >
                        Baixar PDF
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {aba === "solicitar" && (
          <section className="rounded-3xl bg-background p-6 shadow-sm">
            <h2 className="text-lg font-bold">O que você precisa?</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Tudo acontece pelo chat. Escolha uma opção — o suporte médico atende e, se for o caso, encaminha para o
              médico.
            </p>
            <div className="mt-5 space-y-3">
              <button
                type="button"
                onClick={novoAtestado}
                className="block w-full rounded-2xl bg-primary px-4 py-4 text-left shadow-sm"
              >
                <p className="text-sm font-bold text-primary-foreground">Solicitar atestado</p>
                <p className="mt-0.5 text-xs text-primary-foreground/80">
                  Robô faz as perguntas, gera Pix e libera o atestado com QR Code.
                </p>
              </button>
              <button
                type="button"
                onClick={novoEncaminhamento}
                className="block w-full rounded-2xl border-2 border-primary bg-primary/5 px-4 py-4 text-left"
              >
                <p className="text-sm font-bold text-primary">Solicitar encaminhamento</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Relatório médico (CFMP). Você informa nome, sexo e CPF; o suporte edita e o médico emite.
                </p>
              </button>
              <button
                type="button"
                onClick={abrirSuporteMedico}
                className="block w-full rounded-2xl border border-border bg-surface px-4 py-4 text-left"
              >
                <p className="text-sm font-bold text-foreground">Falar com suporte médico</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Conversa com o atendente. Depois do atendimento, ele pode encaminhar você para o médico.
                </p>
              </button>
            </div>
          </section>
        )}

        {aba === "chat" && (
          <ChatAtendimento
            embutido
            iniciarTick={iniciarChatTick}
            iniciarTipo={iniciarChatTipo}
            onSair={() => {
              setAba("atestados");
              carregar();
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        )}

        {aba === "saques" && <SaqueSecao conta={conta} onAtualizado={carregar} />}

        {aba === "afiliado" && (
          <section className="rounded-3xl bg-background p-6 shadow-sm">
            <h2 className="text-lg font-bold">Indique e ganhe</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Você ganha {brl(conta.valorIndicacao)} a cada atestado pago por quem se cadastrar pelo seu link. Use o
              saldo como desconto a partir de {brl(conta.minimo)} ou saque via Pix a partir de {brl(MIN_SAQUE)}. A cada{" "}
              {brl(MIN_SAQUE)} acumulados, você recebe mais {brl(TAXA_SAQUE)} para cobrir a taxa do saque.
            </p>
            <div className="mt-4 flex gap-2">
              <input
                readOnly
                value={link}
                className="flex-1 rounded-xl border border-border bg-surface px-3 py-2 text-sm"
              />
              <button
                onClick={() => {
                  void navigator.clipboard.writeText(link);
                  setCopiado(true);
                  setTimeout(() => setCopiado(false), 2000);
                }}
                className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
              >
                {copiado ? "Copiado!" : "Copiar"}
              </button>
            </div>
            <div className="mt-5 grid grid-cols-3 gap-3 text-center">
              <div className="rounded-2xl bg-surface p-4">
                <p className="text-xs text-muted-foreground">Saldo disponível</p>
                <p className="text-xl font-extrabold text-primary">{brl(conta.saldo)}</p>
              </div>
              <div className="rounded-2xl bg-surface p-4">
                <p className="text-xs text-muted-foreground">Indicados</p>
                <p className="text-xl font-extrabold">{conta.indicados}</p>
              </div>
              <div className="rounded-2xl bg-surface p-4">
                <p className="text-xs text-muted-foreground">Total ganho</p>
                <p className="text-xl font-extrabold">{brl(conta.ganhos.reduce((a, g) => a + g.valor, 0))}</p>
              </div>
            </div>
            <h3 className="mt-6 text-base font-bold">Seus indicados</h3>
            {conta.indicadosLista.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">Ninguém se cadastrou pelo seu link ainda.</p>
            ) : (
              <ul className="mt-2 divide-y divide-border">
                {conta.indicadosLista.map((i, n) => (
                  <li key={n} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                    <span className="font-semibold">{i.nome}</span>
                    <span className="mr-auto text-muted-foreground">
                      desde {new Date(i.desde).toLocaleDateString("pt-BR")}
                    </span>
                    <span className="text-muted-foreground">
                      {i.atestados} atestado(s) · {i.pedidos} pedido(s) pago(s)
                    </span>
                    <span className="font-bold text-primary">{brl(i.ganho)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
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

  // Conversão numérica do saldo disponível
  const saldoAtual = Number(conta.saldo) || 0;

  // Valor total digitado pelo usuário (ex: 16,00)
  const totalDebito = parseFloat(valor.replace(/\./g, "").replace(",", ".")) || 0;

  // Líquido no Pix = bruto digitado − taxa (a HubPay desconta a taxa do valor enviado)
  const valorAReceber = valorLiquidoSaque(totalDebito);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();

    if (!totalDebito || valorAReceber < MIN_SAQUE) {
      toast.error(
        `Para receber o valor mínimo de R$ ${MIN_SAQUE},00 no Pix, digite no mínimo R$ ${MIN_DEBITO_SAQUE},00.`,
      );
      return;
    }

    if (totalDebito > saldoAtual) {
      toast.error(`Saldo insuficiente! Seu saldo atual é ${brl(saldoAtual)}.`);
      return;
    }

    if (!chavePix.trim()) {
      toast.error("Por favor, preencha a chave Pix.");
      return;
    }

    if (!documento.trim()) {
      toast.error("Por favor, preencha o documento (CPF/CNPJ) do titular da chave Pix.");
      return;
    }

    setMsg("");
    setEnviando(true);

    try {
      // ENVIAMOS O VALOR BRUTO (ex: 16). O banco debita 16, registra 16 e o gateway entrega R$ 15 no Pix!
      const r = await solicitarSaque({
        data: {
          valor: totalDebito,
          chaveTipo,
          chavePix,
          documento,
        },
      });

      const aviso = String((r as { aviso?: string })?.aviso ?? "");
      // Falha real do gateway (ex.: Hub Pay sem saldo) — mostra o erro, mas o pedido já foi registrado.
      if (aviso && /hub\s*pay|saldo insuficiente|recusou|inacessível/i.test(aviso)) {
        toast.error(aviso);
        setMsg(aviso);
      } else {
        const confirmacao =
          `Solicitação de saque de ${brl(totalDebito)} realizada com sucesso! ` +
          `Aguarde a aprovação de um administrador ou o processamento automático do sistema (cerca de 5 minutos). ` +
          `Valor líquido esperado no Pix: ${brl(valorAReceber)}.`;
        toast.success(confirmacao, { duration: 8000 });
        setMsg(confirmacao);
      }
      setValor("");
      setChavePix("");
      setDocumento("");
      onAtualizado();
    } catch (err: any) {
      console.error("Erro no saque:", err);
      const mensagemErro = err?.message || "Erro ao processar o saque. Tente novamente.";
      toast.error(mensagemErro);
      setMsg(mensagemErro);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section className="grid gap-6 md:grid-cols-2">
      <form onSubmit={enviar} className="rounded-3xl bg-background p-6 shadow-sm">
        <div className="mb-3 flex items-center justify-between rounded-2xl bg-surface px-4 py-3">
          <span className="text-sm font-semibold text-muted-foreground">Saldo disponível</span>
          <span className="text-lg font-extrabold text-primary">{brl(saldoAtual)}</span>
        </div>

        <h2 className="text-lg font-bold">Sacar saldo</h2>

        {/* Quadro explicativo da taxa */}
        <div className="mt-2 rounded-2xl border border-primary/30 bg-primary/5 p-3 text-xs leading-relaxed text-foreground">
          <p className="font-bold text-primary">💡 Como funciona a taxa de saque:</p>
          <ul className="mt-1 list-disc space-y-1 pl-4 text-muted-foreground">
            <li>
              O valor mínimo de recebimento no Pix é de <strong>R$ 15,00</strong>.
            </li>
            <li>
              Existe uma taxa fixa de <strong>R$ 1,00</strong> cobrada pelo gateway no momento do envio do Pix.
            </li>
            <li>
              <strong>Exemplo:</strong> Para receber <strong>R$ 15,00</strong> na sua conta bancária, digite{" "}
              <strong>16</strong> no campo abaixo.
            </li>
          </ul>
        </div>

        <label className="mt-4 block text-sm font-semibold">Valor do saque (R$)</label>
        <input
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          inputMode="decimal"
          placeholder="16,00"
          className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary"
        />

        {/* Resumo do Débito */}
        {totalDebito > 0 && (
          <div className="mt-3 rounded-2xl bg-surface p-3 text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total descontado do saldo:</span>
              <span className="font-bold text-foreground">{brl(totalDebito)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Taxa da transferência Pix:</span>
              <span className="font-bold text-foreground">{brl(TAXA_SAQUE)}</span>
            </div>
            <div className="flex justify-between border-t border-border pt-1 text-primary">
              <span className="font-bold">Valor líquido a receber na conta bancária:</span>
              <span className="font-extrabold">{brl(valorAReceber)}</span>
            </div>
          </div>
        )}

        <label className="mt-3 block text-sm font-semibold">Tipo de chave</label>
        <select
          value={chaveTipo}
          onChange={(e) => {
            setChaveTipo(e.target.value);
            setChavePix("");
          }}
          className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary"
        >
          {TIPOS_CHAVE.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <label className="mt-3 block text-sm font-semibold">Chave Pix</label>
        <input
          value={chaveTipo === "CPF" ? formatarCpf(chavePix) : chavePix}
          onChange={(e) => {
            const val = e.target.value;
            if (chaveTipo === "CPF") {
              const digitos = val.replace(/\D/g, "").slice(0, 11);
              setChavePix(digitos);
              setDocumento(digitos);
            } else if (chaveTipo === "Telefone") {
              setChavePix(val.replace(/[^\d+]/g, "").slice(0, 14));
            } else if (chaveTipo === "E-mail") {
              setChavePix(val.trim().toLowerCase().slice(0, 120));
            } else {
              setChavePix(val.trim().slice(0, 77));
            }
          }}
          inputMode={
            chaveTipo === "CPF" || chaveTipo === "Telefone" ? "numeric" : chaveTipo === "E-mail" ? "email" : "text"
          }
          placeholder={
            chaveTipo === "CPF"
              ? "000.000.000-00"
              : chaveTipo === "CNPJ"
                ? "00.000.000/0000-00"
                : chaveTipo === "E-mail"
                  ? "seu@email.com"
                  : chaveTipo === "Telefone"
                    ? "11999998888 (com DDD)"
                    : "Cole a chave aleatória (UUID)"
          }
          className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary"
        />

        <div className="mt-3 rounded-xl border border-gold/40 bg-gold/10 p-3 text-xs leading-relaxed">
          <p className="font-bold">Documento do titular da chave Pix</p>
          <p className="mt-1 text-muted-foreground">
            O CPF ou CNPJ abaixo precisa ser de quem é dono da chave Pix informada.
          </p>
        </div>

        <label className="mt-3 block text-sm font-semibold">Documento do titular (CPF ou CNPJ)</label>
        <input
          value={documento.length <= 11 ? formatarCpf(documento) : documento}
          onChange={(e) => setDocumento(e.target.value.replace(/\D/g, "").slice(0, 14))}
          inputMode="numeric"
          placeholder="000.000.000-00 ou 00.000.000/0000-00"
          className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary"
        />

        <div className="mt-4 rounded-xl border border-primary/40 bg-primary/10 p-3 text-xs leading-relaxed">
          <p className="font-semibold">⏱️ Depois de solicitar</p>
          <p className="mt-1 text-muted-foreground">
            Sua solicitação fica registrada na hora. Aguarde a aprovação de um administrador ou o processamento
            automático do sistema (cerca de 5 minutos). O Pix costuma cair em seguida.
          </p>
        </div>

        <button
          type="submit"
          disabled={enviando}
          className="mt-4 w-full rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-40 hover:opacity-90 transition-opacity"
        >
          {enviando ? "Enviando…" : "Solicitar saque"}
        </button>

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
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    s.status === "pago"
                      ? "bg-primary/15 text-primary"
                      : s.status === "recusado"
                        ? "bg-destructive/15 text-destructive"
                        : "bg-gold/20 text-gold-foreground"
                  }`}
                >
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
