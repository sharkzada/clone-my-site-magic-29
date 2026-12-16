import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Bell,
  ClipboardCheck,
  Copy,
  Download,
  Eye,
  FileText,
  IdCard,
  Loader2,
  LogOut,
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Janela2fa } from "@/components/admin/Janela2fa";
import { pedirCodigo2fa } from "@/lib/pedir-2fa";
import InformacoesPainel from "@/components/admin/InformacoesPainel";
import { ClarityPainel } from "@/components/admin/ClarityPainel";
import { lovable } from "@/integrations/lovable";
import {
  aprovarAcesso,
  criarAcesso,
  listarAcessos,
  recusarAcesso,
  removerAcessoPrevio,
  revogarAcesso,
  type AcessoPrevio,
  type MembroEquipe,
  type PedidoAcesso,
} from "@/lib/acessos.functions";
import { diaBrasilIso, paraInputDataHoraBrasil } from "@/lib/data-brasil";
import { formatarCpf, formatarTelefone } from "@/lib/formato";
import { HOSPITAIS } from "@/lib/hospitais";
import {
  confirmarCodigoAcao,
  confirmarTotp,
  encerrarSessaoAdmin,
  iniciarTotp,
  statusAdmin,
  verificarTotp,
} from "@/lib/admin.functions";
import {
  carregarConfigAdmin,
  excluirAdicional,
  excluirAvaliacao,
  salvarAdicional,
  salvarAvaliacao,
  salvarConfigSite,
} from "@/lib/site-config.functions";
import {
  CONFIG_PADRAO,
  formatarTotal,
  linkWhatsapp,
  type Adicional,
  type Avaliacao,
  type SiteConfig,
  useSiteConfig,
} from "@/lib/site-config";
import { ComunicadoModal } from "@/components/site/ComunicadoModal";
import {
  criarAtestado,
  definirStatus,
  excluirAtestado,
  excluirAtestadosLote,
  listarAtestados,
  marcarConferido,
  resumoAtestados,
  salvarAtestado,
} from "@/lib/atestados.functions";
import {
  ModalValidarComComprovante,
  PagaramComprovantePainel,
  temComprovantePdf,
} from "@/components/admin/ComprovanteValidacao";
import { extrairComprovantePdf } from "@/lib/comprovante-pagamento";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { limparLogs, listarLogs, type RegistroLog } from "@/lib/logs.functions";
import { PreviaAtestado } from "@/components/atestado/PreviaAtestado";
import { ModelosPainel } from "@/components/admin/ModelosPainel";
import { AtestadoRjPainel } from "@/components/admin/AtestadoRjPainel";
import { listarConversas } from "@/lib/chat.functions";
import { notificar } from "@/lib/notificar";
import { AtestadoPersonalizadoPainel } from "@/components/admin/AtestadoPersonalizadoPainel";
import { OperadoresPainel } from "@/components/admin/OperadoresPainel";
import { ChatEquipe } from "@/components/admin/ChatEquipe";
import { SaquesPainel } from "@/components/admin/SaquesPainel";
import { EncaminhamentosPainel } from "@/components/admin/EncaminhamentosPainel";
import { AvisosCrmPainel } from "@/components/admin/AvisosCrmPainel";
import { CuponsPainel } from "@/components/admin/CuponsPainel";
import { MarketingPainel } from "@/components/admin/MarketingPainel";
import { ComoUsarPainel } from "@/components/admin/ComoUsarPainel";
import {
  useModeloPorId,
  invalidarCacheModelo,
  MODELO_PADRAO,
  PLACEHOLDERS,
  textoLocalPorTitulo,
  textoCorpoPorTitulo,
  ehDocumentoAcompanhamento,
  documentoSemCid,
  lerAcompanhadoExtras,
  comExtrasAcompanhado,
  preencher,
} from "@/lib/modelos";
import {
  ASSINATURA_FISICA_URL,
  comExtraAssinaturaFisica,
  ehAssinaturaFisica,
  EXTRA_ASSINATURA_FISICA,
  type TipoAssinatura,
} from "@/lib/assinatura-fisica";
import { MEDICO_PADRAO } from "@/lib/encaminhamento-tipos";
import { emailIsento2fa } from "@/lib/2fa-isencao";
import { useNomesOperadores } from "@/lib/operadores";

import { CampoCid } from "@/components/CampoCid";
import { CampoUf, CampoCidade } from "@/components/CampoBusca";
import { CampoMedicoPorUf } from "@/components/CampoMedicoPorUf";
import { CarimboAssinaturaFisica } from "@/components/atestado/CarimboAssinaturaFisica";
import { AbasCorReceita } from "@/components/admin/AbasCorReceita";
import { COR_BRANCA, comCorPapel, ehReceitaMedica, ehTagCorPapel, lerCorPapel } from "@/lib/cor-receita";
import {
  abaHistoricoPorChave,
  ehAbaHistorico,
  ehTipoDocumentoConhecido,
  rotuloTipoDocumento,
  TIPOS_DOC_ATESTADO,
} from "@/lib/tipos-documento-atestado";

/** Tipos selecionáveis no Editar (inclui variantes do Personalizado). */
const TITULOS_EDICAO = [
  ...TIPOS_DOC_ATESTADO,
  "ATESTADO DE PISCINA",
  "DECLARAÇÃO DE ACOMPANHAMENTO",
  "DECLARAÇÃO MÉDICA",
] as const;
import {
  buscarPacientes,
  recriarPedidoAnaClara,
  type PacienteEncontrado,
} from "@/lib/personalizado.functions";
import { formatarCep } from "@/lib/viacep";

/** Coluna TIPO / CONDIÇÃO: personalizado mostra o tipo legível; site mostra a condição. */
function rotuloTipoCondicao(item: { problema: string | null; extras?: string[] | null }) {
  const bruto = String(item.problema ?? "").replace(/\s+/g, " ").trim();
  if (!bruto) return { principal: "—", secundario: "", personalizado: false };
  const personalizado =
    (item.extras ?? []).includes("personalizado") || ehTipoDocumentoConhecido(bruto);
  if (personalizado || ehTipoDocumentoConhecido(bruto)) {
    const partes = bruto.split(" + ").map((p) => p.trim()).filter(Boolean);
    const principal = rotuloTipoDocumento(partes[0] || bruto);
    const secundario = partes.slice(1).map((p) => rotuloTipoDocumento(p) || p).join(" · ");
    return { principal, secundario, personalizado: true };
  }
  return { principal: bruto, secundario: "", personalizado: false };
}

import {
  STATUS_LABEL,
  abrirComprovantePdf,
  formatarData,
  formatarDataHora,
  moeda,
  type AtestadoRegistro,
  type AtestadoStatus,
} from "@/lib/atestado-tipos";

export const Route = createFileRoute("/pipa")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Painel administrativo | MedVitta" },
      { name: "description", content: "Área restrita da equipe MedVitta." },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Painel administrativo | MedVitta" },
      { property: "og:description", content: "Área restrita da equipe MedVitta." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Admin,
});

type Estado = "carregando" | "login" | "2fa-config" | "2fa-codigo" | "painel" | "sem-acesso";


function Admin() {
  const [estado, setEstado] = useState<Estado>("carregando");
  const [erro, setErro] = useState("");
  const [papeis, setPapeis] = useState<string[]>([]);
  const [email, setEmail] = useState("");

  async function atualizarEstado() {
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      setEstado("login");
      return;
    }
    try {
      const info = await statusAdmin();
      setPapeis(info.papeis);
      setEmail(info.email);
      if (!info.papeis.length) setEstado("sem-acesso");
      else if (!info.totpConfigurado) setEstado("2fa-config");
      // Porta de entrada: exige autenticador antes de abrir o painel.
      // Fluxo médico (validar/editar/chat) segue sem re-pedir 2FA na sessão.
      else if (!info.verificado) setEstado("2fa-codigo");
      else setEstado("painel");
    } catch (e) {
      setErro((e as Error).message);
      setEstado("sem-acesso");
    }
  }

  useEffect(() => {
    void atualizarEstado();
    const { data } = supabase.auth.onAuthStateChange((evento) => {
      if (evento === "SIGNED_IN" || evento === "SIGNED_OUT") void atualizarEstado();
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    // Site público só no modo claro (`.dark` no html bugava no celular).
    // O painel usa `.painel-noite` no próprio wrapper — não no <html>.
    document.documentElement.classList.remove("dark");
  }, []);

  async function sair() {
    await encerrarSessaoAdmin();
    await supabase.auth.signOut();
    setEstado("login");
  }


  if (estado === "carregando") {
    return <Centro>Carregando painel…</Centro>;
  }

  if (estado === "login") return <Login onOk={atualizarEstado} />;

  if (estado === "sem-acesso") {
    return (
      <Centro>
        <p className="font-semibold">Acesso aguardando autorização</p>
        <p className="mt-2 text-sm text-muted-foreground">
          {erro ||
            `${email || "Esta conta"} já foi registrada. Um administrador precisa liberar o acesso na aba "Acessos" do painel.`}
        </p>
        <button onClick={sair} className="mt-5 text-sm text-primary underline">
          Sair
        </button>
      </Centro>
    );
  }

  if (estado === "2fa-config") return <ConfigurarTotp onOk={atualizarEstado} onSair={sair} />;
  if (estado === "2fa-codigo") return <PedirTotp onOk={atualizarEstado} onSair={sair} />;

  return (
    <Painel
      email={email}
      papeis={papeis}
      onSair={sair}
    />
  );
}

function Centro({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-5 text-center">
      <div className="w-full max-w-sm rounded-2xl bg-background p-8 shadow-sm">{children}</div>
    </div>
  );
}

function Login({ onOk }: { onOk: () => void }) {
  const [msg, setMsg] = useState("");
  const [carregando, setCarregando] = useState(false);

  async function entrarComGoogle() {
    setCarregando(true);
    setMsg("");
    const resultado = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: `${window.location.origin}/pipa`,
    });
    if (resultado.error) {
      setCarregando(false);
      setMsg(resultado.error.message);
      return;
    }
    if (resultado.redirected) return;
    setCarregando(false);
    onOk();
  }

  return (
    <Centro>
      <ShieldCheck className="mx-auto size-9 text-primary" />
      <h1 className="mt-3 text-xl font-bold">Painel MedVitta</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Entre com a sua conta Google. O acesso é liberado por um administrador.
      </p>
      <button
        onClick={entrarComGoogle}
        disabled={carregando}
        className="mt-6 flex w-full items-center justify-center gap-3 rounded-full border border-border bg-background px-5 py-3 text-sm font-semibold transition-colors hover:bg-surface disabled:opacity-50"
      >
        <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.9Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9H1.4v3.1A12 12 0 0 0 12 24Z"
          />
          <path fill="#FBBC05" d="M5.4 14.4a7.2 7.2 0 0 1 0-4.6V6.7H1.4a12 12 0 0 0 0 10.8l4-3.1Z" />
          <path
            fill="#EA4335"
            d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4C17.9 1.2 15.2 0 12 0A12 12 0 0 0 1.4 6.7l4 3.1C6.3 6.9 8.9 4.8 12 4.8Z"
          />
        </svg>
        {carregando ? "Abrindo o Google…" : "Entrar com Google"}
      </button>
      {msg && <p className="mt-3 text-xs text-destructive">{msg}</p>}
    </Centro>
  );
}

function ConfigurarTotp({ onOk, onSair }: { onOk: () => void; onSair: () => void }) {
  const [uri, setUri] = useState("");
  const [segredo, setSegredo] = useState("");
  const [qr, setQr] = useState("");
  const [codigo, setCodigo] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    iniciarTotp()
      .then((r) => {
        setUri(r.uri);
        setSegredo(r.segredo);
        return import("qrcode").then(({ default: QRCode }) => QRCode.toDataURL(r.uri, { margin: 1, width: 240 }));
      })
      .then((img) => setQr(img ?? ""))
      .catch((e: Error) => setMsg(e.message));
  }, []);

  async function confirmar(e: React.FormEvent) {
    e.preventDefault();
    try {
      await confirmarTotp({ data: { codigo } });
      onOk();
    } catch (err) {
      setMsg((err as Error).message);
    }
  }

  return (
    <Centro>
      <h1 className="text-lg font-bold">Ative o Google Authenticator</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Escaneie o QR Code no app e digite o código de 6 dígitos.
      </p>
      {qr && <img src={qr} alt="QR Code 2FA" className="mx-auto mt-4 size-44" />}
      {segredo && (
        <p className="mt-2 break-all text-[11px] text-muted-foreground">Chave manual: {segredo}</p>
      )}
      {!uri && !msg && <p className="mt-4 text-sm">Gerando chave…</p>}
      <form onSubmit={confirmar} className="mt-5 space-y-3">
        <input
          inputMode="numeric"
          value={codigo}
          onChange={(e) => setCodigo(e.target.value)}
          placeholder="000000"
          className="w-full rounded-xl border border-border bg-background px-4 py-3 text-center text-lg tracking-[0.4em] outline-none focus:border-primary"
        />
        <button className="w-full rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground">
          Confirmar
        </button>
      </form>
      {msg && <p className="mt-3 text-xs text-destructive">{msg}</p>}
      <button onClick={onSair} className="mt-4 text-xs text-muted-foreground underline">
        Sair
      </button>
    </Centro>
  );
}

function PedirTotp({ onOk, onSair }: { onOk: () => void; onSair: () => void }) {
  const [codigo, setCodigo] = useState("");
  const [msg, setMsg] = useState("");

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    try {
      await verificarTotp({ data: { codigo } });
      onOk();
    } catch (err) {
      setMsg((err as Error).message);
    }
  }

  return (
    <Centro>
      <ShieldCheck className="mx-auto size-9 text-primary" />
      <h1 className="mt-3 text-lg font-bold">Verificação em duas etapas</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Para abrir o painel, digite o código atual do seu autenticador.
      </p>
      <form onSubmit={enviar} className="mt-5 space-y-3">
        <input
          inputMode="numeric"
          autoFocus
          value={codigo}
          onChange={(e) => setCodigo(e.target.value)}
          placeholder="000000"
          className="w-full rounded-xl border border-border bg-background px-4 py-3 text-center text-lg tracking-[0.4em] outline-none focus:border-primary"
        />
        <button className="w-full rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground">
          Entrar no painel
        </button>
      </form>
      {msg && <p className="mt-3 text-xs text-destructive">{msg}</p>}
      <button onClick={onSair} className="mt-4 text-xs text-muted-foreground underline">
        Sair
      </button>
    </Centro>
  );
}

const STATUS_CORES: Record<AtestadoStatus, string> = {
  pendente: "bg-gold/20 text-gold-foreground",
  validado: "bg-primary/15 text-primary",
  recusado: "bg-destructive/15 text-destructive",
  cancelado: "bg-muted text-muted-foreground",
};

const ABAS = [
  { chave: "como-usar", rotulo: "Como usar o painel" },
  { chave: "chat", rotulo: "Chat CRM" },
  { chave: "hist-todos", rotulo: "Todos docs" },
  { chave: "hist-atestado", rotulo: "Atestados" },
  { chave: "hist-escolar", rotulo: "Escolar" },
  { chave: "hist-aptidao", rotulo: "Aptidão física" },
  { chave: "hist-declaracao", rotulo: "Declarações" },
  { chave: "hist-acompanhamento", rotulo: "Acompanhamento" },
  { chave: "hist-receita", rotulo: "Receitas" },
  { chave: "hist-exame", rotulo: "Pedidos de exame" },
  { chave: "hist-laudo", rotulo: "Laudos" },
  { chave: "hist-relatorio", rotulo: "Relatórios" },
  { chave: "solicitados", rotulo: "Pendentes" },
  { chave: "pagaram", rotulo: "Pagaram" },
  { chave: "encaminhamentos", rotulo: "Documentos" },
  { chave: "avisos", rotulo: "Avisos" },
  { chave: "cupons", rotulo: "Cupons" },
  { chave: "marketing", rotulo: "Marketing" },
  { chave: "saques", rotulo: "Saques" },
  { chave: "atestado-rj", rotulo: "Atestado RJ" },
  { chave: "personalizado", rotulo: "Personalizado" },
  { chave: "operadores", rotulo: "Operadores" },
  { chave: "personalizavel", rotulo: "Modelos" },
  { chave: "site", rotulo: "Site" },
  { chave: "informacoes", rotulo: "Informações" },
  { chave: "integracoes", rotulo: "Integrações" },
  { chave: "clarity", rotulo: "Clarity" },
  { chave: "logs", rotulo: "Logs" },
  { chave: "acessos", rotulo: "Acessos" },
] as const;

type AbaChave = (typeof ABAS)[number]["chave"];

/** Única conta autorizada a ver/editar operadores e suas contas de recebimento. */
const DONO_OPERADORES = "sonhodecriancafelizzz@gmail.com";

/** Abas sensíveis: só a conta dona do sistema enxerga. */
const ABAS_DONO: AbaChave[] = [
  "acessos",
  "clarity",
  "logs",
  "site",
  "personalizavel",
  "saques",
];

function Painel({
  email,
  papeis,
  onSair,
}: {
  email: string;
  papeis: string[];
  onSair: () => void;
}) {
  const [itens, setItens] = useState<AtestadoRegistro[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState("");
  /** Filtro por tipo de documento (PEDIDO DE EXAME, RECEITA…); null = todos. */
  const [tipoDocumento, setTipoDocumento] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [resumo, setResumo] = useState({
    total: 0,
    pendentes: 0,
    validados: 0,
    faturamento: 0,
  });
  const [editando, setEditando] = useState<AtestadoRegistro | null>(null);
  const [previa, setPrevia] = useState<AtestadoRegistro | null>(null);
  /** Força remount da prévia após Editar (mesmo id não bastava pro modelo/cache). */
  const [previaEpoch, setPreviaEpoch] = useState(0);
  const [verDados, setVerDados] = useState<AtestadoRegistro | null>(null);
  const [validando, setValidando] = useState<AtestadoRegistro | null>(null);
  const [tickPendentes, setTickPendentes] = useState(0);
  const modeloPrevia = useModeloPorId(previa?.modelo_id ?? null, previaEpoch);

  const [copiarAoAbrir, setCopiarAoAbrir] = useState(false);
  const [criando, setCriando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [selecionados, setSelecionados] = useState<string[]>([]);
  const [confirmApagarLote, setConfirmApagarLote] = useState(false);
  const [apagandoLote, setApagandoLote] = useState(false);
  const [modoNoite, setModoNoite] = useState(() => {
    try {
      return localStorage.getItem("validdoc_painel_noite") === "1";
    } catch {
      return false;
    }
  });
  const [aba, setAba] = useState<AbaChave>("como-usar");
  /** Título pré-selecionado ao abrir Personalizado a partir do histórico. */
  const [tituloPersonalizado, setTituloPersonalizado] = useState<string | null>(null);
  const nomesOperadores = useNomesOperadores();
  // Área de operadores guarda credenciais bancárias: só o dono do sistema enxerga.
  const podeVerOperadores = email.trim().toLowerCase() === DONO_OPERADORES;
  const [acessosPendentes, setAcessosPendentes] = useState(0);
  const [aguardandoAtendimento, setAguardandoAtendimento] = useState(0);
  const [filaChat, setFilaChat] = useState(0);
  const somChat = useRef({ fila: -1, naoLidas: -1 });
  useEffect(() => {
    const verificar = () =>
      listarConversas({ data: {} })
        .then((cs) => {
          const fila = cs.filter((c) => c.aguardando).length;
          const naoLidas = cs.reduce((a, c) => a + c.nao_lidas, 0);
          const ant = somChat.current;
          if (ant.fila >= 0 && fila > ant.fila) notificar("Novo paciente na fila", "Um paciente pediu para falar com um atendente.");
          else if (ant.naoLidas >= 0 && naoLidas > ant.naoLidas) notificar("Nova mensagem no chat", "Um paciente enviou mensagem.");
          somChat.current = { fila, naoLidas };
          setFilaChat(fila);
        })
        .catch(() => {});
    void verificar();
    const id = setInterval(verificar, 3000);
    const aoFocar = () => {
      if (document.visibilityState === "visible") void verificar();
    };
    window.addEventListener("focus", aoFocar);
    document.addEventListener("visibilitychange", aoFocar);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", aoFocar);
      document.removeEventListener("visibilitychange", aoFocar);
    };
  }, []);
  const [permissaoNotificacao, setPermissaoNotificacao] = useState<NotificationPermission | "indisponivel">(
    () => (typeof Notification === "undefined" ? "indisponivel" : Notification.permission),
  );
  const pendentesAnteriores = useRef<number | null>(null);
  const notificacoesRecentes = useRef(new Set<string>());
  const configPublica = useSiteConfig();

  const ehAdmin = papeis.includes("admin");
  const ehOperador = papeis.includes("operador");

  const paginas = Math.max(1, Math.ceil(total / 20));

  useEffect(() => {
    if (!ehAdmin) return;
    void listarAcessos()
      .then((d) => setAcessosPendentes(d.pendentes.length))
      .catch(() => setAcessosPendentes(0));
  }, [ehAdmin, aba]);


  function notificarNovoPedido(paciente?: string, codigo?: string) {
    const chave = codigo || `total-${Date.now()}`;
    if (notificacoesRecentes.current.has(chave)) return;
    notificacoesRecentes.current.add(chave);
    window.setTimeout(() => notificacoesRecentes.current.delete(chave), 60_000);

    const descricao = paciente
      ? `${paciente}${codigo ? ` · código ${codigo}` : ""}`
      : "Uma nova solicitação acabou de chegar.";
    toast.success("Novo pedido recebido", { description: descricao, duration: 8000 });

    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      const notificacao = new Notification("Novo pedido de atestado", {
        body: descricao,
        icon: "/favicon.png",
        tag: codigo ? `atestado-${codigo}` : "novo-atestado",
      });
      notificacao.onclick = () => {
        window.focus();
        setAba("solicitados");
        notificacao.close();
      };
    }
  }

  async function ativarNotificacoes() {
    if (typeof Notification === "undefined") return;
    const permissao = await Notification.requestPermission();
    setPermissaoNotificacao(permissao);
    if (permissao === "granted") toast.success("Notificações ativadas");
    if (permissao === "denied") {
      toast.error("Notificações bloqueadas", {
        description: "Libere as notificações deste site nas configurações do navegador.",
      });
    }
  }

  async function carregar(silencioso = false) {
    if (!silencioso) setCarregando(true);
    try {
      const r = await listarAtestados({
        data: { busca, status: filtro, pagina, tipoDocumento },
      });
      setItens(r.itens as unknown as AtestadoRegistro[]);
      setTotal(r.total);
      setSelecionados([]);
      const novoResumo = await resumoAtestados();
      const fila = await listarAtestados({
        data: { status: "pendente", conferido: false, pagina: 1 },
      });
      const aguardando = fila.total;
      if (
        silencioso &&
        pendentesAnteriores.current !== null &&
        aguardando > pendentesAnteriores.current
      ) {
        notificarNovoPedido();
      }
      pendentesAnteriores.current = aguardando;
      setAguardandoAtendimento(aguardando);
      setResumo(novoResumo);
    } catch (e) {
      const msg = (e as Error).message || "Falha ao carregar o painel.";
      if (!silencioso) {
        setAviso(msg);
        toast.error(msg);
      }
    }
    if (!silencioso) setCarregando(false);
  }

  useEffect(() => {
    void carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagina, filtro, tipoDocumento, aba]);

  // Atualização automática: realtime + polling + retorno de foco
  useEffect(() => {
    const atualizar = () => void carregar(true);

    const canal = supabase
      .channel("atestados-admin")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "atestados" },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const novo = payload.new as Partial<AtestadoRegistro>;
            notificarNovoPedido(novo.paciente_nome, novo.codigo);
            if (novo.status === "pendente" && pendentesAnteriores.current !== null) {
              pendentesAnteriores.current += 1;
            }
          }
          atualizar();
        },
      )
      .subscribe();

    const intervalo = window.setInterval(atualizar, 15000);
    const aoFocar = () => {
      if (document.visibilityState === "visible") atualizar();
    };
    window.addEventListener("focus", aoFocar);
    document.addEventListener("visibilitychange", aoFocar);

    return () => {
      void supabase.removeChannel(canal);
      window.clearInterval(intervalo);
      window.removeEventListener("focus", aoFocar);
      document.removeEventListener("visibilitychange", aoFocar);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagina, filtro, busca, tipoDocumento]);


  async function mudarStatus(
    item: AtestadoRegistro,
    status: AtestadoStatus,
    comprovantePdf?: string,
  ) {
    if (status === "validado") {
      setValidando(item);
      return;
    }
    await definirStatus({
      data: {
        id: item.id,
        status,
        ...(comprovantePdf ? { comprovantePdf } : {}),
      },
    });
    setAviso(`Atestado ${item.codigo} agora está ${STATUS_LABEL[status].toLowerCase()}.`);
    void carregar();
  }

  async function remover(item: AtestadoRegistro) {
    if (!confirm(`Excluir definitivamente o atestado ${item.codigo}?`)) return;
    try {
      await excluirAtestado({ data: { id: item.id } });
      toast.success(`Documento ${item.codigo} excluído.`);
      void carregar();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  const idsPagina = useMemo(() => itens.map((i) => i.id).filter(Boolean), [itens]);
  const todosSelecionados =
    idsPagina.length > 0 && idsPagina.every((id) => selecionados.includes(id));
  const algunsSelecionados = idsPagina.some((id) => selecionados.includes(id));

  function alternarSelecao(id: string) {
    if (!id) return;
    setSelecionados((antes) =>
      antes.includes(id) ? antes.filter((x) => x !== id) : [...antes, id],
    );
  }

  function selecionarTodosPagina() {
    setSelecionados([...idsPagina]);
  }

  function selecionarPendentesPagina() {
    setSelecionados(
      itens.filter((i) => i.status === "pendente" && i.id).map((i) => i.id),
    );
  }

  function limparSelecao() {
    setSelecionados([]);
  }

  function alternarTodosPagina() {
    if (todosSelecionados) limparSelecao();
    else selecionarTodosPagina();
  }

  async function apagarSelecionados() {
    const ids = [...selecionados];
    if (!ids.length) return;
    setApagandoLote(true);
    try {
      const r = await excluirAtestadosLote({ data: { ids } });
      toast.success(
        r.apagados === 1
          ? "1 documento excluído."
          : `${r.apagados} documentos excluídos.`,
      );
      setConfirmApagarLote(false);
      setSelecionados([]);
      void carregar();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setApagandoLote(false);
    }
  }

  async function alternarConferido(item: AtestadoRegistro) {
    await marcarConferido({ data: { id: item.id, conferido: !item.conferido } });
    setAviso(
      item.conferido
        ? `Conferência do atestado ${item.codigo} desfeita.`
        : `Atestado ${item.codigo} conferido e removido de Solicitados.`,
    );
    void carregar();
  }

  async function trocarAba(chave: AbaChave, tituloPers?: string | null) {
    // 2FA só nestas abas sensíveis — o restante do painel (médico) fica livre.
    // Ana Clara é isenta do autenticador.
    if (
      (chave === "integracoes" || chave === "avisos") &&
      aba !== chave &&
      !emailIsento2fa(email)
    ) {
      try {
        const codigo = await pedirCodigo2fa(
          chave === "integracoes" ? "Abrir Integrações" : "Abrir Avisos",
        );
        await confirmarCodigoAcao({ data: { codigo } });
      } catch (e) {
        window.alert((e as Error).message);
        return;
      }
    }
    const meta = abaHistoricoPorChave(chave);
    if (meta) {
      setPagina(1);
      setTipoDocumento(meta.tipo);
    }
    if (chave === "personalizado") {
      setTituloPersonalizado(tituloPers ?? null);
    }
    setAba(chave);

    // PDF PREVIA00 da Ana Clara nunca entrou no banco — recria ao abrir a aba.
    if (chave === "hist-exame") {
      void recriarPedidoAnaClara({})
        .then((r) => {
          if (r.criado) {
            toast.success(`Pedido de exame Ana Clara recriado: ${r.codigo}`);
            void carregar();
          } else {
            setAviso(`Pedido Ana Clara já no histórico: ${r.codigo}`);
          }
        })
        .catch((e) => toast.error((e as Error).message));
    }
  }

  const metaHistorico = abaHistoricoPorChave(aba);
  const mostrandoHistorico = ehAbaHistorico(aba);

  function alternarModoNoite() {
    setModoNoite((antes) => {
      const prox = !antes;
      try {
        localStorage.setItem("validdoc_painel_noite", prox ? "1" : "0");
      } catch {
        /* ignore */
      }
      return prox;
    });
  }

  return (
    <div className={`min-h-screen bg-[#e8f5f1] ${modoNoite ? "painel-noite" : ""}`}>
      <header className="bg-gradient-to-br from-[#0f766e] to-[#115e59] text-white shadow-md">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-3">
            <div className="grid size-11 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/25">
              <ShieldCheck className="size-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-teal-100/90">
                MedVitta · CRM
              </p>
              <p className="text-base font-bold leading-tight">Painel da equipe</p>
              <p className="truncate text-[11px] text-teal-100/80">
                {email} · {papeis.join(", ") || "sem papel"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={alternarModoNoite}
              title={modoNoite ? "Voltar ao modo claro" : "Modo noturno (azul escuro, mais suave pra vista)"}
              aria-pressed={modoNoite}
              className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-2 text-sm font-semibold ring-1 ring-white/20 hover:bg-white/15"
            >
              {modoNoite ? <Sun className="size-4" /> : <Moon className="size-4" />}
              <span className="hidden sm:inline">{modoNoite ? "Modo claro" : "Modo noturno"}</span>
            </button>
            {permissaoNotificacao !== "indisponivel" && permissaoNotificacao !== "granted" && (
              <button
                onClick={() => void ativarNotificacoes()}
                title="Ativar alertas de novos pedidos"
                className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold ring-1 ring-white/20 hover:bg-white/15"
              >
                <Bell className="size-4" /> Notificações
              </button>
            )}
            <button
              onClick={onSair}
              className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-teal-800"
            >
              <LogOut className="size-4" /> Sair
            </button>
          </div>
        </div>
      </header>

      <Janela2fa />
      <main
        className={`mx-auto px-4 sm:px-5 ${aba === "chat" ? "max-w-[1600px] py-3" : "max-w-[1200px] py-5"}`}
      >
        {aba !== "chat" && (
        <div className="grid gap-3 sm:grid-cols-4">
          <Cartao titulo="Solicitações hoje" valor={String(resumo.total)} />
          <Cartao titulo="Pendentes hoje" valor={String(resumo.pendentes)} />
          <Cartao titulo="Validados hoje" valor={String(resumo.validados)} />
          <Cartao titulo="Faturamento hoje" valor={moeda(resumo.faturamento)} />
        </div>
        )}

        <div
          className={`flex gap-1.5 overflow-x-auto pb-1 ${aba === "chat" ? "mt-2" : "mt-5"}`}
          style={{ scrollbarWidth: "thin" }}
        >
          {ABAS.filter(
            ({ chave }) =>
              (!ABAS_DONO.includes(chave) || podeVerOperadores) &&
              (chave !== "operadores" || podeVerOperadores || ehOperador) &&
              (chave !== "avisos" || ehAdmin) &&
              (chave !== "cupons" || ehAdmin) &&
              (chave !== "marketing" || ehAdmin),
          ).map(({ chave, rotulo }) => (
            <button
              key={chave}
              onClick={() => void trocarAba(chave)}
              className={`painel-aba inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                aba === chave
                  ? "bg-teal-700 text-white shadow-sm"
                  : "border border-teal-900/10 bg-white text-slate-500 hover:text-teal-800"
              }`}
            >
              {rotulo}
              {chave === "solicitados" && aguardandoAtendimento > 0 && (
                <span className="inline-flex min-w-5 animate-pulse items-center justify-center rounded-full bg-red-600 px-1.5 py-0.5 text-[11px] font-bold text-white">
                  {aguardandoAtendimento}
                </span>
              )}
              {chave === "chat" && filaChat > 0 && (
                <span className="inline-flex min-w-5 animate-pulse items-center justify-center rounded-full bg-red-600 px-1.5 py-0.5 text-[11px] font-bold text-white">
                  {filaChat}
                </span>
              )}
              {chave === "acessos" && acessosPendentes > 0 && (
                <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[11px] text-white">
                  {acessosPendentes}
                </span>
              )}
            </button>
          ))}
        </div>


        {aba === "solicitados" && (
          <Solicitados
            key={tickPendentes}
            onPrevia={setPrevia}
            onEditar={setEditando}
            onValidar={setValidando}
            onMudou={() => void carregar()}
          />
        )}
        {aba === "pagaram" && <PagaramComprovantePainel key={tickPendentes} />}
        {aba === "clarity" && podeVerOperadores && <ClarityPainel />}
        {aba === "integracoes" && <Integracoes />}
        {aba === "logs" && podeVerOperadores && <LogsPainel ehAdmin={ehAdmin} />}
        {aba === "informacoes" && <InformacoesPainel ehAdmin={ehAdmin} />}
        {aba === "site" && podeVerOperadores && <ConteudoSite ehAdmin={ehAdmin} />}
        {aba === "personalizavel" && podeVerOperadores && <ModelosPainel ehAdmin={ehAdmin} />}
        {aba === "atestado-rj" && <AtestadoRjPainel />}
        {aba === "personalizado" && (
          <AtestadoPersonalizadoPainel tituloInicial={tituloPersonalizado} />
        )}
        {aba === "encaminhamentos" && <EncaminhamentosPainel />}
        {aba === "operadores" && (podeVerOperadores || ehOperador) && (
          <OperadoresPainel restrito={!podeVerOperadores} />
        )}
        {aba === "como-usar" && <ComoUsarPainel ehAdmin={ehAdmin} />}
        {aba === "chat" && <ChatEquipe />}
        {aba === "avisos" && ehAdmin && <AvisosCrmPainel />}
        {aba === "cupons" && ehAdmin && <CuponsPainel />}
        {aba === "marketing" && ehAdmin && <MarketingPainel />}
        {aba === "saques" && ehAdmin && podeVerOperadores && <SaquesPainel />}
        {aba === "acessos" && ehAdmin && podeVerOperadores && <Acessos />}

        <div
          className={`mt-6 rounded-2xl bg-background p-5 shadow-sm ${mostrandoHistorico ? "" : "hidden"}`}
        >

          <div className="flex flex-wrap items-center gap-3">
            <div className="mr-auto">
              <h2 className="text-lg font-bold">
                {metaHistorico?.tituloPainel ?? "Histórico de documentos"}
              </h2>
              <p className="text-xs text-muted-foreground">
                Validar (com PDF), Prévia, Copiar, Conferir, Imprimir, Editar, Comprovante,
                Excluir. Marque os checkboxes para apagar em lote.
              </p>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setPagina(1);
                void carregar();
              }}
              className="flex items-center gap-2 rounded-full border border-border px-3 py-2"
            >
              <Search className="size-4 text-muted-foreground" />
              <input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="código, nome, telefone ou CPF"
                className="w-56 bg-transparent text-sm outline-none"
              />
            </form>
            <select
              value={filtro}
              onChange={(e) => {
                setPagina(1);
                setFiltro(e.target.value);
              }}
              className="rounded-full border border-border bg-background px-4 py-2 text-sm"
            >
              <option value="">Todos os status</option>
              {Object.entries(STATUS_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <button
              onClick={() => void carregar()}
              className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm"
            >
              <RefreshCw className={`size-4 ${carregando ? "animate-spin" : ""}`} /> Atualizar
            </button>
            {aba === "hist-exame" && (
              <button
                type="button"
                onClick={() =>
                  void recriarPedidoAnaClara({})
                    .then((r) => {
                      toast.success(
                        r.criado
                          ? `Pedido Ana Clara criado: ${r.codigo}`
                          : `Já existia: ${r.codigo}`,
                      );
                      setBusca("Ana Clara");
                      setPagina(1);
                      void carregar();
                    })
                    .catch((e) => toast.error((e as Error).message))
                }
                className="inline-flex items-center gap-2 rounded-full border border-amber-500/50 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-900"
              >
                Recriar Ana Clara (PDF)
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                const tit = metaHistorico?.tituloPersonalizado;
                if (tit) {
                  void trocarAba("personalizado", tit);
                  return;
                }
                setCriando(true);
              }}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
            >
              <Plus className="size-4" /> {metaHistorico?.botaoNovo ?? "Novo atestado"}
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-teal-900/10 bg-teal-50/70 px-3 py-2">
            <button
              type="button"
              onClick={selecionarTodosPagina}
              disabled={!itens.length}
              className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-4 py-2 text-sm font-semibold disabled:opacity-40"
            >
              Selecionar todos
            </button>
            <button
              type="button"
              onClick={selecionarPendentesPagina}
              disabled={!itens.some((i) => i.status === "pendente")}
              className="inline-flex items-center gap-2 rounded-full border border-amber-500/40 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-900 disabled:opacity-40"
            >
              Selecionar pendentes
            </button>
            {selecionados.length > 0 ? (
              <>
                <button
                  type="button"
                  onClick={limparSelecao}
                  className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-4 py-2 text-sm"
                >
                  Limpar ({selecionados.length})
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmApagarLote(true)}
                  className="inline-flex items-center gap-2 rounded-full bg-destructive px-4 py-2 text-sm font-semibold text-destructive-foreground"
                >
                  <Trash2 className="size-4" /> Apagar ({selecionados.length})
                </button>
              </>
            ) : (
              <span className="text-xs text-muted-foreground">
                Use os checkboxes da 1ª coluna para marcar.
              </span>
            )}
          </div>

          {aviso && (
            <p className="mt-4 rounded-xl bg-destructive/10 px-4 py-2 text-xs text-destructive">{aviso}</p>
          )}

          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead>
                <tr className="text-[10px] font-bold tracking-widest text-muted-foreground">
                  <th className="w-12 px-2 py-2">
                    <input
                      type="checkbox"
                      checked={todosSelecionados}
                      ref={(el) => {
                        if (el) el.indeterminate = algunsSelecionados && !todosSelecionados;
                      }}
                      onChange={alternarTodosPagina}
                      aria-label="Selecionar todos desta página"
                      className="size-4 cursor-pointer accent-teal-700"
                    />
                  </th>
                  <th className="px-3 py-2">CÓDIGO</th>
                  <th className="px-3 py-2">PACIENTE</th>
                  <th className="px-3 py-2">TELEFONE</th>
                  <th className="px-3 py-2">TIPO / CONDIÇÃO</th>
                  <th className="px-3 py-2">DIAS</th>
                  <th className="px-3 py-2">STATUS</th>
                  <th className="px-3 py-2 text-right">AÇÕES</th>
                </tr>
              </thead>
              <tbody>
                {itens.map((item) => {
                  const tipo = rotuloTipoCondicao(item);
                  const marcado = selecionados.includes(item.id);
                  return (
                  <tr
                    key={item.id}
                    className={`border-t border-border align-top ${marcado ? "bg-primary/5" : ""}`}
                  >
                    <td className="px-2 py-3">
                      <input
                        type="checkbox"
                        checked={marcado}
                        onChange={() => alternarSelecao(item.id)}
                        aria-label={`Selecionar ${item.codigo}`}
                        className="size-4 cursor-pointer accent-teal-700"
                      />
                    </td>
                    <td className="px-3 py-3 font-mono text-xs font-semibold">
                      {item.codigo}
                      {item.operador_codigo ? (
                        <span className="mt-1 block w-fit rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold uppercase text-primary">
                          {item.regiao ?? ""} · {nomesOperadores[item.operador_codigo] ?? item.operador_codigo}
                        </span>
                      ) : (
                        <span className="mt-1 block w-fit rounded bg-destructive/15 px-1.5 py-0.5 text-[10px] font-bold text-destructive">
                          Sem responsável
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      {item.paciente_nome}
                      <span className="block text-[11px] text-muted-foreground">
                        {formatarDataHora(item.created_at)}
                      </span>
                    </td>
                    <td className="px-3 py-3">{formatarTelefone(item.telefone)}</td>
                    <td className="px-3 py-3">
                      <span className="block text-sm font-medium leading-snug">{tipo.principal}</span>
                      {tipo.secundario ? (
                        <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">
                          {tipo.secundario}
                        </span>
                      ) : null}
                      {tipo.personalizado ? (
                        <span className="mt-1 inline-block rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-bold text-violet-800">
                          Personalizado
                        </span>
                      ) : null}
                    </td>
                    <td className="px-3 py-3">{item.dias}</td>
                    <td className="px-3 py-3">
                      <span
                        className={`rounded-full px-3 py-1 text-[11px] font-semibold ${STATUS_CORES[item.status]}`}
                      >
                        {STATUS_LABEL[item.status]}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap items-center justify-end gap-1">
                        {item.status !== "validado" ? (
                          <Acao
                            titulo="Validar"
                            onClick={() => void mudarStatus(item, "validado")}
                            icone={<Check className="size-3.5" />}
                            destaque
                          />
                        ) : (
                          <Acao
                            titulo="Invalidar"
                            onClick={() => void mudarStatus(item, "pendente")}
                            icone={<X className="size-3.5" />}
                          />
                        )}
                        <Acao
                          titulo="Prévia"
                          onClick={() => {
                            setCopiarAoAbrir(false);
                            setPrevia(item);
                          }}
                          icone={<Eye className="size-3.5" />}
                        />
                        <Acao
                          titulo="Copiar prévia"
                          onClick={() => {
                            setCopiarAoAbrir(true);
                            setPrevia(item);
                          }}
                          icone={<Copy className="size-3.5" />}
                        />
                        <Acao
                          titulo={item.conferido ? "Conferido" : "Conferir"}
                          onClick={() => void alternarConferido(item)}
                          icone={<ClipboardCheck className="size-3.5" />}
                        />

                        <Acao
                          titulo="Imprimir"
                          onClick={() => {
                            setPrevia(item);
                            setTimeout(() => window.print(), 400);
                          }}
                          icone={<Download className="size-3.5" />}
                        />
                        <Acao
                          titulo="Editar"
                          onClick={() => setEditando(item)}
                          icone={<Pencil className="size-3.5" />}
                        />
                        {temComprovantePdf(item) ? (
                          <Acao
                            titulo="Visualizar comprovante"
                            onClick={() =>
                              abrirComprovantePdf(
                                extrairComprovantePdf(item) || item.comprovante_pagamento,
                              )
                            }
                            icone={<FileText className="size-3.5" />}
                            destaque
                          />
                        ) : null}
                        <Acao
                          titulo="Ver dados"
                          onClick={() => setVerDados(item)}
                          icone={<IdCard className="size-3.5" />}
                        />
                        <Acao
                          titulo="Excluir"
                          onClick={() => void remover(item)}
                          icone={<Trash2 className="size-3.5" />}
                        />
                      </div>
                    </td>
                  </tr>
                  );
                })}
                {!itens.length && (
                  <tr>
                    <td colSpan={8} className="px-3 py-10 text-center text-muted-foreground">
                      Nenhum documento encontrado neste filtro.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <AlertDialog open={confirmApagarLote} onOpenChange={setConfirmApagarLote}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Deseja mesmo apagar?</AlertDialogTitle>
                <AlertDialogDescription>
                  {selecionados.length === 1
                    ? "1 documento selecionado será excluído definitivamente. Essa ação não pode ser desfeita."
                    : `${selecionados.length} documentos selecionados serão excluídos definitivamente. Essa ação não pode ser desfeita.`}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={apagandoLote}>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  disabled={apagandoLote}
                  onClick={(e) => {
                    e.preventDefault();
                    void apagarSelecionados();
                  }}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  {apagandoLote ? "Apagando…" : "Sim, apagar"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <div className="mt-5 flex items-center justify-between text-sm">
            <span className="text-muted-foreground">
              {total} registro{total === 1 ? "" : "s"} · página {pagina} de {paginas}
            </span>
            <div className="flex gap-2">
              <button
                disabled={pagina <= 1}
                onClick={() => setPagina((p) => p - 1)}
                className="rounded-full border border-border px-4 py-2 disabled:opacity-40"
              >
                Anterior
              </button>
              <button
                disabled={pagina >= paginas}
                onClick={() => setPagina((p) => p + 1)}
                className="rounded-full border border-border px-4 py-2 disabled:opacity-40"
              >
                Próxima
              </button>
            </div>
          </div>
        </div>
      </main>

      {previa && (
        <Modal onFechar={() => setPrevia(null)} titulo={`Atestado ${previa.codigo}`}>
          <PreviaAtestado
            key={`${previa.id}-${previaEpoch}`}
            copiarAoAbrir={copiarAoAbrir}
            previa={previa.status !== "validado"}
            validado={previa.status === "validado"}
            {...(modeloPrevia ? { modelo: modeloPrevia } : {})}

            acoes={
              <>
                {temComprovantePdf(previa) ? (
                  <button
                    type="button"
                    onClick={() =>
                      abrirComprovantePdf(
                        extrairComprovantePdf(previa) || previa.comprovante_pagamento,
                      )
                    }
                    className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold"
                  >
                    <FileText className="size-4" /> Visualizar comprovante
                  </button>
                ) : null}
                {previa.status === "validado" ? (
                  <button
                    type="button"
                    onClick={() => {
                      void mudarStatus(previa, "pendente");
                      setPrevia({ ...previa, status: "pendente" });
                    }}
                    className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold"
                  >
                    <X className="size-4" /> Revogar validação
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setValidando(previa)}
                    className="inline-flex items-center gap-2 rounded-full bg-gold px-4 py-2 text-sm font-semibold text-deep"
                  >
                    <ShieldCheck className="size-4" /> Validar documento
                  </button>
                )}
              </>
            }
            dados={{
              codigo: previa.codigo,
              pacienteNome: previa.paciente_nome,
              cpf: previa.cpf ?? undefined,
              nascimento: previa.nascimento ?? null,
              endereco: previa.endereco ?? null,
              cep: previa.cep ?? null,
              cidade: previa.cidade ?? undefined,
              estado: previa.estado ?? undefined,
              hospital: previa.hospital ?? undefined,
              dias: previa.dias,
              inicio: previa.inicio_sintomas ?? "",
              cid: previa.cid,

              medicoNome: previa.medico_nome,
              medicoCrm: previa.medico_crm,
              medicoUf: previa.medico_uf,
              dataEmissao: previa.data_emissao,
              emitidoEm: previa.emitido_em ?? null,
              textoCorpo: previa.texto_corpo ?? null,
              tituloDocumento: previa.problema ?? modeloPrevia?.titulo ?? null,
              tipoAssinatura: ehAssinaturaFisica(previa.extras) ? "fisica" : "digital",
              corPapel: lerCorPapel(previa.extras),
              acompanhadoNome: lerAcompanhadoExtras(previa.extras).nome || null,
              acompanhadoCpf: lerAcompanhadoExtras(previa.extras).cpf || null,
            }}
          />
        </Modal>
      )}

      {verDados && (
        <Modal onFechar={() => setVerDados(null)} titulo={`Dados · ${verDados.codigo}`}>
          <ModalDadosPaciente item={verDados} />
        </Modal>
      )}

      {validando && (
        <ModalValidarComComprovante
          item={validando}
          onFechar={() => setValidando(null)}
          onValidado={(atualizado) => {
            setValidando(null);
            setTickPendentes((n) => n + 1);
            setAviso(`Atestado ${atualizado.codigo} validado com comprovante.`);
            if (previa?.id === atualizado.id) setPrevia(atualizado);
            void carregar();
          }}
        />
      )}

      {editando && (
        <Modal onFechar={() => setEditando(null)} titulo={`Editar ${editando.codigo}`}>
          <Editor
            key={editando.id}
            item={editando}
            onSalvo={(atualizado) => {
              setEditando(null);
              // Pendentes tem lista própria — remonta pra não abrir prévia com item velho.
              setTickPendentes((n) => n + 1);
              setPreviaEpoch((n) => n + 1);
              if (atualizado) {
                setItens((lista) =>
                  lista.map((i) => (i.id === atualizado.id ? atualizado : i)),
                );
                if (previa?.id === atualizado.id) setPrevia(atualizado);
                if (verDados?.id === atualizado.id) setVerDados(atualizado);
              }
              void carregar();
            }}
          />
        </Modal>
      )}

      {criando && (
        <Modal onFechar={() => setCriando(false)} titulo="Criar atestado do zero">
          <NovoAtestado
            onCriado={() => {
              setCriando(false);
              void carregar();
            }}
          />
        </Modal>
      )}

    </div>
  );
}

function Cartao({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div className="rounded-2xl border border-teal-900/5 bg-white p-4 shadow-sm sm:p-5">
      <p className="text-[10px] font-bold tracking-widest text-slate-400">
        {titulo.toUpperCase()}
      </p>
      <p className="mt-1.5 text-2xl font-extrabold text-teal-700">{valor}</p>
    </div>
  );
}

function Acao({
  titulo,
  onClick,
  icone,
  destaque,
}: {
  titulo: string;
  onClick: () => void;
  icone: React.ReactNode;
  destaque?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      title={titulo}
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
        destaque
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border text-foreground hover:bg-surface"
      }`}
    >
      {icone}
      {titulo}
    </button>
  );
}

function Modal({
  titulo,
  children,
  onFechar,
}: {
  titulo: string;
  children: React.ReactNode;
  onFechar: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-foreground/40 p-4">
      <div className="my-8 w-full max-w-2xl rounded-2xl bg-background p-6 shadow-lg">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold">{titulo}</h3>
          <button onClick={onFechar} className="rounded-full border border-border p-1.5">
            <X className="size-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function LinhaDadoCopiavel({ rotulo, valor }: { rotulo: string; valor: string }) {
  const [ok, setOk] = useState(false);
  const texto = valor.trim() || "—";
  return (
    <div className="flex items-start gap-2 rounded-xl border border-border bg-muted/30 px-3 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{rotulo}</p>
        <p className="mt-0.5 break-all text-sm font-semibold text-foreground">{texto}</p>
      </div>
      {texto !== "—" && (
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard.writeText(texto).then(() => {
              setOk(true);
              window.setTimeout(() => setOk(false), 1200);
            });
          }}
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border px-2.5 py-1 text-[11px] font-semibold hover:bg-background"
        >
          <Copy className="size-3" />
          {ok ? "Copiado" : "Copiar"}
        </button>
      )}
    </div>
  );
}

function ModalDadosPaciente({ item }: { item: AtestadoRegistro }) {
  const campos: { rotulo: string; valor: string }[] = [
    { rotulo: "Código", valor: item.codigo },
    { rotulo: "Nome", valor: item.paciente_nome },
    { rotulo: "CPF", valor: formatarCpf(item.cpf ?? "") },
    { rotulo: "Telefone", valor: formatarTelefone(item.telefone) },
    { rotulo: "E-mail", valor: item.email ?? "" },
    { rotulo: "Nascimento", valor: formatarData(item.nascimento) },
    { rotulo: "CEP", valor: item.cep ?? "" },
    { rotulo: "Endereço", valor: item.endereco ?? "" },
    { rotulo: "Cidade / UF", valor: [item.cidade, item.estado].filter(Boolean).join(" / ") },
    { rotulo: "Condição / tipo", valor: item.problema ?? "" },
    { rotulo: "Dias", valor: String(item.dias ?? "") },
    { rotulo: "CID", valor: item.cid ?? "" },
    { rotulo: "Hospital", valor: item.hospital ?? "" },
    { rotulo: "Valor", valor: moeda(Number(item.valor ?? 0)) },
  ];
  const bloco = campos
    .filter((c) => c.valor && c.valor !== "—")
    .map((c) => `${c.rotulo}: ${c.valor}`)
    .join("\n");

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        Toque em Copiar em cada campo, ou copie tudo de uma vez.
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {campos.map((c) => (
          <LinhaDadoCopiavel key={c.rotulo} rotulo={c.rotulo} valor={c.valor} />
        ))}
      </div>
      <button
        type="button"
        onClick={() => void navigator.clipboard.writeText(bloco)}
        className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"
      >
        <Copy className="size-4" /> Copiar todos os dados
      </button>
    </div>
  );
}

const CAMPOS_EDITAVEIS: { chave: keyof AtestadoRegistro; label: string; tipo?: string }[] = [
  { chave: "paciente_nome", label: "Nome do paciente" },
  { chave: "cpf", label: "CPF" },
  { chave: "nascimento", label: "Nascimento", tipo: "date" },
  { chave: "cep", label: "CEP" },
  { chave: "telefone", label: "Telefone" },
  { chave: "email", label: "E-mail" },
  { chave: "cidade", label: "Cidade" },
  { chave: "estado", label: "Estado" },
  { chave: "problema", label: "Condição" },
  { chave: "dias", label: "Dias", tipo: "number" },
  { chave: "inicio_sintomas", label: "Início dos sintomas", tipo: "date" },
  { chave: "hospital", label: "Instituição" },
  { chave: "endereco", label: "Endereço do hospital" },
  { chave: "cid", label: "CID-10" },
  { chave: "medico_nome", label: "Médico" },
  { chave: "medico_crm", label: "CRM" },
  { chave: "medico_uf", label: "UF do CRM" },
  { chave: "data_emissao", label: "Data de emissão", tipo: "date" },
  { chave: "emitido_em", label: "Emissão (data e horário)", tipo: "datetime-local" },
  { chave: "valor", label: "Valor (R$)", tipo: "number" },
];

function NovoAtestado({ onCriado }: { onCriado: () => void }) {
  const hoje = diaBrasilIso(new Date());
  const [form, setForm] = useState<Record<string, string>>({
    paciente_nome: "",
    telefone: "",
    cpf: "",
    email: "",
    nascimento: "",
    endereco: "",
    cidade: "",
    estado: "SP",
    hospital: "",
    problema: "",
    cid: "",
    inicio_sintomas: hoje,
    emitido_em: paraInputDataHora(new Date().toISOString()),
    dias: "1",
    valor: "0",
    medico_nome: MODELO_PADRAO.medico_nome,
    medico_crm: MODELO_PADRAO.medico_crm,
    medico_uf: MODELO_PADRAO.medico_uf,
    texto_corpo: MODELO_PADRAO.texto_corpo,
    texto_local: MODELO_PADRAO.texto_local,
    nota_rodape: MODELO_PADRAO.nota_rodape,
  });
  const [msg, setMsg] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [termo, setTermo] = useState("");
  const [buscando, setBuscando] = useState(false);
  const [resultados, setResultados] = useState<PacienteEncontrado[]>([]);
  const buscaTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function buscarPaciente(texto = termo) {
    const t = texto.trim();
    if (t.length < 3) {
      setResultados([]);
      return;
    }
    setBuscando(true);
    try {
      setResultados(await buscarPacientes({ data: { termo: t } }));
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBuscando(false);
    }
  }

  function onTermoPaciente(v: string) {
    const digitos = v.replace(/\D/g, "");
    const pareceCpf = digitos.length >= 3 && digitos.length <= 11 && !/[a-zA-Z@]/.test(v);
    const exibir = pareceCpf ? formatarCpf(digitos) : v;
    setTermo(exibir);
    if (buscaTimer.current) clearTimeout(buscaTimer.current);
    buscaTimer.current = setTimeout(() => {
      if (pareceCpf && digitos.length >= 6) void buscarPaciente(digitos);
      else if (!pareceCpf && exibir.trim().length >= 3) void buscarPaciente(exibir);
    }, 350);
  }

  function selecionarPaciente(c: PacienteEncontrado) {
    setResultados([]);
    setTermo(c.cpf ? formatarCpf(c.cpf) : c.nome || c.email);
    setForm((f) => ({
      ...f,
      paciente_nome: c.nome || f["paciente_nome"] || "",
      cpf: c.cpf ? formatarCpf(c.cpf) : f["cpf"] || "",
      telefone: c.telefone ? formatarTelefone(c.telefone) : f["telefone"] || "",
      email: c.email || f["email"] || "",
      nascimento: c.nascimento?.slice(0, 10) || f["nascimento"] || "",
      cidade: c.cidade || f["cidade"] || "",
      estado: (c.estado || f["estado"] || "SP").slice(0, 2).toUpperCase(),
      endereco: c.endereco || f["endereco"] || "",
      cep: c.cep ? formatarCep(c.cep) : f["cep"] || "",
    }));
  }

  const campo = (chave: string, rotulo: string, tipo = "text", span?: boolean) => (
    <label key={chave} className={`block text-xs font-semibold${span ? " sm:col-span-2" : ""}`}>
      {rotulo}
      <input
        type={tipo}
        value={form[chave] ?? ""}
        onChange={(e) => {
          const bruto = e.target.value;
          const valor =
            chave === "cpf"
              ? formatarCpf(bruto)
              : chave === "telefone"
                ? formatarTelefone(bruto)
                : bruto;
          setForm((f) => ({ ...f, [chave]: valor }));
        }}
        className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm font-normal outline-none focus:border-primary"
      />
    </label>
  );

  async function criar(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    if (!form["paciente_nome"]?.trim() || !form["telefone"]?.trim()) {
      setMsg("Informe pelo menos nome e telefone.");
      return;
    }
    setSalvando(true);
    try {
      await criarAtestado({
        data: {
          paciente_nome: form["paciente_nome"] ?? "",
          telefone: form["telefone"] ?? "",
          cpf: form["cpf"] ?? "",
          email: form["email"] ?? "",
          nascimento: form["nascimento"] ?? "",
          endereco: form["endereco"] ?? "",
          cidade: form["cidade"] ?? "",
          estado: form["estado"] ?? "",
          hospital: form["hospital"] ?? "",
          problema: form["problema"] ?? "",
          cid: form["cid"] ?? "",
          inicio_sintomas: form["inicio_sintomas"] ?? "",
          emitido_em: form["emitido_em"] ?? "",
          dias: Number(form["dias"]) || 1,
          valor: Number(form["valor"]) || 0,
          // Novo atestado = assinatura digital: sempre Verônica (sem seleção por UF).
          medico_nome: MEDICO_PADRAO.medico_nome,
          medico_crm: MEDICO_PADRAO.medico_crm,
          medico_uf: MEDICO_PADRAO.medico_uf,
          texto_corpo: form["texto_corpo"] ?? "",
          texto_local: form["texto_local"] ?? "",
          nota_rodape: form["nota_rodape"] ?? "",
        },
      });
      onCriado();
    } catch (err) {
      setMsg((err as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <form onSubmit={criar} className="space-y-4">
      <div className="space-y-2">
        <p className="text-xs font-semibold">Buscar paciente já cadastrado</p>
        <p className="text-[11px] text-muted-foreground">
          Digite nome ou CPF. Se já existir documento validado no sistema, os dados são
          preenchidos. Se não achar, preencha do zero abaixo.
        </p>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={termo}
              onChange={(e) => onTermoPaciente(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), void buscarPaciente())}
              placeholder="Buscar por nome ou CPF…"
              className="w-full rounded-xl border border-border bg-background py-2.5 pl-10 pr-3 text-sm outline-none focus:border-primary"
            />
          </div>
          <button
            type="button"
            onClick={() => void buscarPaciente()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground"
          >
            {buscando ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
            Buscar
          </button>
        </div>
        {resultados.length > 0 && (
          <ul className="max-h-44 divide-y divide-border overflow-y-auto rounded-xl border border-border">
            {resultados.map((r) => (
              <li key={r.key}>
                <button
                  type="button"
                  onClick={() => selecionarPaciente(r)}
                  className="w-full px-3 py-2.5 text-left text-sm hover:bg-surface"
                >
                  <span className="font-semibold">{r.nome || "(sem nome)"}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {r.cpf ? `CPF ${formatarCpf(r.cpf)}` : "Sem CPF"}
                    {r.telefone ? ` · ${formatarTelefone(r.telefone)}` : ""}
                    {r.cidade ? ` · ${r.cidade}${r.estado ? `/${r.estado}` : ""}` : ""}
                    {r.docs > 0 ? ` · ${r.docs} doc(s)` : ""}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {campo("paciente_nome", "Nome do paciente *")}
        {campo("telefone", "Telefone *")}
        {campo("cpf", "CPF")}
        {campo("email", "E-mail", "email")}
        {campo("nascimento", "Nascimento", "date")}
        <label className="block text-xs font-semibold sm:col-span-2">
          Endereço do hospital
          <span className="ml-1 font-normal text-muted-foreground">(opcional — aparece no documento)</span>
          <input
            value={form["endereco"] ?? ""}
            onChange={(e) => setForm((f) => ({ ...f, endereco: e.target.value }))}
            placeholder="Ex.: Rua Maestro Cardim, 407 – Bela Vista, São Paulo – SP"
            className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm font-normal outline-none focus:border-primary"
          />
        </label>
        <label className="block text-xs font-semibold">
          UF
          <CampoUf
            value={form["estado"] ?? ""}
            onChange={(uf) => setForm((f) => ({ ...f, estado: uf, cidade: "" }))}
          />
        </label>
        <label className="block text-xs font-semibold">
          Cidade
          <CampoCidade
            uf={form["estado"] ?? ""}
            value={form["cidade"] ?? ""}
            onChange={(cidade) => setForm((f) => ({ ...f, cidade }))}
          />
        </label>
        <div className="space-y-2 sm:col-span-2">
          <label className="block text-xs font-semibold">
            Instituição (lista / logo)
            <select
              value={
                form["hospital"]?.trim() &&
                HOSPITAIS.some((h) => h.nome === form["hospital"]?.trim() || h.rotulo === form["hospital"]?.trim())
                  ? HOSPITAIS.find(
                      (h) =>
                        h.nome === form["hospital"]?.trim() || h.rotulo === form["hospital"]?.trim(),
                    )?.nome ?? ""
                  : form["hospital"]?.trim()
                    ? "__outro__"
                    : ""
              }
              onChange={(e) => {
                const v = e.target.value;
                if (v === "") {
                  setForm((f) => ({ ...f, hospital: "" }));
                  return;
                }
                if (v === "__outro__") {
                  setForm((f) => ({
                    ...f,
                    hospital: f["hospital"]?.trim() || " ",
                  }));
                  return;
                }
                const matriz = HOSPITAIS.find((h) => h.nome === v);
                setForm((f) => ({ ...f, hospital: matriz?.rotulo || v }));
              }}
              className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm font-normal outline-none focus:border-primary"
            >
              <option value="">Nenhuma instituição</option>
              {HOSPITAIS.map((h) => (
                <option key={h.nome} value={h.nome}>
                  {h.nome}
                </option>
              ))}
              <option value="__outro__">Nome personalizado…</option>
            </select>
          </label>
          <label className="block text-xs font-semibold">
            Consultório (texto no documento)
            <span className="ml-1 font-normal text-muted-foreground">
              — edite livremente o que aparece em “Consultório:”
            </span>
            <input
              type="text"
              value={(form["hospital"] ?? "").trim()}
              onChange={(e) => setForm((f) => ({ ...f, hospital: e.target.value }))}
              placeholder="Ex.: Unimed Rio Preto, Unimed Hospital da Criança, UPA Centro…"
              className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm font-normal outline-none focus:border-primary"
            />
          </label>
        </div>
        {campo("problema", "Título / motivo")}
        <label className="block text-xs font-semibold">
          CID-10
          <CampoCid
            value={form["cid"] ?? ""}
            onChange={(cid) => setForm((f) => ({ ...f, cid }))}
          />
        </label>

        {campo("inicio_sintomas", "Início do afastamento", "date")}
        {campo("emitido_em", "Emissão (data e horário)", "datetime-local")}
        {campo("dias", "Dias de afastamento", "number")}
        {campo("valor", "Valor (R$)", "number")}

        <p className="col-span-full rounded-xl border border-border bg-surface/40 px-3 py-2 text-[11px] text-muted-foreground">
          Assinatura digital: médica fixa — {MEDICO_PADRAO.medico_nome} · CRM{" "}
          {MEDICO_PADRAO.medico_crm}/{MEDICO_PADRAO.medico_uf}.
        </p>
      </div>

      <label className="block text-xs font-semibold">
        <span className="flex items-center justify-between gap-3">
          Texto do atestado
          <button
            type="button"
            onClick={() => setForm((f) => ({ ...f, texto_corpo: MODELO_PADRAO.texto_corpo }))}
            className="text-[11px] font-semibold text-primary underline"
          >
            Preencher com o texto padrão
          </button>
        </span>
        <textarea
          rows={4}
          value={form["texto_corpo"] ?? ""}
          onChange={(e) => setForm((f) => ({ ...f, texto_corpo: e.target.value }))}
          className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm font-normal outline-none focus:border-primary"
        />
        <span className="mt-1 block text-[11px] font-normal text-muted-foreground">
          Marcadores: {PLACEHOLDERS.map((p) => p.chave).join("")}
        </span>
      </label>

      <label className="block text-xs font-semibold">
        <span className="flex flex-wrap items-center justify-between gap-2">
          Rodapé (local/data)
          <span className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() =>
                setForm((f) => ({
                  ...f,
                  texto_local: textoLocalPorTitulo(f["problema"] || "ATESTADO MÉDICO"),
                }))
              }
              className="text-[11px] font-semibold text-primary underline"
            >
              Preencher padrão
            </button>
            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, texto_local: "", nota_rodape: "" }))}
              className="text-[11px] font-semibold text-destructive underline"
            >
              Remover rodapé
            </button>
          </span>
        </span>
        <textarea
          rows={2}
          value={form["texto_local"] ?? ""}
          onChange={(e) => setForm((f) => ({ ...f, texto_local: e.target.value }))}
          placeholder="{cidade}{estado}, {data_extenso}."
          className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm font-normal outline-none focus:border-primary"
        />
      </label>

      <label className="block text-xs font-semibold">
        <span className="flex items-center justify-between gap-3">
          Nota do rodapé
          <button
            type="button"
            onClick={() => setForm((f) => ({ ...f, nota_rodape: "" }))}
            className="text-[11px] font-semibold text-destructive underline"
          >
            Remover nota
          </button>
        </span>
        <textarea
          rows={3}
          value={form["nota_rodape"] ?? ""}
          onChange={(e) => setForm((f) => ({ ...f, nota_rodape: e.target.value }))}
          className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm font-normal outline-none focus:border-primary"
        />
      </label>

      {msg && <p className="text-xs text-destructive">{msg}</p>}
      <p className="text-[11px] text-muted-foreground">
        O atestado é criado como pendente. Use Validar para liberar o documento depois.
      </p>
      <button
        disabled={salvando}
        className="w-full rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60"
      >
        {salvando ? "Criando…" : "Criar atestado"}
      </button>
    </form>
  );
}

function paraInputDataHora(iso: string): string {
  return paraInputDataHoraBrasil(iso);
}

function Editor({
  item,
  onSalvo,
}: {
  item: AtestadoRegistro;
  onSalvo: (atualizado?: AtestadoRegistro) => void;
}) {
  const modeloDoc = useModeloPorId(item.modelo_id ?? null);
  const tituloDoc = String(item.problema ?? modeloDoc?.titulo ?? "ATESTADO MÉDICO");

  const inicial = useMemo(() => {
    const base: Record<string, string> = {};
    for (const campo of CAMPOS_EDITAVEIS) {
      const valor = item[campo.chave];
      if (campo.chave === "emitido_em" && valor) {
        base[campo.chave] = paraInputDataHora(String(valor));
      } else {
        base[campo.chave] = valor === null || valor === undefined ? "" : String(valor);
      }
    }
    base["observacoes_admin"] = item.observacoes_admin ?? "";
    base["texto_corpo"] = item.texto_corpo ?? "";
    base["texto_local"] = "";
    base["nota_rodape"] = "";
    const acomp = lerAcompanhadoExtras(item.extras);
    let acompNome = acomp.nome;
    let acompCpf = acomp.cpf;
    // Fallback: documentos antigos já tinham o nome no texto, sem tags em extras.
    if (!acompNome) {
      const corpo = String(item.texto_corpo ?? "");
      const m = corpo.match(
        /acompanhou\s+o\(a\)\s+paciente\s+([^,]+),\s*portador\(a\)\s+do\s+CPF\s+([\d.\-/]+)/i,
      );
      if (m) {
        acompNome = (m[1] ?? "").trim();
        acompCpf = (m[2] ?? "").replace(/\D/g, "");
      }
    }
    base["acompanhado_nome"] = acompNome;
    base["acompanhado_cpf"] = acompCpf ? formatarCpf(acompCpf) : "";
    return base;
  }, [item]);

  const [form, setForm] = useState(inicial);
  const [tipoAssinatura, setTipoAssinatura] = useState<TipoAssinatura>(() =>
    ehAssinaturaFisica(item.extras) ? "fisica" : "digital",
  );
  const [corPapel, setCorPapel] = useState(() => lerCorPapel(item.extras) ?? COR_BRANCA);
  const [rodapeCarregado, setRodapeCarregado] = useState(false);
  const [msg, setMsg] = useState("");
  const tituloAtual = String(form["problema"] ?? tituloDoc);
  const acompanhamento = ehDocumentoAcompanhamento(tituloAtual);
  const escolar = /escolar/i.test(tituloAtual);
  const semCid = documentoSemCid(tituloAtual);
  const ehReceita = ehReceitaMedica(tituloAtual);

  function trocarTipoDocumento(novoTitulo: string) {
    const anterior = tituloAtual;
    const corpoAtual = String(form["texto_corpo"] ?? "").trim();
    const eraTemplate =
      !corpoAtual ||
      corpoAtual === textoCorpoPorTitulo(anterior).trim() ||
      corpoAtual === textoCorpoPorTitulo(tituloDoc).trim();
    setForm((f) => ({
      ...f,
      problema: novoTitulo,
      ...(eraTemplate ? { texto_corpo: textoCorpoPorTitulo(novoTitulo) } : {}),
      texto_local: textoLocalPorTitulo(novoTitulo),
      ...(documentoSemCid(novoTitulo) ? { cid: "" } : {}),
    }));
  }

  // Preenche rodapé a partir da matriz ligada (ou padrão do título).
  useEffect(() => {
    if (rodapeCarregado) return;
    if (item.modelo_id && !modeloDoc) return;
    setForm((f) => ({
      ...f,
      texto_local: modeloDoc
        ? String(modeloDoc.texto_local ?? "")
        : textoLocalPorTitulo(tituloDoc),
      nota_rodape: modeloDoc ? String(modeloDoc.nota_rodape ?? "") : MODELO_PADRAO.nota_rodape,
    }));
    setRodapeCarregado(true);
  }, [item.modelo_id, modeloDoc, rodapeCarregado, tituloDoc]);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    const campos: Record<string, unknown> = { ...form };
    delete campos["acompanhado_nome"];
    delete campos["acompanhado_cpf"];
    campos["dias"] = Number(form["dias"]) || 1;
    campos["valor"] = Number(form["valor"]) || 0;
    if (documentoSemCid(tituloAtual)) campos["cid"] = null;
    if (form["emitido_em"]) {
      const bruto = String(form["emitido_em"]).trim();
      const dia = (bruto.match(/^(\d{4}-\d{2}-\d{2})/) ?? [])[1];
      const hora = (bruto.split("T")[1] || "12:00").slice(0, 5);
      const d = dia ? new Date(`${dia}T${hora}:00-03:00`) : new Date(bruto);
      campos["emitido_em"] = Number.isNaN(d.getTime()) ? null : d.toISOString();
      // Data de emissão = dia escolhido no horário (evita ficar no "hoje" por engano).
      if (dia) campos["data_emissao"] = dia;
    } else if (form["data_emissao"]) {
      campos["data_emissao"] = String(form["data_emissao"]).slice(0, 10);
    }
    // Tipo de assinatura: digital = Verônica fixa; física = médico por UF + carimbo.
    let extrasBase = (item.extras ?? []).filter(
      (e) => String(e).trim().toLowerCase() !== EXTRA_ASSINATURA_FISICA && !ehTagCorPapel(e),
    );
    if (acompanhamento) {
      const acompNome = String(form["acompanhado_nome"] ?? "").trim();
      const acompCpf = String(form["acompanhado_cpf"] ?? "").trim();
      if (!acompNome) {
        setMsg("Informe o nome do paciente que foi acompanhado.");
        return;
      }
      extrasBase = comExtrasAcompanhado(extrasBase, acompNome, acompCpf);
      // Mantém marcadores no corpo (ou reaplica o texto padrão do acompanhamento).
      let corpo = String(form["texto_corpo"] ?? "").trim();
      const template = textoCorpoPorTitulo(tituloAtual);
      if (!corpo || !/\{acompanhado\}/i.test(corpo)) {
        corpo = template;
      }
      campos["texto_corpo"] = preencher(corpo, {
        acompanhado: acompNome || "—",
        acompanhado_cpf: acompCpf ? formatarCpf(acompCpf) : "—",
      }).slice(0, 4000);
    }
    const extrasAssinatura =
      tipoAssinatura === "fisica" ? comExtraAssinaturaFisica(extrasBase) : extrasBase;
    campos["extras"] = comCorPapel(extrasAssinatura, ehReceita ? corPapel : null);
    if (tipoAssinatura === "fisica") {
      campos["assinatura_url"] = ASSINATURA_FISICA_URL;
      campos["mostrar_assinatura"] = true;
    } else {
      campos["assinatura_url"] = "";
      campos["mostrar_assinatura"] = true;
      campos["medico_nome"] = MEDICO_PADRAO.medico_nome;
      campos["medico_crm"] = MEDICO_PADRAO.medico_crm;
      campos["medico_uf"] = MEDICO_PADRAO.medico_uf;
    }
    try {
      const r = await salvarAtestado({ data: { id: item.id, campos } });
      const modeloId =
        (r.atestado as { modelo_id?: string | null } | null)?.modelo_id ?? item.modelo_id;
      if (modeloId) invalidarCacheModelo(modeloId);
      else invalidarCacheModelo();
      onSalvo((r.atestado as AtestadoRegistro | null) ?? undefined);
    } catch (err) {
      setMsg((err as Error).message);
    }
  }

  return (
    <form onSubmit={salvar} className="space-y-4">
      {acompanhamento ? (
        <p className="rounded-xl border border-primary/30 bg-primary/10 px-3 py-2 text-xs text-muted-foreground">
          Documento de <strong className="text-foreground">acompanhamento</strong>: preencha o
          acompanhante e o paciente que foi acompanhado.
        </p>
      ) : null}
      {escolar ? (
        <p className="rounded-xl border border-primary/30 bg-primary/10 px-3 py-2 text-xs text-muted-foreground">
          <strong className="text-foreground">Atestado escolar</strong>: o horário em{" "}
          <em>Emissão</em> vira <code className="text-[10px]">{"{hora_entrada}"}</code> no texto
          (afastamento das atividades acadêmicas/escolares).
        </p>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        {CAMPOS_EDITAVEIS.map((campo) => {
          if (
            campo.chave === "medico_crm" ||
            campo.chave === "medico_uf" ||
            campo.chave === "medico_nome"
          ) {
            return null;
          }
          if (campo.chave === "cid") {
            if (semCid) {
              return (
                <p
                  key={campo.chave}
                  className="sm:col-span-2 rounded-xl border border-dashed border-border px-3 py-2 text-[11px] text-muted-foreground"
                >
                  Aptidão física / piscina: sem CID no documento.
                </p>
              );
            }
            return (
              <label key={campo.chave} className="block text-xs font-semibold">
                CID-10
                <CampoCid
                  value={form["cid"] ?? ""}
                  onChange={(cid) => setForm({ ...form, cid })}
                />
              </label>
            );
          }
          if (campo.chave === "problema") {
            const atual = String(form["problema"] ?? "").trim();
            const naLista = (TITULOS_EDICAO as readonly string[]).includes(atual);
            return (
              <label key={campo.chave} className="block text-xs font-semibold sm:col-span-2">
                Tipo do documento
                <select
                  value={naLista ? atual : atual ? "__outro__" : "ATESTADO MÉDICO"}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === "__outro__") return;
                    trocarTipoDocumento(v);
                  }}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm font-normal outline-none focus:border-primary"
                >
                  {TITULOS_EDICAO.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                  {!naLista && atual ? (
                    <option value="__outro__">{atual}</option>
                  ) : null}
                </select>
                {!naLista && atual ? (
                  <input
                    type="text"
                    value={atual}
                    onChange={(e) => setForm({ ...form, problema: e.target.value })}
                    className="mt-2 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm font-normal outline-none focus:border-primary"
                    placeholder="Condição / título livre"
                  />
                ) : null}
              </label>
            );
          }
          if (campo.chave === "paciente_nome") {
            return (
              <label key={campo.chave} className="block text-xs font-semibold">
                {acompanhamento
                  ? "Nome do acompanhante"
                  : escolar
                    ? "Nome do aluno(a)"
                    : "Nome do paciente"}
                <input
                  type="text"
                  value={form["paciente_nome"] ?? ""}
                  onChange={(e) => setForm({ ...form, paciente_nome: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm font-normal outline-none focus:border-primary"
                />
              </label>
            );
          }
          if (campo.chave === "cpf") {
            return (
              <div key={campo.chave} className="contents">
                <label className="block text-xs font-semibold">
                  {acompanhamento ? "CPF do acompanhante" : escolar ? "CPF do aluno(a)" : "CPF"}
                  <input
                    type="text"
                    value={form["cpf"] ?? ""}
                    onChange={(e) => setForm({ ...form, cpf: formatarCpf(e.target.value) })}
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm font-normal outline-none focus:border-primary"
                  />
                </label>
                {acompanhamento ? (
                  <>
                    <label className="block text-xs font-semibold">
                      Nome do paciente acompanhado
                      <input
                        type="text"
                        value={form["acompanhado_nome"] ?? ""}
                        onChange={(e) =>
                          setForm({ ...form, acompanhado_nome: e.target.value })
                        }
                        placeholder="Quem recebeu o atendimento"
                        className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm font-normal outline-none focus:border-primary"
                      />
                    </label>
                    <label className="block text-xs font-semibold">
                      CPF do paciente acompanhado
                      <input
                        type="text"
                        value={form["acompanhado_cpf"] ?? ""}
                        onChange={(e) =>
                          setForm({ ...form, acompanhado_cpf: formatarCpf(e.target.value) })
                        }
                        placeholder="000.000.000-00"
                        className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm font-normal outline-none focus:border-primary"
                      />
                    </label>
                  </>
                ) : null}
              </div>
            );
          }
          if (campo.chave === "hospital") {
            const hospitalAtual = (form["hospital"] ?? "").trim();
            const matrizAtual = HOSPITAIS.find(
              (h) => h.nome === hospitalAtual || h.rotulo === hospitalAtual,
            );
            const selectValor = matrizAtual?.nome ?? (hospitalAtual ? "__outro__" : "");
            return (
              <div key={campo.chave} className="space-y-2 sm:col-span-2">
                {ehReceita ? (
                  <AbasCorReceita valor={corPapel} onChange={setCorPapel} />
                ) : null}
                <label className="block text-xs font-semibold">
                  Instituição (lista / logo)
                  <select
                    value={selectValor}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (v === "") {
                        setForm({ ...form, hospital: "" });
                        return;
                      }
                      if (v === "__outro__") {
                        setForm({
                          ...form,
                          hospital: matrizAtual ? matrizAtual.rotulo : hospitalAtual || " ",
                        });
                        return;
                      }
                      const matriz = HOSPITAIS.find((h) => h.nome === v);
                      setForm({ ...form, hospital: matriz?.rotulo || v });
                    }}
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm font-normal outline-none focus:border-primary"
                  >
                    <option value="">Nenhuma instituição</option>
                    {HOSPITAIS.map((h) => (
                      <option key={h.nome} value={h.nome}>
                        {h.nome}
                      </option>
                    ))}
                    <option value="__outro__">Nome personalizado…</option>
                  </select>
                </label>
                <label className="block text-xs font-semibold">
                  Consultório (texto no documento)
                  <span className="ml-1 font-normal text-muted-foreground">
                    — edite livremente o que aparece em “Consultório:”
                  </span>
                  <input
                    type="text"
                    value={hospitalAtual}
                    onChange={(e) => setForm({ ...form, hospital: e.target.value })}
                    placeholder="Ex.: Unimed Rio Preto, Unimed Hospital da Criança, UPA Centro…"
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm font-normal outline-none focus:border-primary"
                  />
                </label>
              </div>
            );
          }
          if (campo.chave === "estado") {
            return (
            <label key={campo.chave} className="block text-xs font-semibold">
              {campo.label}
              <CampoUf
                value={form["estado"] ?? ""}
                onChange={(uf) => setForm((f) => ({ ...f, estado: uf, cidade: "" }))}
              />
            </label>
            );
          }
          if (campo.chave === "cidade") {
            return (
            <label key={campo.chave} className="block text-xs font-semibold">
              {campo.label}
              <CampoCidade
                uf={form["estado"] ?? ""}
                value={form["cidade"] ?? ""}
                onChange={(cidade) => setForm((f) => ({ ...f, cidade }))}
              />
            </label>
            );
          }
          if (campo.chave === "endereco") {
            return (
              <label key={campo.chave} className="block text-xs font-semibold sm:col-span-2">
                Endereço do hospital
                <span className="ml-1 font-normal text-muted-foreground">
                  (opcional — aparece no documento)
                </span>
                <input
                  type="text"
                  value={form["endereco"] ?? ""}
                  onChange={(e) => setForm({ ...form, endereco: e.target.value })}
                  placeholder="Ex.: Rua Maestro Cardim, 407 – Bela Vista, São Paulo – SP"
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm font-normal outline-none focus:border-primary"
                />
              </label>
            );
          }
          const label =
            campo.chave === "dias" && escolar
              ? "Dias de afastamento escolar"
              : campo.chave === "inicio_sintomas" && escolar
                ? "Início do afastamento"
                : campo.chave === "emitido_em" && escolar
                  ? "Emissão (data e horário = hora de entrada)"
                  : campo.label;
          return (
            <label key={campo.chave} className="block text-xs font-semibold">
              {label}
              <input
                type={campo.tipo ?? "text"}
                value={form[campo.chave] ?? ""}
                onChange={(e) => {
                  const bruto = e.target.value;
                  const valor =
                    campo.chave === "cpf"
                      ? formatarCpf(bruto)
                      : campo.chave === "telefone"
                        ? formatarTelefone(bruto)
                        : bruto;
                  setForm({ ...form, [campo.chave]: valor });
                }}
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm font-normal outline-none focus:border-primary"
              />
            </label>
          );
        })}

      </div>

      <div className="rounded-xl border border-border bg-surface/40 p-3">
        <p className="text-sm font-semibold">Tipo de assinatura</p>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Digital: Verônica (ICP + QR). Física: mesma matriz, carimbo no canto inferior direito, sem QR.
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              setTipoAssinatura("digital");
              setForm((f) => ({
                ...f,
                medico_nome: MEDICO_PADRAO.medico_nome,
                medico_crm: MEDICO_PADRAO.medico_crm,
                medico_uf: MEDICO_PADRAO.medico_uf,
              }));
            }}
            className={`rounded-xl border px-3 py-2.5 text-left text-sm font-semibold transition ${
              tipoAssinatura === "digital"
                ? "border-primary bg-primary/10 text-primary"
                : "border-border bg-background hover:bg-muted/40"
            }`}
          >
            Assinatura digital (ICP)
          </button>
          <button
            type="button"
            onClick={() => setTipoAssinatura("fisica")}
            className={`rounded-xl border px-3 py-2.5 text-left text-sm font-semibold transition ${
              tipoAssinatura === "fisica"
                ? "border-primary bg-primary/10 text-primary"
                : "border-border bg-background hover:bg-muted/40"
            }`}
          >
            Assinatura física (carimbo)
          </button>
        </div>
        {tipoAssinatura === "fisica" ? (
          <>
            <div className="mt-3 rounded-lg border border-dashed border-border bg-background px-3 py-2">
              <CarimboAssinaturaFisica
                compacto
                nome={form["medico_nome"] ?? ""}
                crm={form["medico_crm"] ?? ""}
                uf={form["medico_uf"] ?? ""}
              />
            </div>
            <div className="mt-3">
              <CampoMedicoPorUf
                medicoNome={form["medico_nome"] ?? ""}
                medicoCrm={form["medico_crm"] ?? ""}
                medicoUf={form["medico_uf"] ?? ""}
                onChange={(v) =>
                  setForm((f) => ({
                    ...f,
                    medico_nome: v.medico_nome,
                    medico_crm: v.medico_crm,
                    medico_uf: v.medico_uf,
                  }))
                }
              />
            </div>
          </>
        ) : (
          <p className="mt-3 rounded-lg border border-border bg-background px-3 py-2 text-xs text-muted-foreground">
            Médica: <span className="font-semibold text-foreground">{MEDICO_PADRAO.medico_nome}</span>
            {" · "}CRM {MEDICO_PADRAO.medico_crm}/{MEDICO_PADRAO.medico_uf}
          </p>
        )}
      </div>

      <label className="block text-xs font-semibold">
        <span className="flex items-center justify-between gap-3">
          Texto do atestado (opcional)
          <button
            type="button"
            onClick={() =>
              setForm({
                ...form,
                texto_corpo: textoCorpoPorTitulo(tituloAtual),
              })
            }
            className="text-[11px] font-semibold text-primary underline"
          >
            Preencher com o texto padrão
          </button>
        </span>
        <textarea
          rows={4}
          value={form["texto_corpo"] ?? ""}
          onChange={(e) => setForm({ ...form, texto_corpo: e.target.value })}
          className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm font-normal outline-none focus:border-primary"
        />
        <span className="mt-1 block text-[11px] font-normal text-muted-foreground">
          {acompanhamento
            ? "{paciente}/{cpf} = acompanhante · {acompanhado}/{acompanhado_cpf} = paciente acompanhado"
            : escolar
              ? "{paciente} = aluno · {hora_entrada} = horário da emissão · {dias}/{dias_extenso}/{inicio}"
              : `Marcadores disponíveis: ${PLACEHOLDERS.map((p) => p.chave).join("")}`}
        </span>
      </label>
      <label className="block text-xs font-semibold">
        <span className="flex flex-wrap items-center justify-between gap-2">
          Rodapé (local/data)
          <span className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() =>
                setForm({
                  ...form,
                  texto_local: textoLocalPorTitulo(tituloAtual),
                })
              }
              className="text-[11px] font-semibold text-primary underline"
            >
              Preencher padrão
            </button>
            <button
              type="button"
              onClick={() => setForm({ ...form, texto_local: "", nota_rodape: "" })}
              className="text-[11px] font-semibold text-destructive underline"
            >
              Remover rodapé
            </button>
          </span>
        </span>
        <textarea
          rows={2}
          value={form["texto_local"] ?? ""}
          onChange={(e) => setForm({ ...form, texto_local: e.target.value })}
          placeholder="{cidade}{estado}, {data_extenso}."
          className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm font-normal outline-none focus:border-primary"
        />
        <span className="mt-1 block text-[11px] font-normal text-muted-foreground">
          Aparece no final do documento. Deixe em branco ou use Remover rodapé para ocultar.
        </span>
      </label>
      <label className="block text-xs font-semibold">
        <span className="flex items-center justify-between gap-3">
          Nota do rodapé
          <button
            type="button"
            onClick={() => setForm({ ...form, nota_rodape: "" })}
            className="text-[11px] font-semibold text-destructive underline"
          >
            Remover nota
          </button>
        </span>
        <textarea
          rows={3}
          value={form["nota_rodape"] ?? ""}
          onChange={(e) => setForm({ ...form, nota_rodape: e.target.value })}
          className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm font-normal outline-none focus:border-primary"
        />
      </label>
      <label className="block text-xs font-semibold">
        Observações internas
        <textarea
          rows={3}
          value={form["observacoes_admin"] ?? ""}
          onChange={(e) => setForm({ ...form, observacoes_admin: e.target.value })}
          className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm font-normal outline-none focus:border-primary"
        />
      </label>
      <p className="text-[11px] text-muted-foreground">
        Criado em {formatarDataHora(item.created_at)} · início{" "}
        {formatarData(item.inicio_sintomas)}
      </p>
      {msg && <p className="text-xs text-destructive">{msg}</p>}
      <button className="w-full rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground">
        Salvar alterações
      </button>
    </form>
  );
}

function CampoTexto({
  rotulo,
  valor,
  onChange,
  area,
  tipo = "text",
  previa,
}: {
  rotulo: string;
  valor: string;
  onChange: (v: string) => void;
  area?: boolean;
  tipo?: string;
  previa?: React.ReactNode;
}) {
  const classe =
    "w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none focus:border-primary";
  return (
    <label className="block text-left">
      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {rotulo}
      </span>
      {area ? (
        <textarea rows={3} value={valor} onChange={(e) => onChange(e.target.value)} className={classe} />
      ) : (
        <input type={tipo} value={valor} onChange={(e) => onChange(e.target.value)} className={classe} />
      )}
      {previa !== undefined && (
        <span className="mt-1.5 block rounded-lg bg-muted px-3 py-2 text-[11px] text-muted-foreground">
          <span className="font-semibold uppercase tracking-wide">Prévia: </span>
          {previa}
        </span>
      )}
    </label>
  );
}

const AVALIACAO_VAZIA: Avaliacao = {
  id: "",
  nome: "",
  tempo: "",
  texto: "",
  nota: 5,
  ordem: 0,
  visivel: true,
};

const ADICIONAL_VAZIO: Adicional = {
  id: "",
  chave: "",
  titulo: "",
  descricao: "",
  preco: 0,
  tag: "",
  icone: "plus",
  ordem: 0,
  visivel: true,
};

function ConteudoSite({ ehAdmin }: { ehAdmin: boolean }) {
  const [config, setConfig] = useState<SiteConfig>(CONFIG_PADRAO);
  const [avaliacoes, setAvaliacoes] = useState<Avaliacao[]>([]);
  const [adicionais, setAdicionais] = useState<Adicional[]>([]);
  const [editando, setEditando] = useState<Avaliacao | null>(null);
  const [editandoAdicional, setEditandoAdicional] = useState<Adicional | null>(null);
  const [msg, setMsg] = useState("");
  const [salvando, setSalvando] = useState(false);

  async function carregar() {
    try {
      const r = await carregarConfigAdmin();
      if (r.config) setConfig({ ...CONFIG_PADRAO, ...(r.config as Partial<SiteConfig>) });
      setAvaliacoes(r.avaliacoes as unknown as Avaliacao[]);
      setAdicionais(
        (r.adicionais as unknown as Adicional[]).map((a) => ({ ...a, preco: Number(a.preco) })),
      );
    } catch (e) {
      setMsg((e as Error).message);
    }
  }

  useEffect(() => {
    void carregar();
  }, []);

  async function salvarContatos() {
    setSalvando(true);
    setMsg("");
    try {
      const {
        rastreamento_ativo: _a,
        gtm_id: _b,
        ga_id: _c,
        google_ads_id: _d,
        google_ads_label: _e,
        utmify_pixel_id: _f,
        utmify_ativo: _g,
        clarity_id: _h,
        ...conteudo
      } = config;
      await salvarConfigSite({ data: conteudo as unknown as Record<string, unknown> });
      await carregar();
      setMsg("Contatos e avaliações atualizados no site.");
    } catch (e) {
      setMsg((e as Error).message);
    }
    setSalvando(false);
  }


  async function salvarItem(item: Avaliacao) {
    try {
      await salvarAvaliacao({
        data: { ...item, id: item.id || null } as unknown as Record<string, unknown>,
      });
      setEditando(null);
      await carregar();
      setMsg("Avaliação salva.");
    } catch (e) {
      setMsg((e as Error).message);
    }
  }

  async function removerItem(item: Avaliacao) {
    if (!confirm(`Excluir a avaliação de ${item.nome}?`)) return;
    try {
      await excluirAvaliacao({ data: { id: item.id } });
      await carregar();
    } catch (e) {
      setMsg((e as Error).message);
    }
  }

  async function salvarAdd(item: Adicional) {
    try {
      await salvarAdicional({
        data: { ...item, id: item.id || null } as unknown as Record<string, unknown>,
      });
      setEditandoAdicional(null);
      await carregar();
      setMsg("Adicional salvo.");
    } catch (e) {
      setMsg((e as Error).message);
    }
  }

  async function removerAdd(item: Adicional) {
    if (!confirm(`Excluir o adicional "${item.titulo}"?`)) return;
    try {
      await excluirAdicional({ data: { id: item.id } });
      await carregar();
    } catch (e) {
      setMsg((e as Error).message);
    }
  }


  return (
    <div className="mt-6 space-y-6">
      <div className="rounded-2xl bg-background p-5 shadow-sm">
        <h2 className="text-lg font-bold">Contatos do site</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Aparecem no rodapé e no botão flutuante de WhatsApp da página inicial.
        </p>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <CampoTexto
            rotulo="Telefone"
            valor={config.telefone}
            onChange={(v) => setConfig({ ...config, telefone: v })}
            previa={<a className="underline">{config.telefone || "—"}</a>}
          />
          <CampoTexto
            rotulo="E-mail"
            valor={config.email}
            onChange={(v) => setConfig({ ...config, email: v })}
            previa={<a className="underline">{config.email || "—"}</a>}
          />
          <div className="md:col-span-2">
            <CampoTexto
              rotulo="Endereço"
              valor={config.endereco}
              onChange={(v) => setConfig({ ...config, endereco: v })}
              previa={config.endereco || "—"}
            />
          </div>
          <CampoTexto
            rotulo="WhatsApp (com DDI, só números)"
            valor={config.whatsapp_numero}
            onChange={(v) => setConfig({ ...config, whatsapp_numero: v })}
            previa={<span className="break-all">{linkWhatsapp(config)}</span>}
          />
          <CampoTexto
            rotulo="WhatsApp que recebe os pedidos (fim do formulário)"
            valor={config.whatsapp_pedidos}
            onChange={(v) => setConfig({ ...config, whatsapp_pedidos: v })}
            previa={
              <span className="break-all">
                {`https://wa.me/${(config.whatsapp_pedidos || config.whatsapp_numero).replace(/\D/g, "")}`}
              </span>
            }
          />

          <CampoTexto
            rotulo="Nota exibida (0 a 5)"
            tipo="number"
            valor={String(config.avaliacoes_nota)}
            onChange={(v) => setConfig({ ...config, avaliacoes_nota: Number(v) })}
            previa={`★ ${config.avaliacoes_nota} de 5`}
          />
          <div className="md:col-span-2">
            <CampoTexto
              rotulo="Mensagem inicial do WhatsApp"
              area
              valor={config.whatsapp_mensagem}
              onChange={(v) => setConfig({ ...config, whatsapp_mensagem: v })}
              previa={
                <span className="inline-block rounded-lg bg-primary/10 px-2 py-1 text-foreground">
                  {config.whatsapp_mensagem || "—"}
                </span>
              }
            />
          </div>
          <CampoTexto
            rotulo="Quantidade de avaliações exibida"
            tipo="number"
            valor={String(config.avaliacoes_total)}
            onChange={(v) => setConfig({ ...config, avaliacoes_total: Number(v) })}
            previa={`${formatarTotal(config.avaliacoes_total)} avaliações`}
          />
        </div>
        <button
          onClick={() => void salvarContatos()}
          disabled={salvando}
          className="mt-5 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
        >
          Salvar alterações
        </button>
        {msg && <p className="mt-3 text-xs text-primary">{msg}</p>}
      </div>

      <div className="rounded-2xl bg-background p-5 shadow-sm">
        <h2 className="text-lg font-bold">CID nos atestados</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          O CID-10 é obrigatório em todos os atestados (é o código que indica o problema). O
          adicional pago “Incluir CID” foi removido.
        </p>
        <div className="mt-4 rounded-xl border border-primary/30 bg-primary/5 p-3 text-sm">
          <p className="font-semibold text-primary">Ativo: CID em todos os documentos</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            A prévia e o PDF sempre mostram “CID 10 - …” com o código sugerido pelo problema.
          </p>
        </div>
        <button
          onClick={() => {
            void (async () => {
              setSalvando(true);
              setMsg("");
              try {
                const atualizado = { ...config, cid_para_todos: true };
                setConfig(atualizado);
                const {
                  rastreamento_ativo: _a,
                  gtm_id: _b,
                  ga_id: _c,
                  google_ads_id: _d,
                  google_ads_label: _e,
                  utmify_pixel_id: _f,
                  utmify_ativo: _g,
                  clarity_id: _h,
                  ...conteudo
                } = atualizado;
                await salvarConfigSite({ data: conteudo as unknown as Record<string, unknown> });
                await carregar();
                setMsg("CID habilitado em todos os atestados.");
              } catch (e) {
                setMsg((e as Error).message);
              }
              setSalvando(false);
            })();
          }}
          disabled={salvando || config.cid_para_todos}
          className="mt-5 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
        >
          {config.cid_para_todos ? "CID já está em todos" : "Garantir CID em todos"}
        </button>
      </div>

      <div className="rounded-2xl bg-background p-5 shadow-sm">
        <h2 className="text-lg font-bold">Pagamento Pix (OnePay)</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Quando ativo, o cliente gera o Pix na finalização e só é encaminhado ao WhatsApp após o
          pagamento. Quando desativado, o pedido vai direto para o WhatsApp.
        </p>
        <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-border p-3 text-sm">
          <input
            type="checkbox"
            className="mt-1"
            checked={config.pagamento_pix_ativo}
            onChange={(e) => setConfig({ ...config, pagamento_pix_ativo: e.target.checked })}
          />
          <span>
            <span className="font-semibold">Cobrar via Pix antes do WhatsApp</span>
            <span className="mt-0.5 block text-xs text-muted-foreground">
              {config.pagamento_pix_ativo
                ? "Ativo: Pix gerado automaticamente com o valor dos dias escolhidos."
                : "Desativado: o botão leva direto ao WhatsApp."}
            </span>
          </span>
        </label>
        <button
          onClick={() => void salvarContatos()}
          disabled={salvando}
          className="mt-5 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
        >
          Salvar alterações
        </button>
      </div>





      <div className="rounded-2xl bg-background p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Comunicado da página inicial</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Janela exibida assim que o visitante abre o site.
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={config.comunicado_ativo}
              onChange={(e) => setConfig({ ...config, comunicado_ativo: e.target.checked })}
            />
            Exibir comunicado
          </label>
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_380px]">
          <div className="grid gap-4">
            <CampoTexto
              rotulo="Título"
              valor={config.comunicado_titulo}
              onChange={(v) => setConfig({ ...config, comunicado_titulo: v })}
              previa={
                <span className="text-sm font-extrabold uppercase tracking-tight text-foreground">
                  {config.comunicado_titulo || "—"}
                </span>
              }
            />
            <CampoTexto
              rotulo="Texto (quebra de linha permitida)"
              area
              valor={config.comunicado_texto}
              onChange={(v) => setConfig({ ...config, comunicado_texto: v })}
              previa={
                <span className="whitespace-pre-line text-foreground">
                  {config.comunicado_texto || "—"}
                </span>
              }
            />
            <CampoTexto
              rotulo="Domínio oficial em destaque"
              valor={config.comunicado_dominio}
              onChange={(v) => setConfig({ ...config, comunicado_dominio: v })}
              previa={
                <span className="font-bold text-foreground">{config.comunicado_dominio || "—"}</span>
              }
            />
            <CampoTexto
              rotulo="Texto do botão"
              valor={config.comunicado_botao}
              onChange={(v) => setConfig({ ...config, comunicado_botao: v })}
              previa={
                <span className="inline-block rounded-lg bg-foreground px-3 py-1.5 text-[11px] font-semibold text-background">
                  {config.comunicado_botao || "—"}
                </span>
              }
            />
            <button
              onClick={() => void salvarContatos()}
              disabled={salvando}
              className="w-fit rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              Salvar comunicado
            </button>
          </div>

          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Prévia da janela
            </p>
            <div className="rounded-2xl bg-muted p-4">
              <ComunicadoModal config={config} estatico />
            </div>
            {!config.comunicado_ativo && (
              <p className="mt-2 text-[11px] text-muted-foreground">
                Desativado — não aparece no site.
              </p>
            )}
          </div>
        </div>
      </div>


      <div className="rounded-2xl bg-background p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Avaliações da página inicial</h2>
          <button
            onClick={() => setEditando({ ...AVALIACAO_VAZIA, ordem: avaliacoes.length + 1 })}
            className="rounded-full border border-border px-4 py-2 text-sm"
          >
            Nova avaliação
          </button>
        </div>

        <div className="mt-5 space-y-3">
          {avaliacoes.map((a) => (
            <div
              key={a.id}
              className="flex flex-wrap items-start gap-3 rounded-xl border border-border p-4"
            >
              <div className="min-w-[200px] flex-1">
                <p className="text-sm font-semibold">
                  {a.nome}{" "}
                  <span className="text-xs font-normal text-muted-foreground">{a.tempo}</span>
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{a.texto}</p>
              </div>
              <span className="rounded-full bg-muted px-3 py-1 text-[11px]">
                {a.visivel ? `#${a.ordem} · visível` : "oculta"}
              </span>
              <Acao
                titulo="Editar"
                onClick={() => setEditando(a)}
                icone={<Pencil className="size-3.5" />}
              />
              {ehAdmin && (
                <Acao
                  titulo="Excluir"
                  onClick={() => void removerItem(a)}
                  icone={<Trash2 className="size-3.5" />}
                />
              )}
            </div>
          ))}
          {!avaliacoes.length && (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Nenhuma avaliação cadastrada.
            </p>
          )}
        </div>
      </div>

      <div className="rounded-2xl bg-background p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Adicionais do pedido</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Bloco "Adicione ao seu pedido" na última etapa da solicitação.
            </p>
          </div>
          <button
            onClick={() =>
              setEditandoAdicional({ ...ADICIONAL_VAZIO, ordem: adicionais.length + 1 })
            }
            className="rounded-full border border-border px-4 py-2 text-sm"
          >
            Novo adicional
          </button>
        </div>

        <div className="mt-5 space-y-3">
          {adicionais.map((a) => (
            <div
              key={a.id}
              className="flex flex-wrap items-start gap-3 rounded-xl border border-border p-4"
            >
              <div className="min-w-[220px] flex-1">
                <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                  {a.titulo}
                  {a.tag && (
                    <span className="rounded bg-destructive px-2 py-0.5 text-[10px] font-bold text-destructive-foreground">
                      {a.tag}
                    </span>
                  )}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{a.descricao}</p>
              </div>
              <span className="text-sm font-bold text-primary">+{moeda(a.preco)}</span>
              <span className="rounded-full bg-muted px-3 py-1 text-[11px]">
                {a.visivel ? `#${a.ordem} · visível` : "oculto"}
              </span>
              <Acao
                titulo="Editar"
                onClick={() => setEditandoAdicional(a)}
                icone={<Pencil className="size-3.5" />}
              />
              {ehAdmin && (
                <Acao
                  titulo="Excluir"
                  onClick={() => void removerAdd(a)}
                  icone={<Trash2 className="size-3.5" />}
                />
              )}
            </div>
          ))}
          {!adicionais.length && (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Nenhum adicional cadastrado.
            </p>
          )}
        </div>
      </div>

      {editandoAdicional && (
        <Modal
          onFechar={() => setEditandoAdicional(null)}
          titulo={editandoAdicional.id ? "Editar adicional" : "Novo adicional"}
        >
          <div className="grid gap-4 md:grid-cols-2">
            <CampoTexto
              rotulo="Título"
              valor={editandoAdicional.titulo}
              onChange={(v) => setEditandoAdicional({ ...editandoAdicional, titulo: v })}
            />
            <CampoTexto
              rotulo="Chave interna (cid, qr, pacote...)"
              valor={editandoAdicional.chave}
              onChange={(v) => setEditandoAdicional({ ...editandoAdicional, chave: v })}
              previa={
                editandoAdicional.chave === "cid"
                  ? "Ao marcar, o CID é incluído no atestado"
                  : editandoAdicional.chave === "qr"
                    ? "QR Code já é incluso em todo documento — não cobrar"
                    : "Adicional comum (apenas valor)"
              }
            />
            <div className="md:col-span-2">
              <CampoTexto
                rotulo="Descrição"
                area
                valor={editandoAdicional.descricao}
                onChange={(v) => setEditandoAdicional({ ...editandoAdicional, descricao: v })}
              />
            </div>
            <CampoTexto
              rotulo="Preço (R$)"
              tipo="number"
              valor={String(editandoAdicional.preco)}
              onChange={(v) => setEditandoAdicional({ ...editandoAdicional, preco: Number(v) })}
              previa={`+${moeda(editandoAdicional.preco)}`}
            />
            <CampoTexto
              rotulo="Etiqueta (opcional)"
              valor={editandoAdicional.tag}
              onChange={(v) => setEditandoAdicional({ ...editandoAdicional, tag: v })}
              previa={editandoAdicional.tag || "sem etiqueta"}
            />
            <CampoTexto
              rotulo="Ícone (plus ou qr)"
              valor={editandoAdicional.icone}
              onChange={(v) => setEditandoAdicional({ ...editandoAdicional, icone: v })}
            />
            <CampoTexto
              rotulo="Ordem"
              tipo="number"
              valor={String(editandoAdicional.ordem)}
              onChange={(v) => setEditandoAdicional({ ...editandoAdicional, ordem: Number(v) })}
            />
            <label className="flex items-center gap-2 self-end text-sm md:col-span-2">
              <input
                type="checkbox"
                checked={editandoAdicional.visivel}
                onChange={(e) =>
                  setEditandoAdicional({ ...editandoAdicional, visivel: e.target.checked })
                }
              />
              Exibir no site
            </label>
          </div>
          <button
            onClick={() => void salvarAdd(editandoAdicional)}
            className="mt-5 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground"
          >
            Salvar adicional
          </button>
        </Modal>
      )}



      {editando && (
        <Modal
          onFechar={() => setEditando(null)}
          titulo={editando.id ? "Editar avaliação" : "Nova avaliação"}
        >
          <div className="grid gap-4 md:grid-cols-2">
            <CampoTexto
              rotulo="Nome"
              valor={editando.nome}
              onChange={(v) => setEditando({ ...editando, nome: v })}
            />
            <CampoTexto
              rotulo="Tempo (ex.: 2 semanas atrás)"
              valor={editando.tempo}
              onChange={(v) => setEditando({ ...editando, tempo: v })}
            />
            <div className="md:col-span-2">
              <CampoTexto
                rotulo="Texto"
                area
                valor={editando.texto}
                onChange={(v) => setEditando({ ...editando, texto: v })}
              />
            </div>
            <CampoTexto
              rotulo="Ordem"
              tipo="number"
              valor={String(editando.ordem)}
              onChange={(v) => setEditando({ ...editando, ordem: Number(v) })}
            />
            <label className="flex items-center gap-2 self-end text-sm">
              <input
                type="checkbox"
                checked={editando.visivel}
                onChange={(e) => setEditando({ ...editando, visivel: e.target.checked })}
              />
              Exibir no site
            </label>
          </div>
          <button
            onClick={() => void salvarItem(editando)}
            className="mt-5 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground"
          >
            Salvar avaliação
          </button>
        </Modal>
      )}
    </div>
  );
}

function Solicitados({
  onPrevia,
  onEditar,
  onValidar,
  onMudou,
}: {
  onPrevia: (item: AtestadoRegistro) => void;
  onEditar: (item: AtestadoRegistro) => void;
  onValidar: (item: AtestadoRegistro) => void;
  onMudou: () => void;
}) {
  const [itens, setItens] = useState<AtestadoRegistro[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [msg, setMsg] = useState("");
  const nomesOperadores = useNomesOperadores();

  async function carregar() {
    setCarregando(true);
    try {
      const r = await listarAtestados({ data: { status: "pendente", conferido: false, pagina: 1 } });
      setItens(r.itens as unknown as AtestadoRegistro[]);
    } catch (e) {
      setMsg((e as Error).message);
    }
    setCarregando(false);
  }

  useEffect(() => {
    void carregar();
  }, []);

  async function conferir(item: AtestadoRegistro) {
    await marcarConferido({ data: { id: item.id, conferido: true } });
    setMsg(`Documento ${item.codigo} conferido. Saiu de Pendentes e segue no Histórico.`);
    await carregar();
    onMudou();
  }

  async function recusar(item: AtestadoRegistro) {
    await definirStatus({ data: { id: item.id, status: "recusado" } });
    setMsg(`Atestado ${item.codigo} recusado.`);
    await carregar();
    onMudou();
  }

  return (
    <div className="mt-6 rounded-2xl bg-background p-5 shadow-sm">
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h2 className="text-lg font-bold">Solicitados · aguardando atendimento</h2>
          <p className="text-xs text-muted-foreground">
            Pedidos que ainda estão pendentes de validação pela equipe.
          </p>
        </div>
        <button
          onClick={() => void carregar()}
          className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm"
        >
          <RefreshCw className={`size-4 ${carregando ? "animate-spin" : ""}`} /> Atualizar
        </button>
      </div>

      {msg && <p className="mt-4 rounded-xl bg-primary/10 px-4 py-2 text-xs text-primary">{msg}</p>}

      <div className="mt-5 grid gap-3">
        {itens.map((item) => (
          <div
            key={item.id}
            className="flex flex-wrap items-center gap-3 rounded-2xl border border-border p-4"
          >
            <div className="min-w-[220px] flex-1">
              <p className="flex flex-wrap items-center gap-2 font-semibold">
                {item.paciente_nome}{" "}
                <span className="font-mono text-xs text-muted-foreground">{item.codigo}</span>
                {item.operador_codigo ? (
                  <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-bold uppercase text-primary">
                    {item.regiao ?? ""} · {nomesOperadores[item.operador_codigo] ?? item.operador_codigo}
                  </span>
                ) : (
                  <span className="rounded-full bg-destructive/15 px-2 py-0.5 text-[11px] font-bold text-destructive">
                    Sem responsável
                  </span>
                )}
                {item.pagamento_status === "pago" ? (
                  <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-bold text-primary">
                    PAGO
                  </span>
                ) : item.pagamento_status === "aguardando" ? (
                  <span className="animate-pulse rounded-full bg-red-500/15 px-2 py-0.5 text-[11px] font-bold text-red-600">
                    CLICOU EM PAGAR
                  </span>
                ) : null}
              </p>
              <p className="text-xs text-muted-foreground">
                {formatarDataHora(item.created_at)} · {formatarTelefone(item.telefone)} ·{" "}
                {item.dias} dia
                {item.dias === 1 ? "" : "s"} · {item.problema || "sem condição informada"} ·{" "}
                {moeda(Number(item.valor ?? 0))}
              </p>
            </div>
            <div className="flex flex-wrap gap-1">
              <Acao
                titulo="Validar"
                onClick={() => onValidar(item)}
                icone={<Check className="size-3.5" />}
                destaque
              />
              <Acao
                titulo="Conferir"
                onClick={() => void conferir(item)}
                icone={<ClipboardCheck className="size-3.5" />}
              />
              <Acao
                titulo="Recusar"
                onClick={() => void recusar(item)}
                icone={<X className="size-3.5" />}
              />
              <Acao
                titulo="Prévia"
                onClick={() => onPrevia(item)}
                icone={<Eye className="size-3.5" />}
              />
              <Acao
                titulo="Editar"
                onClick={() => onEditar(item)}
                icone={<Pencil className="size-3.5" />}
              />
              {item.telefone && (
                <a
                  href={`https://wa.me/55${item.telefone.replace(/\D/g, "")}`}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold"
                >
                  WhatsApp
                </a>
              )}
            </div>
          </div>
        ))}
        {!itens.length && !carregando && (
          <p className="py-10 text-center text-sm text-muted-foreground">
            Nenhuma solicitação pendente. Tudo em dia!
          </p>
        )}
      </div>
    </div>
  );
}

function Integracoes() {
  const [config, setConfig] = useState<SiteConfig>(CONFIG_PADRAO);
  const [msg, setMsg] = useState("");
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const r = await carregarConfigAdmin();
        if (r.config) setConfig({ ...CONFIG_PADRAO, ...(r.config as Partial<SiteConfig>) });
      } catch (e) {
        setMsg((e as Error).message);
      }
    })();
  }, []);

  async function salvar() {
    setSalvando(true);
    setMsg("");
    try {
      await salvarConfigSite({
        data: {
          rastreamento_ativo: config.rastreamento_ativo,
          gtm_id: config.gtm_id,
          ga_id: config.ga_id,
          google_ads_id: config.google_ads_id,
          google_ads_label: config.google_ads_label,
          utmify_pixel_id: config.utmify_pixel_id,
          utmify_ativo: config.utmify_ativo,
          clarity_id: config.clarity_id,
        },
      });
      setMsg("Integrações salvas. Recarregue o site para aplicar.");
    } catch (e) {
      setMsg((e as Error).message);
    }
    setSalvando(false);
  }

  const ok = (v: string, prefixo: string) => v.toUpperCase().startsWith(prefixo);

  return (
    <div className="mt-6 space-y-6">
      <div className="rounded-2xl bg-background p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <div className="mr-auto">
            <h2 className="text-lg font-bold">Integrações de marketing</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Cole aqui os identificadores. Os scripts são carregados automaticamente no site
              quando o rastreamento estiver ativo.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold">
            <input
              type="checkbox"
              checked={config.rastreamento_ativo}
              onChange={(e) => setConfig({ ...config, rastreamento_ativo: e.target.checked })}
            />
            Rastreamento ativo
          </label>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <CampoTexto
            rotulo="Google Tag Manager (ID do contêiner)"
            valor={config.gtm_id}
            onChange={(v) => setConfig({ ...config, gtm_id: v.trim() })}
            previa={
              config.gtm_id
                ? ok(config.gtm_id, "GTM-")
                  ? `Carregando gtm.js?id=${config.gtm_id}`
                  : "Formato esperado: GTM-XXXXXXX"
                : "Não configurado"
            }
          />
          <CampoTexto
            rotulo="Google Analytics 4 (Measurement ID)"
            valor={config.ga_id}
            onChange={(v) => setConfig({ ...config, ga_id: v.trim() })}
            previa={
              config.ga_id
                ? ok(config.ga_id, "G-")
                  ? `gtag('config', '${config.ga_id}')`
                  : "Formato esperado: G-XXXXXXXXXX"
                : "Não configurado"
            }
          />
          <CampoTexto
            rotulo="Google Ads (ID de conversão)"
            valor={config.google_ads_id}
            onChange={(v) => setConfig({ ...config, google_ads_id: v.trim() })}
            previa={
              config.google_ads_id
                ? ok(config.google_ads_id, "AW-")
                  ? `gtag('config', '${config.google_ads_id}')`
                  : "Formato esperado: AW-000000000"
                : "Não configurado"
            }
          />
          <CampoTexto
            rotulo="Google Ads (rótulo da conversão)"
            valor={config.google_ads_label}
            onChange={(v) => setConfig({ ...config, google_ads_label: v.trim() })}
            previa={
              config.google_ads_id && config.google_ads_label
                ? `send_to: ${config.google_ads_id}/${config.google_ads_label}`
                : "Necessário para contar o pedido finalizado como conversão"
            }
          />
          <CampoTexto
            rotulo="Microsoft Clarity (Project ID)"
            valor={config.clarity_id}
            onChange={(v) => setConfig({ ...config, clarity_id: v.trim() })}
            previa={
              config.clarity_id
                ? `Carregando clarity.ms/tag/${config.clarity_id}`
                : "Cole o Project ID em clarity.microsoft.com (ex.: ab12cd34ef)"
            }
          />
        </div>

        <div className="mt-6 rounded-2xl border border-border p-4">
          <label className="inline-flex items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              checked={config.utmify_ativo}
              onChange={(e) => setConfig({ ...config, utmify_ativo: e.target.checked })}
            />
            Ativar UTMify
          </label>
          <div className="mt-4">
            <CampoTexto
              rotulo="UTMify · Pixel ID"
              valor={config.utmify_pixel_id}
              onChange={(v) => setConfig({ ...config, utmify_pixel_id: v.trim() })}
              previa={
                config.utmify_pixel_id
                  ? `window.pixelId = "${config.utmify_pixel_id}" + script de UTMs`
                  : "Cole o Pixel ID gerado no painel da UTMify"
              }
            />
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            A UTMify captura automaticamente utm_source, utm_medium, utm_campaign, utm_content e
            utm_term de quem chega pelos anúncios.
          </p>
        </div>

        <button
          onClick={() => void salvar()}
          disabled={salvando}
          className="mt-6 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60"
        >
          {salvando ? "Salvando…" : "Salvar integrações"}
        </button>
        {msg && <p className="mt-3 text-xs text-primary">{msg}</p>}
      </div>

      <div className="rounded-2xl bg-background p-5 shadow-sm">
        <h3 className="text-base font-bold">Como configurar</h3>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
          <li>
            <b>Google Tag Manager:</b> crie um contêiner em tagmanager.google.com e copie o ID
            GTM-XXXXXXX.
          </li>
          <li>
            <b>Google Analytics:</b> em analytics.google.com, crie uma propriedade GA4 e copie o
            Measurement ID G-XXXXXXXXXX.
          </li>
          <li>
            <b>Google Ads:</b> em Ferramentas → Conversões, crie a conversão “Pedido finalizado” e
            copie o ID (AW-…) e o rótulo.
          </li>
          <li>
            <b>UTMify:</b> em Pixels → Novo pixel, copie o Pixel ID e cole acima.
          </li>
          <li>
            <b>Microsoft Clarity:</b> em clarity.microsoft.com, crie um projeto com o domínio do
            site e copie o Project ID (fica na URL e em Settings → Overview). O Clarity só carrega
            para quem aceitar os cookies de análise.
          </li>
          <li>Ative o interruptor “Rastreamento ativo” e salve.</li>
        </ol>
      </div>
    </div>
  );
}

function LogsPainel({ ehAdmin }: { ehAdmin: boolean }) {
  const [itens, setItens] = useState<RegistroLog[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [busca, setBusca] = useState("");
  const [nivel, setNivel] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [msg, setMsg] = useState("");
  const paginas = Math.max(1, Math.ceil(total / 30));

  async function carregar() {
    setCarregando(true);
    try {
      const r = await listarLogs({ data: { busca, nivel, pagina } });
      setItens(r.itens);
      setTotal(r.total);
    } catch (e) {
      setMsg((e as Error).message);
    }
    setCarregando(false);
  }

  useEffect(() => {
    void carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagina, nivel]);

  async function limpar() {
    if (!confirm("Excluir os logs com mais de 30 dias?")) return;
    await limparLogs({ data: { dias: 30 } });
    await carregar();
  }

  const cor = (n: string) =>
    n === "erro"
      ? "bg-red-100 text-red-700"
      : n === "alerta"
        ? "bg-amber-100 text-amber-700"
        : "bg-primary/10 text-primary";

  return (
    <div className="mt-6 rounded-2xl bg-background p-5 shadow-sm">
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h2 className="text-lg font-bold">Logs do sistema</h2>
          <p className="text-xs text-muted-foreground">
            Histórico de solicitações, validações, edições e acessos ao painel.
          </p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPagina(1);
            void carregar();
          }}
          className="flex items-center gap-2 rounded-full border border-border px-3 py-2"
        >
          <Search className="size-4 text-muted-foreground" />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="evento, descrição ou usuário"
            className="w-52 bg-transparent text-sm outline-none"
          />
        </form>
        <select
          value={nivel}
          onChange={(e) => {
            setPagina(1);
            setNivel(e.target.value);
          }}
          className="rounded-full border border-border bg-background px-4 py-2 text-sm"
        >
          <option value="">Todos os níveis</option>
          <option value="info">Informação</option>
          <option value="alerta">Alerta</option>
          <option value="erro">Erro</option>
        </select>
        <button
          onClick={() => void carregar()}
          className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm"
        >
          <RefreshCw className={`size-4 ${carregando ? "animate-spin" : ""}`} /> Atualizar
        </button>
        {ehAdmin && (
          <button
            onClick={() => void limpar()}
            className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm"
          >
            <Trash2 className="size-4" /> Limpar antigos
          </button>
        )}
      </div>

      {msg && <p className="mt-4 rounded-xl bg-muted px-4 py-2 text-xs">{msg}</p>}

      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead>
            <tr className="text-[10px] font-bold tracking-widest text-muted-foreground">
              <th className="px-3 py-2">QUANDO</th>
              <th className="px-3 py-2">EVENTO</th>
              <th className="px-3 py-2">DESCRIÇÃO</th>
              <th className="px-3 py-2">USUÁRIO</th>
              <th className="px-3 py-2">REFERÊNCIA</th>
            </tr>
          </thead>
          <tbody>
            {itens.map((log) => (
              <tr key={log.id} className="border-t border-border align-top">
                <td className="px-3 py-3 whitespace-nowrap text-xs text-muted-foreground">
                  {formatarDataHora(log.created_at)}
                </td>
                <td className="px-3 py-3">
                  <span className={`rounded-full px-3 py-1 text-[11px] font-semibold ${cor(log.nivel)}`}>
                    {log.evento}
                  </span>
                </td>
                <td className="px-3 py-3">{log.descricao || "—"}</td>
                <td className="px-3 py-3 text-xs">{log.ator_email || "sistema/visitante"}</td>
                <td className="px-3 py-3 font-mono text-[11px] text-muted-foreground">
                  {log.entidade_id || "—"}
                </td>
              </tr>
            ))}
            {!itens.length && (
              <tr>
                <td colSpan={5} className="px-3 py-10 text-center text-muted-foreground">
                  Nenhum registro encontrado.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-5 flex items-center justify-between text-sm">
        <span className="text-muted-foreground">
          {total} registro{total === 1 ? "" : "s"} · página {pagina} de {paginas}
        </span>
        <div className="flex gap-2">
          <button
            disabled={pagina <= 1}
            onClick={() => setPagina((p) => p - 1)}
            className="rounded-full border border-border px-4 py-2 disabled:opacity-40"
          >
            Anterior
          </button>
          <button
            disabled={pagina >= paginas}
            onClick={() => setPagina((p) => p + 1)}
            className="rounded-full border border-border px-4 py-2 disabled:opacity-40"
          >
            Próxima
          </button>
        </div>
      </div>
    </div>
  );
}

function Acessos() {
  const [pendentes, setPendentes] = useState<PedidoAcesso[]>([]);
  const [equipe, setEquipe] = useState<MembroEquipe[]>([]);
  const [eu, setEu] = useState("");
  const [msg, setMsg] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [previos, setPrevios] = useState<AcessoPrevio[]>([]);
  const [novoEmail, setNovoEmail] = useState("");
  const [novoPapel, setNovoPapel] = useState("operador");
  const [salvando, setSalvando] = useState(false);

  async function carregar() {
    setCarregando(true);
    try {
      const dados = await listarAcessos();
      setPendentes(dados.pendentes);
      setEquipe(dados.equipe);
      setPrevios(dados.previos);
      setEu(dados.eu);
      setMsg("");
    } catch (e) {
      setMsg((e as Error).message);
    }
    setCarregando(false);
  }

  useEffect(() => {
    void carregar();
  }, []);

  async function acao(fn: () => Promise<unknown>) {
    try {
      await fn();
      await carregar();
    } catch (e) {
      setMsg((e as Error).message);
    }
  }

  async function criar() {
    if (!novoEmail.trim()) return setMsg("Informe o e-mail da pessoa.");
    setSalvando(true);
    try {
      const r = await criarAcesso({ data: { email: novoEmail, papel: novoPapel } });
      setNovoEmail("");
      setMsg(
        r.liberadoAgora
          ? "Acesso liberado agora. É só a pessoa entrar com o Google."
          : "E-mail autorizado. O acesso é liberado assim que a pessoa entrar com o Google.",
      );
      await carregar();
    } catch (e) {
      setMsg((e as Error).message);
    }
    setSalvando(false);
  }

  return (
    <div className="mt-6 space-y-6">
      <div className="rounded-2xl bg-background p-5 shadow-sm">
        <h2 className="text-base font-bold">Criar acesso</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Coloque o e-mail do Google da pessoa e escolha o tipo de acesso.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <input
            value={novoEmail}
            onChange={(e) => setNovoEmail(e.target.value)}
            placeholder="pessoa@gmail.com"
            type="email"
            className="min-w-[240px] flex-1 rounded-xl border border-border bg-background px-4 py-2.5 text-sm"
          />
          <select
            value={novoPapel}
            onChange={(e) => setNovoPapel(e.target.value)}
            className="rounded-xl border border-border bg-background px-4 py-2.5 text-sm"
          >
            <option value="operador">Operador</option>
            <option value="admin">Administrador</option>
          </select>
          <button
            onClick={() => void criar()}
            disabled={salvando}
            className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          >
            {salvando ? "Criando…" : "Criar acesso"}
          </button>
        </div>
        {previos.length > 0 && (
          <ul className="mt-4 space-y-2">
            {previos.map((p) => (
              <li
                key={p.email}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3"
              >
                <span className="text-sm">
                  {p.email} · <span className="text-muted-foreground">{p.papel}</span> · aguardando
                  primeiro login
                </span>
                <button
                  onClick={() => void acao(() => removerAcessoPrevio({ data: { email: p.email } }))}
                  className="rounded-full border border-border px-4 py-1.5 text-xs font-semibold text-destructive"
                >
                  Cancelar
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-2xl bg-background p-5 shadow-sm">
        <h2 className="text-base font-bold">Pedidos de acesso</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Contas Google que entraram no painel e aguardam a sua autorização.
        </p>
        {msg && <p className="mt-3 text-xs text-destructive">{msg}</p>}
        {carregando ? (
          <p className="mt-4 text-sm text-muted-foreground">Carregando…</p>
        ) : pendentes.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">Nenhum pedido pendente.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {pendentes.map((p) => (
              <li
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4"
              >
                <div>
                  <p className="text-sm font-semibold">{p.nome || p.email}</p>
                  <p className="text-xs text-muted-foreground">
                    {p.email} · pedido em {formatarDataHora(p.created_at)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() =>
                      void acao(() =>
                        aprovarAcesso({ data: { userId: p.user_id, papel: "operador" } }),
                      )
                    }
                    className="rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"
                  >
                    Liberar como operador
                  </button>
                  <button
                    onClick={() =>
                      void acao(() =>
                        aprovarAcesso({ data: { userId: p.user_id, papel: "admin" } }),
                      )
                    }
                    className="rounded-full border border-border px-4 py-2 text-xs font-semibold"
                  >
                    Liberar como admin
                  </button>
                  <button
                    onClick={() => void acao(() => recusarAcesso({ data: { userId: p.user_id } }))}
                    className="rounded-full border border-border px-4 py-2 text-xs font-semibold text-destructive"
                  >
                    Recusar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-2xl bg-background p-5 shadow-sm">
        <h2 className="text-base font-bold">Equipe com acesso</h2>
        <ul className="mt-4 space-y-3">
          {equipe.map((m) => (
            <li
              key={m.user_id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4"
            >
              <div>
                <p className="text-sm font-semibold">{m.email}</p>
                <p className="text-xs text-muted-foreground">{m.papeis.join(", ")}</p>
              </div>
              {m.user_id === eu ? (
                <span className="text-xs text-muted-foreground">Você</span>
              ) : (
                <button
                  onClick={() => void acao(() => revogarAcesso({ data: { userId: m.user_id } }))}
                  className="rounded-full border border-border px-4 py-2 text-xs font-semibold text-destructive"
                >
                  Remover acesso
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

