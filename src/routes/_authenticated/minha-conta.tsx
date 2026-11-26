import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  Bell,
  ClipboardList,
  FileText,
  Home,
  Loader2,
  LogOut,
  MessageCircle,
  Stethoscope,
  Ticket,
  UserRound,
  Wallet,
} from "lucide-react";
import {
  notificar,
  notificarSaquePago,
  notificarSaqueRecusado,
  notificarSaqueSolicitado,
  notificarVendaLink,
  TITULOS_NOTIF,
} from "@/lib/notificar";
import { toast } from "sonner";
import { AvisoNotificacoes } from "@/components/site/AvisoNotificacoes";
import { BotaoGuiaApp, GuiaAppTelaInicial } from "@/components/site/GuiaAppTelaInicial";
import { formatarCpf } from "@/lib/formato";
import { supabase } from "@/integrations/supabase/client";
import { minhaConta, solicitarSaque, type MinhaConta, type Saque } from "@/lib/clientes.functions";
import { AtestadoAcoes, documentoLiberado } from "@/components/site/AtestadoContaItem";
import { ChatAtendimento } from "@/components/site/ChatAtendimento";
import {
  linkIndicacao,
  limparCupomGanho,
  lerCupomGanho,
  onboardingJaFeito,
  prepararContaCliente,
  type CupomGanho,
} from "@/lib/conta-cliente";
import { MIN_DEBITO_SAQUE, MIN_SAQUE_PIX, TAXA_SAQUE_PIX, valorLiquidoSaque } from "@/lib/saque";
import {
  listarAvisosPaciente,
  marcarAvisoLido,
  type AvisoCrm,
} from "@/lib/avisos-crm.functions";
import { listarMeusCupons, resgatarCupom, type MeuCupom } from "@/lib/cupons.functions";
import { OnboardingBoasVindas } from "@/components/site/OnboardingBoasVindas";
import { BrandLogo, MARCA } from "@/components/site/BrandLogo";
import { abrirWhatsappAtendimento, useSiteConfig } from "@/lib/site-config";
import {
  ABAS_HISTORICO_DOC,
  documentoPertenceAbaHistorico,
  rotuloListaDocumento,
  type AbaHistoricoChave,
} from "@/lib/tipos-documento-atestado";

export const Route = createFileRoute("/_authenticated/minha-conta")({
  validateSearch: (
    s: Record<string, unknown>,
  ): { aba?: string; bemvindo?: string; novo?: string; cupom?: string } => ({
    aba: typeof s.aba === "string" ? s.aba : undefined,
    bemvindo: typeof s.bemvindo === "string" ? s.bemvindo : undefined,
    novo: typeof s.novo === "string" ? s.novo : undefined,
    cupom: typeof s.cupom === "string" ? s.cupom : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Minha conta — Clicou Consulta" },
      { name: "description", content: "Histórico de atestados, saldo e link de indicação." },
      { property: "og:title", content: "Minha conta — Clicou Consulta" },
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

type Aba = "inicio" | "historico" | "solicitar" | "chat" | "avisos" | "saques" | "afiliado" | "cupons";

const NAV: { id: Aba; rotulo: string; Icon: typeof Home }[] = [
  { id: "inicio", rotulo: "Início", Icon: Home },
  { id: "historico", rotulo: "Atestados", Icon: ClipboardList },
  { id: "solicitar", rotulo: "Solicitar", Icon: Stethoscope },
  { id: "chat", rotulo: "Chat", Icon: MessageCircle },
  { id: "avisos", rotulo: "Avisos", Icon: Bell },
];

function Conta() {
  const navigate = useNavigate();
  const config = useSiteConfig();
  const [conta, setConta] = useState<MinhaConta | null | undefined>(undefined);
  const [copiado, setCopiado] = useState(false);
  const [aba, setAba] = useState<Aba>("inicio");
  const [avisos, setAvisos] = useState<AvisoCrm[]>([]);
  // Cada clique abre o chat e o robô já começa as perguntas.
  const [iniciarChatTick, setIniciarChatTick] = useState(0);
  const [iniciarChatTipo, setIniciarChatTipo] = useState<"padrao" | "encaminhamento" | "suporte_medico">("padrao");
  const [onboardingAberto, setOnboardingAberto] = useState(false);
  const [cupomGanho, setCupomGanho] = useState<CupomGanho | null>(null);
  const [abaDocs, setAbaDocs] = useState<AbaHistoricoChave>("hist-todos");
  const pendenteNovoAposOnboarding = useRef(false);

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
    abrirWhatsappAtendimento(
      config,
      "Olá, Dra.! Vim pela minha conta no site e gostaria de atendimento médico.",
    );
  }

  // Baselines pra detectar mudança sem depender de setState no efeito (evita reiniciar o poll).
  const baseAtRef = useRef<string | null>(null);
  const baseGanhosRef = useRef<number | null>(null);
  const baseSaquesRef = useRef<string | null>(null);
  const baseAvisosRef = useRef<string | null>(null);
  const syncBusy = useRef(false);
  const burstTimers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const chaveAt = (c: MinhaConta) =>
    c.atestados.map((a) => `${a.codigo}:${a.pagamento_status}:${a.status}`).join("|");
  const chaveSaq = (c: MinhaConta) => c.saques.map((s) => `${s.id}:${s.status}`).join("|");
  const chaveAvisos = (lista: AvisoCrm[]) => lista.map((a) => `${a.id}:${a.lido ? 1 : 0}`).join("|");

  function aplicarConta(nova: MinhaConta, avisar: boolean) {
    const kAt = chaveAt(nova);
    const kSaq = chaveSaq(nova);
    if (avisar && baseAtRef.current !== null && kAt !== baseAtRef.current) {
      notificar(TITULOS_NOTIF.atestadoPronto, 'Abra a aba "Atestados" para ver e baixar o PDF.', {
        tag: "atestado",
      });
    }
    if (avisar && baseGanhosRef.current !== null && nova.ganhos.length > baseGanhosRef.current) {
      const n = nova.ganhos.length - baseGanhosRef.current;
      notificarVendaLink(nova.ganhos[0]?.valor, n > 1 ? `${n} vendas` : undefined);
    }
    if (avisar && baseSaquesRef.current !== null && kSaq !== baseSaquesRef.current) {
      const mapaAntes = new Map(
        (baseSaquesRef.current || "")
          .split("|")
          .filter(Boolean)
          .map((p) => {
            const [id, st] = p.split(":");
            return [id!, st!] as const;
          }),
      );
      for (const s of nova.saques) {
        const era = mapaAntes.get(s.id);
        if (era && era !== s.status) {
          if (s.status === "pago") notificarSaquePago(s.valor);
          else if (s.status === "recusado") notificarSaqueRecusado(s.valor);
        }
      }
    }
    baseAtRef.current = kAt;
    baseGanhosRef.current = nova.ganhos.length;
    baseSaquesRef.current = kSaq;
    setConta(nova);
  }

  function aplicarAvisos(lista: AvisoCrm[], avisar: boolean) {
    const k = chaveAvisos(lista);
    if (avisar && baseAvisosRef.current !== null) {
      const idsAntes = new Set(
        (baseAvisosRef.current || "")
          .split("|")
          .filter(Boolean)
          .map((p) => p.split(":")[0]),
      );
      const novos = lista.filter((a) => !idsAntes.has(a.id) && !a.lido);
      if (novos[0]) {
        notificar(TITULOS_NOTIF.avisoCrm, novos[0].titulo.slice(0, 120), { tag: `aviso-${novos[0].id}` });
      }
    }
    baseAvisosRef.current = k;
    setAvisos(lista);
  }

  const syncPending = useRef(false);
  const syncAvisar = useRef(false);

  /** Uma rodada de sync (conta + avisos CRM). */
  async function sincronizar(avisar: boolean) {
    if (avisar) syncAvisar.current = true;
    if (syncBusy.current) {
      syncPending.current = true;
      return;
    }
    syncBusy.current = true;
    try {
      do {
        syncPending.current = false;
        const avisarAgora = syncAvisar.current;
        syncAvisar.current = false;
        const [nova, lista] = await Promise.all([
          minhaConta().catch(() => null),
          listarAvisosPaciente().catch(() => null),
        ]);
        if (nova) aplicarConta(nova, avisarAgora);
        if (lista) aplicarAvisos(lista, avisarAgora);
      } while (syncPending.current);
    } finally {
      syncBusy.current = false;
    }
  }

  /** Após saque / envio: 3 atualizações rápidas (0s, 2s, 5s) + continua o poll. */
  function sincronizarEmRajada() {
    for (const t of burstTimers.current) clearTimeout(t);
    burstTimers.current = [];
    void sincronizar(true);
    for (const ms of [2000, 5000, 10000]) {
      burstTimers.current.push(setTimeout(() => void sincronizar(true), ms));
    }
  }

  function carregar() {
    void prepararContaCliente()
      .then(() => sincronizar(false))
      .catch(() => setConta(null));
  }

  useEffect(carregar, []);

  // Poll estável a cada 3s + ao focar a aba (sem precisar F5).
  useEffect(() => {
    const id = setInterval(() => void sincronizar(true), 3000);
    const aoFocar = () => {
      if (document.visibilityState === "visible") void sincronizar(true);
    };
    window.addEventListener("focus", aoFocar);
    document.addEventListener("visibilitychange", aoFocar);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", aoFocar);
      document.removeEventListener("visibilitychange", aoFocar);
      for (const t of burstTimers.current) clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Boas-vindas, histórico pós-Pix ou já abrir solicitação.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const bemvindo = q.get("bemvindo") === "1";
    const novo = q.get("novo") === "1";
    const abaQ = q.get("aba");
    if (abaQ === "historico") {
      setAba("historico");
      try {
        sessionStorage.removeItem("validdoc_ir_historico");
      } catch {
        /* ignore */
      }
      window.history.replaceState(null, "", "/minha-conta");
      return;
    }
    try {
      if (sessionStorage.getItem("validdoc_ir_historico") === "1") {
        sessionStorage.removeItem("validdoc_ir_historico");
        setAba("historico");
      }
    } catch {
      /* ignore */
    }
    if (bemvindo) {
      if (novo) pendenteNovoAposOnboarding.current = true;
      // Garante resgate do ?cupom= antes do modal (corrida com carregar()).
      void prepararContaCliente()
        .then((r) => {
          const ganho = r.cupom ?? lerCupomGanho();
          if (ganho) setCupomGanho(ganho);
          setOnboardingAberto(true);
        })
        .catch(() => {
          const ganho = lerCupomGanho();
          if (ganho) setCupomGanho(ganho);
          setOnboardingAberto(true);
        });
      window.history.replaceState(null, "", "/minha-conta");
      return;
    }
    if (novo) {
      novoAtestado();
      window.history.replaceState(null, "", "/minha-conta");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function fecharOnboarding() {
    setOnboardingAberto(false);
    limparCupomGanho();
    setCupomGanho(null);
    if (pendenteNovoAposOnboarding.current) {
      pendenteNovoAposOnboarding.current = false;
      novoAtestado();
    }
  }

  async function sair() {
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const avisosNovos = avisos.filter((a) => !a.lido).length;

  if (conta === undefined) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#e8f5f1]">
        <Loader2 className="size-8 animate-spin text-[#0d9488]" />
      </div>
    );
  }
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
  const chatAberto = aba === "chat";

  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-lg flex-col bg-[#e8f5f1] font-sans text-slate-900">
      <OnboardingBoasVindas
        nome={conta.nome}
        aberto={onboardingAberto}
        onFechar={fecharOnboarding}
        cupomPercentual={cupomGanho?.percentual ?? null}
        cupomTitulo={cupomGanho?.titulo ?? null}
      />
      {!chatAberto && (
        <header className="shrink-0 bg-gradient-to-br from-[#0f766e] to-[#115e59] px-4 pb-4 pt-[max(0.75rem,env(safe-area-inset-top))] text-white shadow-md">
          <div className="flex items-center gap-3">
            <BrandLogo variante="icone" className="size-11 ring-2 ring-white/25" />
            <div className="mr-auto min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-teal-100/90">
                {MARCA.nome}
              </p>
              <h1 className="truncate text-lg font-bold leading-tight">
                Olá{conta.nome ? `, ${conta.nome.split(" ")[0]}` : ""}
              </h1>
            </div>
            <button
              type="button"
              onClick={() => setAba("avisos")}
              className="relative grid size-10 place-items-center rounded-full bg-white/10"
              aria-label="Avisos"
            >
              <Bell className="size-5" />
              {avisosNovos > 0 && (
                <span className="absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-amber-400 px-1 text-[10px] font-bold text-slate-900">
                  {avisosNovos}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => void sair()}
              className="grid size-10 place-items-center rounded-full bg-white/10"
              aria-label="Sair"
            >
              <LogOut className="size-4" />
            </button>
          </div>
          {(aba === "inicio" || aba === "afiliado" || aba === "saques") && (
            <div className="mt-4 flex items-end justify-between rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/15">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-100/80">Saldo</p>
                <p className="text-2xl font-extrabold">{brl(conta.saldo)}</p>
              </div>
              <button
                type="button"
                onClick={() => setAba("saques")}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-teal-800"
              >
                <Wallet className="size-3.5" /> Sacar
              </button>
            </div>
          )}
        </header>
      )}

      <main
        className={`min-h-0 flex-1 ${chatAberto ? "overflow-hidden" : "overflow-y-auto px-3 pb-24 pt-3"}`}
      >
        {!chatAberto && (
          <div className="mb-3 space-y-3">
            <AvisoNotificacoes texto="Ative as notificações pra ser avisado de vendas pelo link, saque solicitado/realizado e quando o atestado ficar pronto." />
            {(aba === "inicio" || aba === "afiliado") && <GuiaAppTelaInicial />}
          </div>
        )}

        {aba === "inicio" && (
          <div className="space-y-3">
            <section className="rounded-2xl bg-white p-4 shadow-sm">
              <p className="text-sm font-bold text-slate-800">O que deseja fazer?</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={novoAtestado}
                  className="rounded-2xl bg-teal-700 px-3 py-4 text-left text-white"
                >
                  <FileText className="mb-2 size-5 opacity-90" />
                  <p className="text-sm font-bold">Atestado</p>
                  <p className="mt-0.5 text-[11px] text-teal-100">Pelo chat</p>
                </button>
                <button
                  type="button"
                  onClick={novoEncaminhamento}
                  className="rounded-2xl border border-teal-200 bg-teal-50 px-3 py-4 text-left"
                >
                  <ClipboardList className="mb-2 size-5 text-teal-700" />
                  <p className="text-sm font-bold text-teal-900">Documento</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">Relatório / CFMP</p>
                </button>
                <button
                  type="button"
                  onClick={abrirSuporteMedico}
                  className="rounded-2xl border border-[#25D366]/40 bg-[#25D366]/10 px-3 py-4 text-left"
                >
                  <MessageCircle className="mb-2 size-5 text-[#128C7E]" />
                  <p className="text-sm font-bold text-[#075E54]">WhatsApp</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">Falar com a doutora</p>
                </button>
                <button
                  type="button"
                  onClick={() => setAba("historico")}
                  className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-4 text-left"
                >
                  <ClipboardList className="mb-2 size-5 text-slate-700" />
                  <p className="text-sm font-bold">Histórico</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">Baixar PDF</p>
                </button>
              </div>
            </section>

            <section className="rounded-2xl bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold">Últimos atestados</p>
                <button type="button" onClick={() => setAba("historico")} className="text-xs font-semibold text-teal-700">
                  Ver todos
                </button>
              </div>
              {conta.atestados.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">Nenhum ainda. Solicite pelo chat.</p>
              ) : (
                <ul className="mt-2 divide-y divide-slate-100">
                  {conta.atestados.slice(0, 3).map((a) => (
                    <li key={a.codigo} className="flex items-center gap-2 py-2.5 text-sm">
                      <div className="mr-auto min-w-0">
                        <p className="truncate font-mono text-xs font-bold">{a.codigo}</p>
                        <p className="text-[11px] text-slate-500">
                          {new Date(a.created_at).toLocaleDateString("pt-BR")} · {a.dias} dia(s)
                        </p>
                      </div>
                      <AtestadoAcoes
                        codigo={a.codigo}
                        pago={documentoLiberado(a.pagamento_status, a.status)}
                        status={a.status}
                        onPago={carregar}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setAba("afiliado")}
                className="flex flex-1 items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-3 text-left text-sm font-semibold shadow-sm"
              >
                <UserRound className="size-4 text-teal-700" /> Afiliado
              </button>
              <button
                type="button"
                onClick={() => setAba("saques")}
                className="flex flex-1 items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-3 text-left text-sm font-semibold shadow-sm"
              >
                <Wallet className="size-4 text-teal-700" /> Saques
              </button>
              <button
                type="button"
                onClick={() => setAba("cupons")}
                className="flex flex-1 items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-3 text-left text-sm font-semibold shadow-sm"
              >
                <Ticket className="size-4 text-teal-700" /> Cupons
              </button>
            </div>
          </div>
        )}

        {aba === "cupons" && <CuponsSecao />}

        {aba === "historico" && (
          <section className="rounded-2xl bg-white p-4 shadow-sm">
            <h2 className="text-base font-bold">Meus documentos</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Separe por tipo — pague e baixe o PDF aqui. O QR só valida depois que o documento
              estiver liberado.
            </p>
            {conta.atestados.length === 0 ? (
              <div className="mt-3 rounded-xl bg-slate-50 p-4 text-center">
                <p className="text-sm text-slate-500">Nenhum documento ainda.</p>
                <BotaoNovoAtestado
                  onIniciar={novoAtestado}
                  className="mt-3 inline-block rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white"
                >
                  Solicitar agora
                </BotaoNovoAtestado>
              </div>
            ) : (
              <>
                <div className="-mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {ABAS_HISTORICO_DOC.map((tab) => {
                    const qtd = conta.atestados.filter((a) =>
                      documentoPertenceAbaHistorico(a.problema, tab.chave),
                    ).length;
                    const ativa = abaDocs === tab.chave;
                    const rotuloCurto =
                      tab.chave === "hist-todos"
                        ? "Todos"
                        : tab.chave === "hist-exame"
                          ? "Exames"
                          : tab.rotulo;
                    return (
                      <button
                        key={tab.chave}
                        type="button"
                        onClick={() => setAbaDocs(tab.chave)}
                        className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                          ativa
                            ? "bg-teal-700 text-white"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        {rotuloCurto}
                        <span
                          className={`ml-1.5 tabular-nums ${ativa ? "text-white/80" : "text-slate-400"}`}
                        >
                          {qtd}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {(() => {
                  const filtrados = conta.atestados.filter((a) =>
                    documentoPertenceAbaHistorico(a.problema, abaDocs),
                  );
                  if (filtrados.length === 0) {
                    return (
                      <div className="mt-3 rounded-xl bg-slate-50 p-4 text-center">
                        <p className="text-sm text-slate-500">
                          Nenhum documento neste tipo ainda.
                        </p>
                      </div>
                    );
                  }
                  return (
                    <ul className="mt-1 divide-y divide-slate-100">
                      {filtrados.map((a) => (
                        <li key={a.codigo} className="flex flex-wrap items-center gap-2 py-3 text-sm">
                          <div className="mr-auto min-w-0">
                            <p className="text-xs font-bold uppercase text-teal-800">
                              {rotuloListaDocumento(a.problema)}
                            </p>
                            <p className="font-mono text-[11px] font-bold text-slate-700">{a.codigo}</p>
                            <p className="text-[11px] text-slate-500">
                              {new Date(a.created_at).toLocaleDateString("pt-BR")} · {a.dias} dia(s) ·{" "}
                              {brl(a.valor)}
                              {a.status === "validado" ? " · Validado" : " · Aguardando validação"}
                            </p>
                          </div>
                          {documentoLiberado(a.pagamento_status, a.status) ? (
                            <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                              {a.pagamento_status === "pago" ? "Pago" : "Liberado"}
                            </span>
                          ) : (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                              Aguardando Pix
                            </span>
                          )}
                          <AtestadoAcoes
                            codigo={a.codigo}
                            pago={documentoLiberado(a.pagamento_status, a.status)}
                            status={a.status}
                            onPago={carregar}
                          />
                        </li>
                      ))}
                    </ul>
                  );
                })()}
              </>
            )}
          </section>
        )}

        {aba === "solicitar" && (
          <section className="rounded-2xl bg-white p-4 shadow-sm">
            <h2 className="text-base font-bold">Solicitar atendimento</h2>
            <p className="mt-1 text-sm text-slate-500">Escolha e o chat abre na etapa certa.</p>
            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                onClick={novoAtestado}
                className="block w-full rounded-2xl bg-teal-700 px-4 py-4 text-left text-white shadow-sm"
              >
                <p className="text-sm font-bold">Solicitar atestado</p>
                <p className="mt-0.5 text-xs text-teal-100">Perguntas no chat · Pix · QR Code</p>
              </button>
              <button
                type="button"
                onClick={novoEncaminhamento}
                className="block w-full rounded-2xl border-2 border-teal-600 bg-teal-50 px-4 py-4 text-left"
              >
                <p className="text-sm font-bold text-teal-900">Solicitar documento médico</p>
                <p className="mt-0.5 text-xs text-slate-500">Relatório / encaminhamento / receita</p>
              </button>
              <button
                type="button"
                onClick={abrirSuporteMedico}
                className="block w-full rounded-2xl border border-[#25D366]/40 bg-[#25D366]/10 px-4 py-4 text-left"
              >
                <p className="text-sm font-bold text-[#075E54]">Chamar no WhatsApp</p>
                <p className="mt-0.5 text-xs text-slate-500">Atendimento humano com a doutora (21)</p>
              </button>
            </div>
          </section>
        )}

        {aba === "chat" && (
          <div className="h-[100dvh] max-h-[100dvh]">
            <ChatAtendimento
              embutido
              iniciarTick={iniciarChatTick}
              iniciarTipo={iniciarChatTipo}
              onSair={() => {
                setAba("inicio");
                sincronizarEmRajada();
              }}
            />
          </div>
        )}

        {aba === "avisos" && (
          <section className="space-y-3">
            <h2 className="px-1 text-base font-bold">Avisos</h2>
            {avisos.length === 0 ? (
              <div className="rounded-2xl bg-white p-6 text-center shadow-sm">
                <Bell className="mx-auto size-8 text-slate-300" />
                <p className="mt-2 text-sm text-slate-500">Nenhum aviso por enquanto.</p>
              </div>
            ) : (
              avisos.map((a) => (
                <article
                  key={a.id}
                  className={`overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ${a.lido ? "ring-slate-100" : "ring-teal-300"}`}
                >
                  {a.imagem && (
                    <img src={a.imagem} alt="" className="max-h-48 w-full object-cover" />
                  )}
                  <div className="p-4">
                    <div className="flex items-start gap-2">
                      <h3 className="mr-auto text-sm font-bold">{a.titulo}</h3>
                      {!a.lido && (
                        <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                          Novo
                        </span>
                      )}
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{a.descricao}</p>
                    <p className="mt-2 text-[11px] text-slate-400">
                      {new Date(a.created_at).toLocaleString("pt-BR")}
                    </p>
                    {!a.lido && (
                      <button
                        type="button"
                        onClick={() =>
                          void marcarAvisoLido({ data: { id: a.id } }).then(() =>
                            setAvisos((xs) => xs.map((x) => (x.id === a.id ? { ...x, lido: true } : x))),
                          )
                        }
                        className="mt-3 rounded-full bg-teal-700 px-3 py-1.5 text-xs font-bold text-white"
                      >
                        Marcar como lido
                      </button>
                    )}
                  </div>
                </article>
              ))
            )}
          </section>
        )}

        {aba === "saques" && <SaqueSecao conta={conta} onAtualizado={sincronizarEmRajada} />}

        {aba === "afiliado" && (
          <section className="rounded-2xl bg-white p-4 shadow-sm">
            <h2 className="text-base font-bold">Indique e ganhe</h2>
            <p className="mt-1 text-sm text-slate-500">
              Você ganha {brl(conta.valorIndicacao)} a cada atestado pago por quem se cadastrar pelo seu link. Use o
              saldo como desconto a partir de {brl(conta.minimo)} ou saque via Pix a partir de {brl(MIN_SAQUE)}.
            </p>
            <p className="mt-2">
              <BotaoGuiaApp />
            </p>
            <div className="mt-4 flex gap-2">
              <input
                readOnly
                value={link}
                className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              />
              <button
                onClick={() => {
                  void navigator.clipboard.writeText(link);
                  setCopiado(true);
                  setTimeout(() => setCopiado(false), 2000);
                }}
                className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white"
              >
                {copiado ? "Copiado!" : "Copiar"}
              </button>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[10px] text-slate-500">Saldo</p>
                <p className="text-sm font-extrabold text-teal-700">{brl(conta.saldo)}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[10px] text-slate-500">Indicados</p>
                <p className="text-sm font-extrabold">{conta.indicados}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[10px] text-slate-500">Ganho</p>
                <p className="text-sm font-extrabold">
                  {brl(conta.ganhos.reduce((a, g) => a + g.valor, 0))}
                </p>
              </div>
            </div>
          </section>
        )}
      </main>

      {!chatAberto && (
        <nav
          aria-label="Navegação do app"
          className="fixed bottom-0 left-1/2 z-40 w-full max-w-lg -translate-x-1/2 border-t border-teal-900/10 bg-white/95 px-1 pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-1 shadow-[0_-8px_24px_rgba(15,118,110,0.08)] backdrop-blur"
        >
          <div className="grid grid-cols-5">
            {NAV.map(({ id, rotulo, Icon }) => {
              const ativo =
                aba === id || (id === "inicio" && (aba === "saques" || aba === "afiliado" || aba === "cupons"));
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setAba(id)}
                  className={`relative flex flex-col items-center gap-0.5 rounded-xl px-1 py-2 text-[10px] font-semibold ${
                    ativo ? "text-teal-700" : "text-slate-400"
                  }`}
                >
                  <Icon className={`size-5 ${ativo ? "stroke-[2.25]" : ""}`} />
                  {rotulo}
                  {id === "avisos" && avisosNovos > 0 && (
                    <span className="absolute right-2 top-1 size-2 rounded-full bg-amber-400" />
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}

function CuponsSecao() {
  const [lista, setLista] = useState<MeuCupom[]>([]);
  const [pctConta, setPctConta] = useState(0);
  const [codigo, setCodigo] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  function carregar() {
    void listarMeusCupons()
      .then((r) => {
        setLista(r.itens);
        setPctConta(r.percentualConta);
      })
      .catch(() => {
        setLista([]);
        setPctConta(0);
      });
  }

  useEffect(carregar, []);

  async function resgatar(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      const r = await resgatarCupom({ data: { codigo } });
      toast.success(`+${r.percentual}% OFF · total na conta: ${r.percentualConta}%`);
      setCodigo("");
      setMsg(
        `Cupom ${r.codigo} somado! Seu desconto na conta é ${r.percentualConta}% — vale em qualquer compra.`,
      );
      carregar();
    } catch (err) {
      setMsg((err as Error).message);
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-3">
      {pctConta > 0 && (
        <div className="rounded-2xl border border-teal-200 bg-teal-50 p-4 shadow-sm">
          <p className="text-[10px] font-bold tracking-widest text-teal-700">SEU DESCONTO</p>
          <p className="mt-1 text-3xl font-extrabold text-teal-800">{pctConta}% OFF</p>
          <p className="mt-1 text-xs text-teal-800/80">
            Soma dos cupons resgatados — aplicado automaticamente em qualquer pedido do app.
          </p>
        </div>
      )}

      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="flex items-center gap-2 text-base font-bold">
          <Ticket className="size-5 text-teal-700" /> Adicionar cupom
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Digite o código que o admin gerou. O % entra na sua conta e soma com os outros cupons.
        </p>
        <form onSubmit={(e) => void resgatar(e)} className="mt-3 flex gap-2">
          <input
            value={codigo}
            onChange={(e) => setCodigo(e.target.value.toUpperCase())}
            placeholder="Ex.: NATAL20"
            className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm uppercase outline-none focus:border-teal-600"
          />
          <button
            type="submit"
            disabled={busy || !codigo.trim()}
            className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : "Adicionar"}
          </button>
        </form>
        {msg && <p className="mt-2 text-xs text-teal-800">{msg}</p>}
      </div>

      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <h3 className="text-sm font-bold">Cupons na conta</h3>
        {lista.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">Nenhum cupom ainda. Peça um código à equipe.</p>
        ) : (
          <ul className="mt-2 divide-y divide-slate-100">
            {lista.map((c) => (
              <li key={c.id} className="flex items-center gap-3 py-2.5">
                <div className="grid size-11 place-items-center rounded-xl bg-teal-50 text-sm font-extrabold text-teal-800">
                  {c.percentual}%
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-xs font-bold tracking-wide">{c.codigo}</p>
                  <p className="text-[11px] text-slate-500">
                    {c.titulo || "Desconto"}
                    {c.disponivel ? " · ativo na conta" : " · indisponível"}
                  </p>
                </div>
                {c.disponivel ? (
                  <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                    Ativo
                  </span>
                ) : (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
                    Off
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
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
        notificarSaqueSolicitado(totalDebito);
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
