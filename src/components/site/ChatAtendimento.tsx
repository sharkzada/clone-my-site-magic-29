import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { Camera, ChevronLeft, ClipboardList, FileText, Headset, Loader2, LogOut, MessageCircle, Moon, Paperclip, Send, Sparkles as Estrela, Sun, UserPlus, X } from "lucide-react";
import { criarEncaminhamento } from "@/lib/encaminhamentos.functions";
import { notificar } from "@/lib/notificar";
import { comprimirImagem, lerPdfComoDataUrl } from "@/lib/imagem-chat";
import { AvisoNotificacoes } from "./AvisoNotificacoes";
import { PedidoChatCard } from "./PedidoChatCard";
import { EncaminhamentoPedidoCard } from "./EncaminhamentoPedidoCard";
import { CobrancaChatCard } from "./CobrancaChatCard";
import { AnexoPdfChat } from "./AnexoPdfChat";
import { supabase } from "@/integrations/supabase/client";
import { chatPaciente, type MensagemChat } from "@/lib/chat.functions";
import { HOSPITAIS } from "@/lib/hospitais";
import { ESTADOS } from "@/lib/localidades";
import { buscarCep, formatarCep } from "@/lib/viacep";
import { useCidades } from "@/lib/useCidades";
import { ePortalConsulta } from "@/lib/portal-consulta";
import { ehPaginaInstitucional } from "@/lib/pagina-institucional";
import { MEDICO_PADRAO } from "@/lib/encaminhamento-tipos";
import { MarcaIcone, MARCA } from "@/components/site/BrandLogo";
import {
  abrirWhatsappAtendimento,
  linkWhatsappAtendimento,
  MSG_WHATSAPP_ATENDIMENTO,
  MSG_WHATSAPP_ENCAMINHAMENTO,
  MSG_WHATSAPP_EXAMES,
  usePrecosDias,
  useSiteConfig,
} from "@/lib/site-config";
import { conversaoContatoWhatsApp } from "@/components/site/Rastreamento";
import { EVT_ABRIR_MENU_WPP } from "@/lib/menu-atendimento-wpp";

/** Cabeçalho clínico do chat (hoje uma médica; depois pode vir do plantão). */
const MEDICA_CHAT = {
  titulo: `Dra. ${MEDICO_PADRAO.medico_nome}`,
};

const CHAVE_TOKEN = "validdoc_chat_token";
const CHAVE_OP = "validdoc_op";
const CHAVE_ATIVO = "validdoc_chat_ativo";
/** Preferência só do chat (não afeta documentos / resto do app). */
const CHAVE_TEMA_CHAT = "validdoc_chat_tema";

type TemaChat = "claro" | "escuro";

const TEMAS = {
  escuro: {
    shell: "bg-[#0b141a]",
    header: "bg-[#075e54] text-white",
    headerBtn: "hover:bg-white/10",
    avatar: "bg-[#128c7e] ring-white/20",
    sub: "text-white/80",
    tabs: "border-white/5 bg-[#1f2c34]",
    tabOn: "bg-[#00a884] text-white",
    tabOff: "text-white/60",
    fundo: "#0b141a",
    padrao:
      "url(\"data:image/svg+xml,%3Csvg width='60' height='60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%23ffffff' fill-opacity='0.03'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/svg%3E\")",
    aviso: "bg-[#182229] text-[#8696a0]",
    bolhaIn: "bg-[#202c33] text-[#e9edef]",
    bolhaOut: "bg-[#005c4b] text-[#e9edef]",
    divisor: "bg-[#00a884]/40",
    divisorTxt: "bg-[#00a884]/20 text-[#00a884]",
    nova: "bg-[#182229] text-[#8696a0]",
    linha: "bg-white/10",
    rodape: "border-white/5 bg-[#1f2c34]",
    acaoBox: "border-white/5 bg-[#1f2c34]",
    input: "bg-[#2a3942] text-[#e9edef] placeholder:text-[#8696a0]",
    iconMuted: "text-[#8696a0]",
    send: "bg-[#00a884] text-white",
    checkLida: "text-[#53bdeb]",
    hora: "text-white/45",
    opcaoBox: "border-white/5 bg-[#1f2c34]",
    btnPrim: "bg-[#00a884] text-white",
    btnSec: "border-[#00a884]/50 bg-[#00a884]/10 text-[#00a884]",
    btnTer: "border-white/15 text-[#e9edef]",
    btnMuted: "text-[#8696a0]",
    chipOff: "border-[#00a884]/40 text-[#00a884]",
    chipOn: "border-[#00a884] bg-[#00a884] text-white",
  },
  claro: {
    shell: "bg-[#efeae2]",
    header: "bg-[#0f766e] text-white",
    headerBtn: "hover:bg-white/10",
    avatar: "bg-teal-600 ring-white/30",
    sub: "text-white/85",
    tabs: "border-teal-900/10 bg-white",
    tabOn: "bg-teal-700 text-white",
    tabOff: "text-slate-500",
    fundo: "#efeae2",
    padrao:
      "url(\"data:image/svg+xml,%3Csvg width='60' height='60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%23000000' fill-opacity='0.04'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/svg%3E\")",
    aviso: "bg-white/90 text-slate-500",
    bolhaIn: "bg-white text-slate-800",
    bolhaOut: "bg-[#d9fdd3] text-slate-800",
    divisor: "bg-teal-600/30",
    divisorTxt: "bg-teal-100 text-teal-800",
    nova: "bg-white/80 text-slate-500",
    linha: "bg-slate-300/60",
    rodape: "border-slate-200 bg-[#f0f2f5]",
    acaoBox: "border-slate-200 bg-white",
    input: "bg-white text-slate-800 placeholder:text-slate-400 border border-slate-200",
    iconMuted: "text-slate-500",
    send: "bg-teal-700 text-white",
    checkLida: "text-sky-500",
    hora: "text-slate-500/70",
    opcaoBox: "border-slate-200 bg-white",
    btnPrim: "bg-teal-700 text-white",
    btnSec: "border-2 border-teal-600 bg-teal-50 text-teal-800",
    btnTer: "border border-slate-200 text-slate-800",
    btnMuted: "text-slate-500",
    chipOff: "border-teal-600/40 text-teal-700",
    chipOn: "border-teal-700 bg-teal-700 text-white",
  },
} as const;

type Canal = "atestado" | "suporte" | "encaminhamento";
type Bot = { id: string; texto: string; acao?: "formulario" | "atendente" | "whatsapp" };

/** Ficha completa do pedido — enviada no chat pra equipe, oculta na tela do paciente. */
function ehResumoPedidoSoMedico(texto: string | null | undefined) {
  const t = String(texto ?? "").trim();
  if (!t) return false;
  if (
    t.startsWith("📋 PEDIDO") ||
    t.startsWith("⭐ PEDIDO") ||
    t.startsWith("🩺 PEDIDO")
  ) {
    return true;
  }
  // Fallback: bloco com vários campos sensíveis (histórico antigo sem emoji).
  const linhas = t.split("\n").length;
  return linhas >= 5 && /CPF\s*:/i.test(t) && /(Telefone|Nome)\s*:/i.test(t);
}

type Pergunta = { chave: string; rotulo: string; texto: string; opcoes?: string[]; multi?: boolean; pular?: boolean };
const PERGUNTAS_BASE: Pergunta[] = [
  { chave: "problema", rotulo: "Problema", texto: "Qual o seu problema de saúde?", opcoes: ["Gastroenterite", "Sintoma de coronavírus", "Estresse", "Enxaqueca", "Dor nas costas", "Cólica menstrual", "Cistite", "Resfriado / gripe", "Outros"] },
  { chave: "diagnostico", rotulo: "Já diagnosticado por médico", texto: "Um médico já te diagnosticou essa doença pessoalmente?", opcoes: ["Sim", "Não", "Talvez"] },
  { chave: "sintomas", rotulo: "Sintomas", texto: "Quais sintomas você está sentindo? Toque em todos que tiver e depois em \"Pronto\".", opcoes: ["Febre", "Náusea", "Diarreia", "Tosse sem catarro", "Tosse com catarro", "Mal-estar", "Fadiga", "Pressão arterial elevada", "O corpo não pode se mover livremente", "Evento estressante na vida", "Distúrbio do sono"], multi: true },
  { chave: "detalhes", rotulo: "Detalhes", texto: "Quer contar mais algum detalhe? Pode escrever abaixo.", pular: true },
  { chave: "inicio", rotulo: "Início dos sintomas", texto: "Quando os sintomas começaram?", opcoes: ["Hoje", "Ontem", "Há 2 dias", "Há 3 dias ou mais"] },
  { chave: "dias", rotulo: "Dias de afastamento", texto: "De quantos dias de afastamento você precisa? O valor da consulta aparece em cada opção 👇", opcoes: ["1", "2", "3", "5", "7", "10", "14", "15"] },
  { chave: "hospital", rotulo: "Hospital/unidade", texto: "Tem preferência de hospital ou unidade? Escolha abaixo ou pule.", opcoes: HOSPITAIS.map((h) => h.rotulo), pular: true },
  { chave: "nome", rotulo: "Nome completo", texto: "Qual o seu nome completo?" },
  { chave: "cpf", rotulo: "CPF", texto: "Qual o seu CPF?" },
  { chave: "nascimento", rotulo: "Nascimento", texto: "Qual a sua data de nascimento?" },
  { chave: "telefone", rotulo: "Telefone", texto: "Qual o seu telefone com DDD?" },
  { chave: "cidade", rotulo: "CEP / Cidade", texto: "Agora digite seu CEP — é obrigatório e define a cidade e o estado que vão no endereço do seu atestado. 🏠" },
];
const PERGUNTAS_PERSONALIZADO: Pergunta[] = [
  { chave: "finalidade", rotulo: "Para onde é", texto: "Para onde é o atestado personalizado?", opcoes: ["Escola / faculdade", "Trabalho", "Outro"] },
  { chave: "descricao", rotulo: "O que precisa", texto: "Descreva como você precisa do atestado (hospital, logo, textos, datas…). Se tiver um modelo, pode mandar foto pela câmera 📷.", pular: true },
];
const PERGUNTAS_ENCAMINHAMENTO: Pergunta[] = [
  { chave: "nome", rotulo: "Nome completo", texto: "Qual o nome completo do paciente?" },
  { chave: "sexo", rotulo: "Sexo", texto: "Qual o sexo?", opcoes: ["F", "M", "N"] },
  { chave: "cpf", rotulo: "CPF", texto: "Qual o CPF do paciente?" },
];
type Roteiro = {
  tipo: "padrao" | "personalizado" | "encaminhamento";
  perguntas: Pergunta[];
  passo: number;
  respostas: Record<string, string>;
  selecionados: string[];
};

/** Abre o chat de qualquer lugar do site, opcionalmente com uma mensagem pronta. */
export function abrirChat(opts: { mensagem?: string; operador?: string; canal?: Canal } = {}) {
  if (opts.operador) localStorage.setItem(CHAVE_OP, opts.operador);
  window.dispatchEvent(new CustomEvent("abrir-chat", { detail: opts }));
}

function token() {
  let t = localStorage.getItem(CHAVE_TOKEN);
  if (!t) {
    t = crypto.randomUUID() + crypto.randomUUID();
    localStorage.setItem(CHAVE_TOKEN, t);
  }
  return t;
}

const hora = (d: string) => new Date(d).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

export function ChatAtendimento({
  embutido = false,
  iniciarTick = 0,
  iniciarTipo = "padrao",
  onSair,
}: {
  embutido?: boolean;
  iniciarTick?: number;
  /** Quando iniciarTick muda, inicia este fluxo no robô. */
  iniciarTipo?: "padrao" | "encaminhamento" | "suporte_medico";
  onSair?: () => void;
}) {
  const caminho = useRouterState({ select: (s) => s.location.pathname });
  const config = useSiteConfig();
  const precosDias = usePrecosDias();
  const [aberto, setAberto] = useState(embutido);
  const [menuWpp, setMenuWpp] = useState(false);

  useEffect(() => {
    const abrir = () => setMenuWpp(true);
    window.addEventListener(EVT_ABRIR_MENU_WPP, abrir);
    return () => window.removeEventListener(EVT_ABRIR_MENU_WPP, abrir);
  }, []);

  function chamarWhatsappDoutora(texto?: string) {
    abrirWhatsappAtendimento(config, texto);
  }
  const [tema, setTema] = useState<TemaChat>(() => {
    if (typeof window === "undefined") return "claro";
    return localStorage.getItem(CHAVE_TEMA_CHAT) === "escuro" ? "escuro" : "claro";
  });
  const t = TEMAS[tema];
  const [canal, setCanal] = useState<Canal>("atestado");
  const canalRef = useRef<Canal>("atestado");
  canalRef.current = canal;
  const [msgs, setMsgs] = useState<MensagemChat[]>([]);
  const [operador, setOperador] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [aguardando, setAguardando] = useState(false);
  const [bot, setBot] = useState<Bot[]>([]);
  const [naoLidas, setNaoLidas] = useState(0);
  const [pedido, setPedido] = useState<{ codigo: string; pago: boolean } | null>(null);

  function alternarTema() {
    setTema((atual) => {
      const prox: TemaChat = atual === "escuro" ? "claro" : "escuro";
      localStorage.setItem(CHAVE_TEMA_CHAT, prox);
      return prox;
    });
  }
  const [encaminhamento, setEncaminhamento] = useState<{
    codigo: string;
    pago: boolean;
    validado: boolean;
  } | null>(null);
  const [cobrancas, setCobrancas] = useState<
    { codigo: string; valor: number; descricao: string; pago: boolean; pagamento_status: string }[]
  >([]);
  const navigate = useNavigate();
  const [ocultarPedido, setOcultarPedido] = useState<string | null>(null);
  const [ocultarEncaminhamento, setOcultarEncaminhamento] = useState<string | null>(null);
  const [inicioNovaConversa, setInicioNovaConversa] = useState<string | null>(null);
  const [logado, setLogado] = useState(false);
  const logadoRef = useRef(false);
  logadoRef.current = logado;
  /** Chat flutuante do site: sem conta não manda mensagem nem solicita. */
  const precisaConta = !embutido && !logado;
  const pagoAntes = useRef<boolean | null>(null);

  function urlAuthChat() {
    return "/auth?voltar=" + encodeURIComponent("/minha-conta");
  }

  function irCriarConta() {
    window.location.href = urlAuthChat();
  }

  const encPagoAntes = useRef<boolean | null>(null);
  const [roteiro, setRoteiro] = useState<Roteiro | null>(null);
  const [cidadeUfSel, setCidadeUfSel] = useState("");
  const [cidadeSel, setCidadeSel] = useState("");
  const [cepBusca, setCepBusca] = useState("");
  const [cepMsg, setCepMsg] = useState("");
  const [cepCarregando, setCepCarregando] = useState(false);
  const [cepValido, setCepValido] = useState("");
  const [cepFalhou, setCepFalhou] = useState(false);
  const [cepRua, setCepRua] = useState("");
  const { cidades: cidadesUf, carregando: carregandoCidades } = useCidades(cidadeUfSel);
  const pergunta = roteiro ? roteiro.perguntas[roteiro.passo] : undefined;
  const quantidadeSelecionada = roteiro?.selecionados.length ?? 0;

  // Divisor "Mensagens novas": separa o que a pessoa já viu do que chegou depois.
  const [divisorId, setDivisorId] = useState<string | null>(null);
  const divisorPronto = useRef(false);
  const vistoEm = useRef<string>(typeof window !== "undefined" ? localStorage.getItem("validdoc_visto_" + canalRef.current) ?? "" : "");

  // Troca de conversa só por clique nas abas (Solicitar ⇄ Suporte) — sem arraste.
  const abaAtiva: "atestado" | "suporte" = canal === "suporte" ? "suporte" : "atestado";

  async function aoDigitarCep(valor: string) {
    const formatado = formatarCep(valor);
    setCepBusca(formatado);
    const digitos = formatado.replace(/\D/g, "");
    if (digitos.length !== 8) {
      setCepMsg("");
      setCepValido("");
      setCepFalhou(false);
      setCepRua("");
      return;
    }
    setCepCarregando(true);
    const dados = await buscarCep(digitos);
    setCepCarregando(false);
    if (!dados || !dados.cidade || !dados.uf) {
      // CEP que não existe: libera o seletor manual como reserva.
      setCepValido("");
      setCepFalhou(true);
      setCidadeUfSel("");
      setCidadeSel("");
      setCepRua("");
      setCepMsg("CEP não encontrado — escolha o estado e a cidade abaixo.");
      return;
    }
    // CEP preenche só cidade e estado (sem rua/bairro no atestado).
    setCepMsg("");
    setCepValido(formatado);
    setCidadeUfSel(dados.uf);
    setCidadeSel(dados.cidade);
    setCepRua("");
  }
  const fim = useRef<HTMLDivElement>(null);
  const conversaRef = useRef<HTMLDivElement>(null);
  const ultimaEquipe = useRef<string | null | undefined>(undefined);
  const abertoRef = useRef(aberto);
  abertoRef.current = aberto;

  const chamar = useCallback(async (t?: string, atendente = false, imagem?: string, personalizado = false, pedido?: Record<string, string>, anexo?: string) => {
    const { data } = await supabase.auth.getSession();
    const r = await chatPaciente({
      data: {
        token: token(),
        jwt: data.session?.access_token ?? "",
        operador: localStorage.getItem(CHAVE_OP) ?? "",
        texto: t ?? "",
        atendente,
        imagem: imagem ?? "",
        anexo: anexo ?? "",
        personalizado,
        canal: canalRef.current,
        ...(pedido ? { pedido } : {}),
      },
    });
    if (t || atendente || imagem || anexo) localStorage.setItem(CHAVE_ATIVO, "1");
    const equipe = r.mensagens.filter((m) => m.autor === "equipe");
    const ultima = equipe[equipe.length - 1]?.id ?? null;
    if (ultimaEquipe.current !== undefined && ultima && ultima !== ultimaEquipe.current) {
      const nova = equipe[equipe.length - 1]!;
      if (!abertoRef.current || document.hidden) {
        notificar(nova.autor_nome || "Atendimento Clicou Consulta", nova.texto.slice(0, 120) || "📷 Foto");
      }
      if (!abertoRef.current) setNaoLidas((n) => n + 1);
    }
    ultimaEquipe.current = ultima;
    setMsgs(r.mensagens);
    if (!divisorPronto.current) {
      divisorPronto.current = true;
      const visto = vistoEm.current;
      const primeiraNova = visto ? r.mensagens.find((m) => m.created_at > visto) : undefined;
      setDivisorId(primeiraNova?.id ?? null);
      localStorage.setItem("validdoc_visto_" + canalRef.current, new Date().toISOString());
    }
    setLogado(Boolean(data.session));
    setPedido(r.pedido ?? null);
    if (r.pedido) {
      if (pagoAntes.current === false && r.pedido.pago) {
        notificar("Pagamento confirmado!", "Seu atestado original já está no chat e fica salvo no Histórico de atestados da sua conta.", {
          tag: "pagamento-ok",
          som: "cash",
        });
      }
      pagoAntes.current = r.pedido.pago;
    }
    setCobrancas(r.cobrancas ?? []);
    setOperador(r.operador);
    setAguardando(r.aguardando);
    return r;
  }, []);

  function trocarCanal(c: Canal) {
    if (c === canalRef.current) return;
    canalRef.current = c;
    setCanal(c);
    setMsgs([]); setBot([]); setRoteiro(null); setAguardando(false); setTexto("");
    setEncaminhamento(null);
    ultimaEquipe.current = undefined;
    divisorPronto.current = false;
    vistoEm.current = localStorage.getItem("validdoc_visto_" + c) ?? "";
    setDivisorId(null);
    void chamar().catch(() => {});
  }

  const falar = (texto: string, meu = false, acao?: Bot["acao"]) =>
    setBot((b) => [...b, { id: crypto.randomUUID(), texto: meu ? texto + "\u0000" : texto, acao }]);

  /** Atendimento humano vai para o WhatsApp da doutora (DDD 21), não para a fila do webchat. */
  const falarComAtendente = useCallback(() => {
    chamarWhatsappDoutora("Olá, Dra.! Preciso de atendimento. Vim pelo site.");
    setBot((b) => [
      ...b,
      {
        id: crypto.randomUUID(),
        texto:
          "Atendimento humano é pelo WhatsApp da doutora 💚 Já abri a conversa. Se não abrir, toque no botão abaixo.",
        acao: "whatsapp" as const,
      },
    ]);
  }, [config]);

  async function exigirConta(): Promise<boolean> {
    if (embutido) return true;
    const { data: s } = await supabase.auth.getSession();
    if (s.session) {
      setLogado(true);
      return true;
    }
    setLogado(false);
    return false;
  }

  /** Suporte médico → WhatsApp da doutora. */
  const falarComSuporteMedico = useCallback(() => {
    chamarWhatsappDoutora(
      "Olá, Dra.! Vim pelo site Clicou Consulta e gostaria de atendimento / suporte médico.",
    );
    setRoteiro(null);
    setBot([
      {
        id: crypto.randomUUID(),
        texto:
          "Perfeito! O atendimento é pelo WhatsApp da doutora (21) 97924-0665. Já abri o WhatsApp pra você — se não abriu, toque no botão verde. 💚\n\nA conta no site continua pra solicitar atestado, exames e documentos.",
        acao: "whatsapp",
      },
    ]);
  }, [config]);

  async function iniciar(tipo: "padrao" | "personalizado" | "encaminhamento") {
    if (!(await exigirConta())) {
      falar("Para iniciar o atendimento, crie sua conta — é grátis, com e-mail e senha ou Google. 🔐");
      return;
    }
    if (pedido) {
      setOcultarPedido(pedido.codigo);
      setInicioNovaConversa(new Date().toISOString());
    }
    if (encaminhamento) {
      setOcultarEncaminhamento(encaminhamento.codigo);
      setInicioNovaConversa(new Date().toISOString());
    }
    setBot([]);
    if (tipo === "encaminhamento") {
      canalRef.current = "encaminhamento";
      setCanal("encaminhamento");
      setMsgs([]);
      ultimaEquipe.current = undefined;
      divisorPronto.current = false;
      vistoEm.current = localStorage.getItem("validdoc_visto_encaminhamento") ?? "";
      setDivisorId(null);
      falar("Solicitar encaminhamento", true);
      falar(
        "Perfeito! Vou anotar os dados do paciente. Em seguida a médica assume o atendimento — o texto do documento depende de cada situação (encaminhamento, relatório, receita, solicitação de exame etc.).",
      );
      falar(PERGUNTAS_ENCAMINHAMENTO[0]!.texto);
      setRoteiro({ tipo, perguntas: PERGUNTAS_ENCAMINHAMENTO, passo: 0, respostas: {}, selecionados: [] });
      void chamar().catch(() => {});
      return;
    }
    if (canalRef.current === "encaminhamento") {
      canalRef.current = "atestado";
      setCanal("atestado");
      setMsgs([]);
      ultimaEquipe.current = undefined;
      divisorPronto.current = false;
      vistoEm.current = localStorage.getItem("validdoc_visto_atestado") ?? "";
      setDivisorId(null);
      void chamar().catch(() => {});
    }
    const perguntas = tipo === "padrao" ? PERGUNTAS_BASE : [...PERGUNTAS_PERSONALIZADO, ...PERGUNTAS_BASE];
    falar(tipo === "padrao" ? "Quero iniciar atendimento!" : "Atendimento personalizado!", true);
    falar(
      tipo === "padrao"
        ? "Ótimo! Vou te fazer algumas perguntas rapidinhas aqui mesmo, e o atendente já recebe tudo pronto. 😉"
        : "Perfeito! ⭐ Vou anotar tudo e avisar o atendente que é um atestado personalizado.",
    );
    falar(perguntas[0]!.texto);
    setRoteiro({ tipo, perguntas, passo: 0, respostas: {}, selecionados: [] });
  }

  // Máscaras automáticas: CPF, telefone, RG e CEP se formatam enquanto a pessoa digita.
  function mascara(chave: string, valor: string): string {
    const d = valor.replace(/\D/g, "");
    if (chave === "cpf")
      return d.slice(0, 11).replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
    if (chave === "telefone") {
      const t = d.slice(0, 11);
      if (t.length <= 2) return t.length ? `(${t}` : "";
      if (t.length <= 6) return `(${t.slice(0, 2)}) ${t.slice(2)}`;
      if (t.length <= 10) return `(${t.slice(0, 2)}) ${t.slice(2, 6)}-${t.slice(6)}`;
      return `(${t.slice(0, 2)}) ${t.slice(2, 7)}-${t.slice(7)}`;
    }
    return valor;
  }

  function formatarPreco(preco: number) {
    return `R$ ${preco.toFixed(2).replace(".", ",")}`;
  }

  async function responder(valor: string) {
    if (!roteiro || !pergunta) return;
    // A data de nascimento chega em AAAA-MM-DD do seletor; mostra como DD/MM/AAAA.
    let br =
      pergunta.chave === "nascimento"
        ? valor.trim().replace(/^(\d{4})-(\d{2})-(\d{2})$/, "$3/$2/$1")
        : valor.trim();
    // Dias: grava só o número (backend), mas mostra o preço na bolha.
    let gravar = br || "—";
    if (pergunta.chave === "dias") {
      const n = Math.min(30, Math.max(1, parseInt(br, 10) || 1));
      gravar = String(n);
      const preco = precosDias.find((p) => p.dias === n)?.preco;
      br = preco != null
        ? `${n} ${n === 1 ? "dia" : "dias"} — ${formatarPreco(preco)}`
        : `${n} ${n === 1 ? "dia" : "dias"}`;
    }
    const v = br || "—";
    falar(v, true);
    const respostas = { ...roteiro.respostas, [pergunta.chave]: pergunta.chave === "dias" ? gravar : v };
    // O CEP vai no pedido; cidade/UF no atestado — sem rua/bairro.
    if (pergunta.chave === "cidade" && cepValido) {
      respostas["cep"] = cepValido;
    }
    const proximo = roteiro.passo + 1;
    if (proximo < roteiro.perguntas.length) {
      falar(roteiro.perguntas[proximo]!.texto);
      setRoteiro({ ...roteiro, passo: proximo, respostas, selecionados: [] });
      return;
    }
    setRoteiro(null);
    if (roteiro.tipo === "encaminhamento") {
      setEnviando(true);
      try {
        canalRef.current = "encaminhamento";
        setCanal("encaminhamento");
        // Só cadastra os dados do paciente — texto/tipo do documento a médica preenche no painel.
        const enc = await criarEncaminhamento({
          data: {
            pacienteNome: respostas["nome"] ?? "",
            pacienteSexo: respostas["sexo"] ?? "",
            pacienteCpf: (respostas["cpf"] ?? "").replace(/\D/g, ""),
            textoDeclaracao: "",
          },
        });
        // Sem prévia/Pix automático: médico assume e edita tudo antes de liberar.
        setEncaminhamento(null);
        const resumo = [
          "🩺 PEDIDO — AGUARDANDO MÉDICA",
          `Código: ${enc.codigo}`,
          ...roteiro.perguntas.map((p) => `${p.rotulo}: ${respostas[p.chave] ?? "—"}`),
          "A descrição depende da situação (encaminhamento, relatório, receita, exame…). Médica assume o chat.",
        ].join("\n");
        setBot([]); // limpa Q&A na tela do paciente; resumo segue no CRM da equipe
        await chamar(resumo, true);
        setEncaminhamento(null); // garante: sem prévia/Pix até a médica preencher o texto
        falar(
          "Pronto! ✅ Seus dados foram registrados. Agora a doutora vai assumir este atendimento, porque o documento depende de cada caso — pode ser encaminhamento, relatório médico, receita, solicitação de exame etc. Ela monta o texto certinho e te orienta aqui no chat sobre a prévia e o pagamento.",
        );
      } catch (e) {
        const detalhe = e instanceof Error && e.message ? ` (${e.message})` : "";
        falar(`Não consegui registrar o pedido agora${detalhe}. Tente de novo em instantes.`);
      } finally {
        setEnviando(false);
      }
      return;
    }
    const personalizado = roteiro.tipo === "personalizado";
    const resumo = [
      personalizado ? "⭐ PEDIDO DE ATESTADO PERSONALIZADO" : "📋 PEDIDO DE ATESTADO",
      ...roteiro.perguntas.map((p) => `${p.rotulo}: ${respostas[p.chave] ?? "—"}`),
      ...(respostas["cep"] ? [`Endereço: ${respostas["cidade"] ?? "—"}`] : []),
    ].join("\n");
    setEnviando(true);
    try {
      // Sem entrar na fila do operador: o paciente só precisa pagar o Pix.
      // Fila de atendente fica para "Suporte médico" / pedido explícito de ajuda.
      // Resumo completo vai pro CRM; na tela do paciente some (filtro + limpa Q&A).
      setBot([]);
      await chamar(resumo, false, undefined, personalizado, respostas);
      falar("Prontinho! ✅ Seu pedido foi registrado. Veja abaixo a prévia do atestado e toque em \"Pagar agora\" para gerar o Pix (QR Code e copia e cola). Assim que o pagamento for confirmado, o original assinado aparece aqui no chat. Se precisar de ajuda, use Suporte médico.");
    } catch {
      falar("Não consegui enviar agora. Tente de novo em instantes.");
    } finally {
      setEnviando(false);
    }
  }

  function opcao(tipo: "fazer" | "atendente" | "personalizado" | "encaminhamento" | "suporte_medico") {
    if (tipo === "atendente" || tipo === "suporte_medico") return void falarComSuporteMedico();
    if (tipo === "encaminhamento") return void iniciar("encaminhamento");
    void iniciar(tipo === "fazer" ? "padrao" : "personalizado");
  }

  /** Após envio: 3 puxadas rápidas pra pegar resposta/status sem F5. */
  function puxarEmRajada() {
    for (const ms of [1500, 3500, 7000]) {
      window.setTimeout(() => void chamar().catch(() => {}), ms);
    }
  }

  const enviar = useCallback(
    async (t: string) => {
      if (!t.trim()) return;
      if (!embutido) {
        const { data: s } = await supabase.auth.getSession();
        if (!s.session) {
          setLogado(false);
          falar("Para enviar mensagem, crie sua conta — aí o atendimento e o documento ficam salvos pra você. 🔐");
          return;
        }
        setLogado(true);
      }
      setEnviando(true);
      try {
        await chamar(t, canalRef.current === "suporte" && !aguardando);
        setTexto("");
        puxarEmRajada();
      } finally {
        setEnviando(false);
      }
    },
    [chamar, aguardando, embutido],
  );

  const fotoRef = useRef<HTMLInputElement>(null);
  const pdfRef = useRef<HTMLInputElement>(null);
  async function enviarFoto(f: File | undefined) {
    if (!f) return;
    if (!(await exigirConta())) {
      falar("Para enviar foto, crie sua conta. 🔐");
      return;
    }
    setEnviando(true);
    try {
      await chamar(texto.trim() || undefined, false, await comprimirImagem(f));
      setTexto("");
      puxarEmRajada();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Não foi possível enviar a foto.");
    } finally {
      setEnviando(false);
      if (fotoRef.current) fotoRef.current.value = "";
    }
  }
  async function enviarPdf(f: File | undefined) {
    if (!f) return;
    if (!(await exigirConta())) {
      falar("Para enviar PDF, crie sua conta. 🔐");
      return;
    }
    setEnviando(true);
    try {
      const anexo = await lerPdfComoDataUrl(f);
      await chamar(texto.trim() || "📄 Documento PDF", false, undefined, false, undefined, anexo);
      setTexto("");
      puxarEmRajada();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Não foi possível enviar o PDF.");
    } finally {
      setEnviando(false);
      if (pdfRef.current) pdfRef.current.value = "";
    }
  }

  // Assim que o atendente responde, somem as mensagens automáticas e a conversa segue normal.
  const atendido = msgs.some((m) => m.autor === "equipe");
  // Resumo com CPF/endereço fica só pro médico no CRM — no chat do paciente é feio e expõe dado.
  const mensagensVisiveis = (inicioNovaConversa
    ? msgs.filter((m) => m.created_at >= inicioNovaConversa)
    : msgs
  ).filter((m) => !ehResumoPedidoSoMedico(m.texto));

  useEffect(() => {
    const h = (e: Event) => {
      const d = (e as CustomEvent<{ mensagem?: string; canal?: Canal }>).detail ?? {};
      setAberto(true);
      if (d.canal) trocarCanal(d.canal);
      if (d.mensagem) void enviar(d.mensagem);
    };
    window.addEventListener("abrir-chat", h);
    return () => window.removeEventListener("abrir-chat", h);
  }, [enviar]);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setLogado(Boolean(data.session)));
    const { data } = supabase.auth.onAuthStateChange((_ev, session) => {
      setLogado(Boolean(session));
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (aberto) setNaoLidas(0);
    const ativo = aberto || embutido || localStorage.getItem(CHAVE_ATIVO) === "1";
    if (!ativo) return;
    // Sem conta no chat do site: não cria conversa de convidado em background.
    if (!embutido && !logadoRef.current) {
      void supabase.auth.getSession().then(({ data }) => {
        if (data.session) {
          setLogado(true);
          void chamar().catch(() => {});
        }
      });
      return;
    }
    void chamar().catch(() => {});
    // Aberto/embutido: 2,5s; em segundo plano: 8s — sem precisar F5 pra ver resposta.
    const ms = aberto || embutido ? 2500 : 8000;
    const id = setInterval(() => void chamar().catch(() => {}), ms);
    const aoFocar = () => {
      if (document.visibilityState === "visible") void chamar().catch(() => {});
    };
    window.addEventListener("focus", aoFocar);
    document.addEventListener("visibilitychange", aoFocar);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", aoFocar);
      document.removeEventListener("visibilitychange", aoFocar);
    };
  }, [aberto, embutido, chamar, logado]);

  // Auto-scroll bem contido: durante o roteiro NÃO rola (opções já estão no rodapé).
  // Fora do roteiro, no máximo 1 rolagem a cada 2s quando chega mensagem/pedido novo.
  const ultimoAutoScrollEm = useRef(0);
  const chaveAutoScroll = useRef("");
  useEffect(() => {
    if (roteiro) return;
    const conversa = conversaRef.current;
    if (!conversa) return;
    const chave = `${msgs.length}|${bot.length}|${pedido?.codigo ?? ""}|${encaminhamento?.codigo ?? ""}`;
    if (chave === chaveAutoScroll.current) return;
    const agora = Date.now();
    if (agora - ultimoAutoScrollEm.current < 2000) {
      chaveAutoScroll.current = chave;
      return;
    }
    chaveAutoScroll.current = chave;
    ultimoAutoScrollEm.current = agora;
    const id = requestAnimationFrame(() => {
      conversa.scrollTo({ top: conversa.scrollHeight, behavior: "smooth" });
    });
    return () => cancelAnimationFrame(id);
  }, [msgs.length, bot.length, pedido?.codigo, encaminhamento?.codigo, roteiro]);

  // Saiu da pergunta de cidade/UF: limpa o campo de CEP e os selects.
  useEffect(() => {
    if (pergunta?.chave !== "cidade") {
      setCepBusca("");
      setCepMsg("");
      setCepCarregando(false);
      setCepValido("");
      setCepFalhou(false);
      setCepRua("");
      setCidadeUfSel("");
      setCidadeSel("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pergunta?.chave]);

  // Disparado pela área da conta: o robô já inicia o fluxo sozinho.
  const iniciadoTick = useRef(0);
  useEffect(() => {
    if (iniciarTick > 0 && iniciarTick !== iniciadoTick.current) {
      iniciadoTick.current = iniciarTick;
      if (iniciarTipo === "encaminhamento") {
        void iniciar("encaminhamento");
      } else if (iniciarTipo === "suporte_medico") {
        falarComSuporteMedico();
      } else {
        trocarCanal("atestado");
        void iniciar("padrao");
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [iniciarTick, iniciarTipo]);

  if (
    !embutido &&
    (caminho.startsWith("/pipa") ||
      caminho.startsWith("/minha-conta") ||
      caminho.startsWith("/auth") ||
      caminho.startsWith("/convite") ||
      caminho.startsWith("/reset-password") ||
      ehPaginaInstitucional(caminho) ||
      ePortalConsulta(caminho))
  )
    return null;

  function fecharChat() {
    if (onSair) {
      onSair();
      return;
    }
    setAberto(false);
  }

  // Embutido na conta (app): ocupa a área acima da nav inferior. Flutuante: card WhatsApp.
  const painelClasse = embutido
    ? "h-full min-h-0 w-full rounded-none"
    : "h-[min(680px,calc(100dvh-2rem))] w-[min(420px,calc(100vw-1rem))] rounded-3xl shadow-2xl";

  const painel = (
    <div className={`flex flex-col overflow-hidden ${t.shell} ${painelClasse}`}>
      <div className={`flex items-center gap-3 px-3 py-2.5 pt-[max(0.65rem,env(safe-area-inset-top))] shadow-md ${t.header}`}>
        {embutido && (
          <button
            type="button"
            onClick={fecharChat}
            aria-label="Voltar"
            className={`grid size-9 place-items-center rounded-full ${t.headerBtn}`}
          >
            <ChevronLeft className="size-6" />
          </button>
        )}
        <MarcaIcone className="size-10 rounded-full ring-2 ring-white/25" titulo={MARCA.nome} />
        <div className="mr-auto min-w-0 leading-tight">
          <p className="truncate text-[13px] font-semibold sm:text-sm">{MEDICA_CHAT.titulo}</p>
          <p className={`truncate text-[11px] ${t.sub}`}>
            {aguardando
              ? `${MARCA.nome} · na fila`
              : operador
                ? `${MARCA.nome} · em atendimento`
                : `${MARCA.nome} · ${MARCA.tagline}`}
          </p>
        </div>
        <a
          href={linkWhatsappAtendimento(config, MSG_WHATSAPP_ATENDIMENTO)}
          target="_blank"
          rel="noopener noreferrer"
          title="WhatsApp da clínica"
          className="flex items-center gap-1.5 rounded-full bg-[#25D366] px-2.5 py-1.5 text-[11px] font-bold text-white"
        >
          WhatsApp
        </a>
        <button
          type="button"
          onClick={alternarTema}
          aria-label={tema === "escuro" ? "Usar tema claro" : "Usar tema escuro"}
          title={tema === "escuro" ? "Tema claro" : "Tema escuro"}
          className={`grid size-9 place-items-center rounded-full ${t.headerBtn}`}
        >
          {tema === "escuro" ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </button>
        {!embutido && (
          <button
            type="button"
            onClick={fecharChat}
            aria-label="Sair do chat"
            className={`flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold ${t.headerBtn}`}
          >
            <LogOut className="size-3.5" />
            Sair
          </button>
        )}
      </div>
      <div className={`grid grid-cols-2 gap-1 border-b p-1.5 ${t.tabs}`}>
        {([["atestado", "Solicitar", FileText], ["suporte", "Suporte médico", Headset]] as const).map(([c, rot, Ic]) => (
          <button
            key={c}
            type="button"
            onClick={() => trocarCanal(c)}
            className={`flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${abaAtiva === c ? t.tabOn : t.tabOff}`}
          >
            <Ic className="size-3.5" /> {rot}
          </button>
        ))}
      </div>
      <div
        className="relative flex-1 overflow-hidden"
        style={{
          backgroundColor: t.fundo,
          backgroundImage: t.padrao,
        }}
      >
        <div
          ref={conversaRef}
          data-chat-scroll
          className="h-full touch-pan-y space-y-1.5 overflow-y-auto px-3 py-3"
        >
        <div className={`mx-auto w-fit rounded-lg px-3 py-1 text-center text-[11px] ${t.aviso}`}>
          {MARCA.nome} · conversa protegida
        </div>
        {mensagensVisiveis.length === 0 && !roteiro && bot.length === 0 && (
          <div className={`max-w-[92%] rounded-2xl rounded-tl-sm px-3 py-2 text-sm shadow-sm ${t.bolhaIn}`}>
            {precisaConta ? (
              <>
                <p className="font-semibold">Olá! 👋 Atendimento médico online.</p>
                <p className="mt-1.5 leading-snug opacity-90">
                  Por aqui você inicia uma <b>consulta</b> ou pede <b>orientação clínica</b> — médicos e
                  outros profissionais da área da saúde te atendem, com CRM ativo e foco no seu
                  bem-estar.
                </p>
                <p className="mt-1.5 leading-snug opacity-90">
                  Pra começar, <b>crie sua conta grátis</b> (e-mail ou Google). Assim o atendimento e o retorno ficam
                  salvos na sua área.
                </p>
              </>
            ) : canal === "suporte" ? (
              "Olá! 👋 Preferimos atender pelo WhatsApp da clínica. Toque em WhatsApp no topo ou no botão verde abaixo — o chat do site fica pra pedidos e documentos."
            ) : canal === "encaminhamento" ? (
              "Olá! 👋 Após os dados do paciente, a médica assume — a conduta depende de cada situação. Se preferir, fale direto no WhatsApp (botão no topo)."
            ) : (
              "Olá! 👋 Solicite atestado ou documento por aqui. Para falar com a doutora agora, use o WhatsApp no topo do chat."
            )}
          </div>
        )}
        {mensagensVisiveis.map((m) => (
          <div key={m.id} className="contents">
          {m.id === divisorId && (
            <div className="flex items-center gap-2 py-1" aria-label="Mensagens novas">
              <div className={`h-px flex-1 ${t.divisor}`} />
              <span className={`rounded-full px-3 py-0.5 text-[11px] font-semibold ${t.divisorTxt}`}>✨ Mensagens novas</span>
              <div className={`h-px flex-1 ${t.divisor}`} />
            </div>
          )}
          <div className={`flex ${m.autor === "paciente" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[82%] whitespace-pre-wrap rounded-2xl px-2.5 py-1.5 text-[14.5px] leading-snug shadow-sm ${
                m.autor === "paciente" ? `rounded-tr-sm ${t.bolhaOut}` : `rounded-tl-sm ${t.bolhaIn}`
              }`}
            >
              {m.imagem && (
                <a href={m.imagem} target="_blank" rel="noreferrer" className="mb-1 block">
                  <img
                    src={m.imagem}
                    alt="Foto enviada"
                    className="max-h-72 w-full rounded-xl object-cover"
                  />
                </a>
              )}
              {m.anexo && <AnexoPdfChat anexo={m.anexo} escuro={tema === "escuro" || m.autor === "equipe"} />}
              {m.texto}
              <span className={`ml-2 inline-flex items-center gap-0.5 align-bottom text-[10px] ${t.hora}`}>
                {hora(m.created_at)}
                {m.autor === "paciente" && (
                  <svg viewBox="0 0 18 10" className={`h-2.5 w-4 ${m.lida ? t.checkLida : "text-current opacity-60"}`} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-label={m.lida ? "Visualizada" : "Entregue"}>
                    <path d="M1 5.5 3.5 8 8 2.5" />
                    <path d="M7 5.5 9.5 8 14 2.5" />
                  </svg>
                )}
              </span>
            </div>
          </div>
          </div>
        ))}
        {(roteiro || !atendido) && bot.length > 0 && (mensagensVisiveis.length > 0 || inicioNovaConversa) && (
          <div className="my-6 flex items-center gap-2" aria-label="Nova conversa">
            <div className={`h-px flex-1 ${t.linha}`} />
            <span className={`rounded-full px-3 py-0.5 text-[11px] font-semibold ${t.nova}`}>🆕 Nova solicitação</span>
            <div className={`h-px flex-1 ${t.linha}`} />
          </div>
        )}
        {(roteiro || !atendido) && bot.map((b) =>
          b.texto.endsWith("\u0000") ? (
            <div key={b.id} className="flex justify-end">
              <div className={`max-w-[82%] rounded-2xl rounded-tr-sm px-2.5 py-1.5 text-[14.5px] shadow-sm ${t.bolhaOut}`}>
                {b.texto.slice(0, -1)}
              </div>
            </div>
          ) : (
            <div key={b.id} className={`max-w-[85%] rounded-2xl rounded-tl-sm px-2.5 py-1.5 text-[14.5px] shadow-sm ${t.bolhaIn}`}>
              {b.texto}
              {b.acao === "formulario" &&
                (operador ? (
                  <Link
                    to="/consultar/$codigo"
                    params={{ codigo: operador }}
                    className="mt-2 block rounded-xl bg-primary px-3 py-2 text-center text-xs font-semibold text-primary-foreground"
                  >
                    Iniciar meu atendimento
                  </Link>
                ) : (
                  <Link
                    to="/solicitar-atestado"
                    className="mt-2 block rounded-xl bg-primary px-3 py-2 text-center text-xs font-semibold text-primary-foreground"
                  >
                    Iniciar meu atendimento
                  </Link>
                ))}
              {b.acao === "atendente" && (
                <button
                  onClick={() => falarComAtendente()}
                  className="mt-2 block w-full rounded-xl bg-[#25D366] px-3 py-2 text-xs font-semibold text-white"
                >
                  Chamar no WhatsApp
                </button>
              )}
              {b.acao === "whatsapp" && (
                <a
                  href={linkWhatsappAtendimento(
                    config,
                    "Olá, Dra.! Vim pelo site Clicou Consulta e gostaria de atendimento médico.",
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-3 py-2.5 text-xs font-bold text-white"
                >
                  Abrir WhatsApp da doutora
                </a>
              )}
            </div>
          ),
        )}
        {canal === "atestado" && pedido && pedido.codigo !== ocultarPedido && (
          <PedidoChatCard
            key={pedido.codigo}
            codigo={pedido.codigo}
            pago={pedido.pago}
            logado={logado}
            onPago={() => void chamar().catch(() => {})}
            onNovo={() => opcao("fazer")}
            onPersonalizado={() => opcao("personalizado")}
            onEncaminhamento={() => opcao("encaminhamento")}
            onIncorreto={() => {
              chamarWhatsappDoutora(
                `Olá, Dra.! A prévia do pedido ${pedido.codigo} não está correta. Preciso de ajuda.`,
              );
              falar(
                "Ok! Abri o WhatsApp da doutora pra corrigir a prévia. Se não abriu, use o botão abaixo.",
                false,
                "whatsapp",
              );
            }}
          />
        )}
        {canal === "encaminhamento" &&
          encaminhamento &&
          encaminhamento.codigo !== ocultarEncaminhamento && (
            <EncaminhamentoPedidoCard
              key={encaminhamento.codigo}
              codigo={encaminhamento.codigo}
              pago={encaminhamento.pago}
              validado={encaminhamento.validado}
              logado={logado}
              onAtualizado={() => void chamar().catch(() => {})}
            />
          )}
        {cobrancas.map((c) => (
          <CobrancaChatCard
            key={c.codigo}
            codigo={c.codigo}
            valor={c.valor}
            descricao={c.descricao}
            pago={c.pago}
            logado={logado}
            onAtualizado={() => void chamar().catch(() => {})}
          />
        ))}
        {embutido && (
          <button
            type="button"
            onClick={fecharChat}
            className="mx-auto mt-2 mb-1 flex items-center justify-center gap-2 rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
          >
            <LogOut className="size-4" /> Sair da conversa
          </button>
        )}
        {!embutido && canal === "atestado" && pedido?.pago && pedido.codigo !== ocultarPedido && (
          <button
            type="button"
            onClick={() => {
              setAberto(false);
              void navigate({ to: "/minha-conta" });
            }}
            className="mx-auto mt-1 flex items-center justify-center gap-2 rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
          >
            <LogOut className="size-4" /> Sair do chat
          </button>
        )}
        <div ref={fim} />
        </div>
      </div>
      {pergunta && (
        <div className="flex max-h-[42dvh] flex-wrap content-start gap-2 overflow-y-auto border-t border-border bg-background px-3 py-3">
          <div className="sticky top-0 z-10 flex w-full items-start gap-2 rounded-xl bg-primary/10 px-3 py-2.5 text-sm font-semibold text-primary shadow-sm">
            <span aria-hidden>❓</span>
            <span>{pergunta.texto}</span>
          </div>
          {pergunta.chave === "cidade" && (
            <div className="flex w-full flex-col gap-1.5 pb-0.5">
              <div className="flex items-center gap-1.5">
                <input
                  value={cepBusca}
                  onChange={(e) => void aoDigitarCep(e.target.value)}
                  placeholder="Digite seu CEP (obrigatório)…"
                  inputMode="numeric"
                  aria-label="CEP"
                  className="w-full rounded-full border border-primary/40 bg-background px-3 py-1.5 text-xs font-semibold text-foreground outline-none focus:border-primary placeholder:font-normal placeholder:text-muted-foreground/70"
                />
                {cepCarregando ? (
                  <Loader2 className="size-3.5 shrink-0 animate-spin text-primary" aria-label="Buscando CEP" />
                ) : null}
              </div>
              {cepMsg ? <p className="px-1 text-[11px] text-muted-foreground">{cepMsg}</p> : null}
              <div className="flex items-center gap-1.5">
                <select
                  value={cidadeUfSel}
                  disabled={!cepFalhou}
                  onChange={(e) => { setCidadeUfSel(e.target.value); setCidadeSel(""); }}
                  aria-label="Estado"
                  className="rounded-full border border-primary/40 bg-background px-3 py-1.5 text-xs font-semibold text-primary disabled:opacity-40"
                >
                  <option value="">UF</option>
                  {ESTADOS.map((uf) => (
                    <option key={uf} value={uf}>{uf}</option>
                  ))}
                </select>
                <select
                  value={cidadeSel}
                  disabled={!cidadeUfSel || !cepFalhou}
                  onChange={(e) => setCidadeSel(e.target.value)}
                  aria-label="Cidade"
                  className="min-w-0 flex-1 rounded-full border border-primary/40 bg-background px-3 py-1.5 text-xs font-semibold text-primary disabled:opacity-40"
                >
                  <option value="">
                    {cepFalhou
                      ? cidadeUfSel
                        ? carregandoCidades ? "Carregando cidades…" : "Selecione a cidade"
                        : "Escolha o estado primeiro"
                      : "Cidade (o CEP preenche aqui)"}
                  </option>
                  {cepFalhou &&
                    cidadesUf.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                </select>
                <button
                  type="button"
                  disabled={!cidadeUfSel || !cidadeSel || (!cepValido && !cepFalhou)}
                  onClick={() => {
                    void responder(`${cidadeSel} - ${cidadeUfSel}`);
                    setCidadeUfSel("");
                    setCidadeSel("");
                    setCepBusca("");
                    setCepMsg("");
                  }}
                  className="shrink-0 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-40"
                >
                  Confirmar
                </button>
              </div>
            </div>
          )}
          {pergunta.chave === "dias" ? (
            <div className="grid w-full grid-cols-2 gap-2 sm:grid-cols-4">
              {(precosDias.length > 0
                ? precosDias
                : (pergunta.opcoes ?? []).map((d, i) => ({
                    id: `f-${d}`,
                    dias: Number(d),
                    preco: 39.9,
                    rotulo: "",
                    destaque: false,
                    ordem: i + 1,
                    visivel: true,
                  }))
              ).map((o) => (
                <button
                  key={o.id ?? o.dias}
                  type="button"
                  onClick={() => void responder(String(o.dias))}
                  className={`rounded-2xl border px-2.5 py-3 text-center transition-colors ${t.chipOff}`}
                >
                  <span className="block text-sm font-semibold">
                    {o.dias} {o.dias === 1 ? "dia" : "dias"}
                  </span>
                  <span className="mt-0.5 block text-xs font-bold opacity-90">
                    {formatarPreco(o.preco)}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            pergunta.opcoes?.map((o) => {
              const sel = roteiro!.selecionados.includes(o);
              return (
                <button
                  key={o}
                  onClick={() =>
                    pergunta.multi
                      ? setRoteiro({ ...roteiro!, selecionados: sel ? roteiro!.selecionados.filter((x) => x !== o) : [...roteiro!.selecionados, o] })
                      : void responder(o)
                  }
                  className={`rounded-full border px-4 py-2.5 text-sm font-semibold ${sel ? t.chipOn : t.chipOff}`}
                >
                  {o}
                </button>
              );
            })
          )}
          {pergunta.pular && (
            <button onClick={() => void responder("—")} className={`rounded-full border px-4 py-2.5 text-sm ${t.btnTer} ${t.btnMuted}`}>
              Pular
            </button>
          )}
          <button onClick={() => { setRoteiro(null); falar("Tudo bem, cancelei as perguntas. Escolha outra opção abaixo."); }} className={`rounded-full border px-4 py-2.5 text-sm ${t.btnTer} ${t.btnMuted}`}>
            Cancelar
          </button>
        </div>
      )}
      {precisaConta ? (
        <div className={`space-y-2.5 border-t px-3 py-3 ${t.acaoBox}`}>
          <div className="rounded-2xl bg-teal-700/10 px-3.5 py-3">
            <p className="text-[13px] font-extrabold leading-snug text-teal-800">
              Consulta e orientação — com cuidado
            </p>
            <p className={`mt-1 text-[12px] leading-snug ${t.btnMuted}`}>
              Médicos e profissionais da saúde com CRM ativo. O retorno fica salvo na conta.
            </p>
          </div>
          <button
            type="button"
            onClick={irCriarConta}
            className={`flex w-full items-center justify-center gap-2 rounded-full px-4 py-3.5 text-[15px] font-bold shadow-md ${t.btnPrim}`}
          >
            <UserPlus className="size-5" />
            Criar conta grátis e iniciar
          </button>
          <p className={`text-center text-[11px] ${t.btnMuted}`}>
            Já tem conta?{" "}
            <button type="button" onClick={irCriarConta} className="font-semibold text-teal-700 underline">
              Entrar na conta
            </button>
          </p>
        </div>
      ) : (
        <>
      {(canal === "atestado" || canal === "encaminhamento") && !roteiro && !(pedido && pedido.codigo !== ocultarPedido) && (
        <div className={`space-y-1.5 border-t px-2 pt-2 pb-1 ${t.acaoBox}`}>
          <button
            type="button"
            onClick={() => opcao("fazer")}
            className={`flex w-full items-center justify-center gap-1.5 rounded-full px-3 py-2.5 text-sm font-semibold ${t.btnPrim}`}
          >
            <FileText className="size-4" /> Iniciar atendimento
          </button>
          <button
            type="button"
            onClick={() => opcao("encaminhamento")}
            className={`flex w-full items-center justify-center gap-1.5 rounded-full px-3 py-2.5 text-sm font-semibold ${t.btnSec}`}
          >
            <ClipboardList className="size-4" /> Orientação clínica
          </button>
          <button
            type="button"
            onClick={() => opcao("suporte_medico")}
            className="flex w-full items-center justify-center gap-1.5 rounded-full bg-[#25D366] px-3 py-2.5 text-sm font-semibold text-white"
          >
            <Headset className="size-4" /> Chamar no WhatsApp
          </button>
          <button
            type="button"
            onClick={() => opcao("personalizado")}
            className={`flex w-full items-center justify-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium ${t.btnMuted}`}
          >
            <Estrela className="size-3.5" /> Atendimento personalizado
          </button>
        </div>
      )}
      {canal === "suporte" && !roteiro && (
        <div className={`border-t px-2 pt-2 pb-1 ${t.acaoBox}`}>
          <button
            type="button"
            onClick={() => opcao("suporte_medico")}
            className="flex w-full items-center justify-center gap-1.5 rounded-full bg-[#25D366] px-3 py-2.5 text-sm font-semibold text-white"
          >
            <Headset className="size-4" /> Chamar no WhatsApp da doutora
          </button>
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (roteiro && pergunta?.multi && roteiro.selecionados.length > 0) {
            void responder(roteiro.selecionados.join(", "));
          } else if (roteiro && texto.trim()) {
            void responder(texto);
            setTexto("");
          } else void enviar(texto);
        }}
        className={`flex items-center gap-1.5 border-t p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] ${t.rodape}`}
      >
        {pergunta?.multi ? (
          <button
            type="submit"
            disabled={enviando || quantidadeSelecionada === 0}
            className={`flex h-12 w-full items-center justify-center gap-2 rounded-full px-5 text-base font-bold shadow-sm disabled:opacity-40 ${t.send}`}
          >
            Pronto ✓ {quantidadeSelecionada > 0 && `(${quantidadeSelecionada})`}
          </button>
        ) : (
          <>
        <input ref={fotoRef} type="file" accept="image/*" className="hidden" onChange={(e) => void enviarFoto(e.target.files?.[0])} />
        <input ref={pdfRef} type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => void enviarPdf(e.target.files?.[0])} />
        <button
          type="button"
          onClick={() => fotoRef.current?.click()}
          disabled={enviando}
          aria-label="Enviar foto"
          className={`flex size-10 shrink-0 items-center justify-center rounded-full disabled:opacity-40 ${t.iconMuted}`}
        >
          <Camera className="size-5" />
        </button>
        <button
          type="button"
          onClick={() => pdfRef.current?.click()}
          disabled={enviando}
          aria-label="Enviar PDF"
          title="Enviar PDF"
          className={`flex size-10 shrink-0 items-center justify-center rounded-full disabled:opacity-40 ${t.iconMuted}`}
        >
          <Paperclip className="size-5" />
        </button>
        {pergunta?.chave === "nascimento" ? (
          <input
            type="date"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            className={`flex-1 rounded-full border-0 px-4 py-2.5 text-sm outline-none ${t.input} ${tema === "escuro" ? "[&::-webkit-calendar-picker-indicator]:invert [&::-webkit-calendar-picker-indicator]:opacity-60" : ""}`}
          />
        ) : (
          <input
            value={texto}
            onChange={(e) => setTexto(pergunta ? mascara(pergunta.chave, e.target.value) : e.target.value)}
            inputMode={pergunta && ["cpf", "telefone", "rg"].includes(pergunta.chave) ? "numeric" : undefined}
            placeholder={pergunta ? "Digite sua resposta" : "Digite uma mensagem"}
            className={`flex-1 rounded-full border-0 px-4 py-2.5 text-sm outline-none ${t.input}`}
          />
        )}
        <button
          disabled={enviando || !texto.trim()}
          aria-label="Enviar"
          className={`flex size-10 items-center justify-center rounded-full disabled:opacity-40 ${t.send}`}
        >
          <Send className="size-4" />
        </button>
          </>
        )}
      </form>
        </>
      )}
    </div>
  );

  if (embutido)
    return (
      <div className="flex h-full min-h-0 flex-col" role="region" aria-label="Chat de atendimento">
        {painel}
      </div>
    );
  const itensMenuWpp = [
    {
      id: "atendimento",
      titulo: "Atendimento Médico Online",
      sub: "Consulta / pronto atendimento geral",
      href: linkWhatsappAtendimento(config, MSG_WHATSAPP_ATENDIMENTO),
      externo: true,
      conversao: true,
    },
    {
      id: "atestado",
      titulo: "Declaração e Atestado",
      sub: "Triagem no site · prévia · Pix",
      href: "/solicitar-atestado",
      externo: false,
      conversao: false,
    },
    {
      id: "encaminhamento",
      titulo: "Encaminhamento Médico",
      sub: "Especialista · WhatsApp",
      href: linkWhatsappAtendimento(config, MSG_WHATSAPP_ENCAMINHAMENTO),
      externo: true,
      conversao: true,
    },
    {
      id: "exames",
      titulo: "Solicitação de Exames",
      sub: "Laboratório ou imagem · WhatsApp",
      href: linkWhatsappAtendimento(config, MSG_WHATSAPP_EXAMES),
      externo: true,
      conversao: true,
    },
  ] as const;

  function aoClicarOpcaoWpp(conversao: boolean) {
    if (conversao) conversaoContatoWhatsApp(config);
    setMenuWpp(false);
  }

  // Em /solicitar-atestado: o botão abre o WhatsApp direto (sem menu).
  const wppDireto = caminho.startsWith("/solicitar-atestado");

  function aoClicarWppFlutuante() {
    if (wppDireto) {
      conversaoContatoWhatsApp(config);
      chamarWhatsappDoutora(MSG_WHATSAPP_ATENDIMENTO);
      return;
    }
    setMenuWpp((v) => !v);
  }

  // No site: botão verde abre menu (WhatsApp / atestado / exames).
  return (
    <div className="fixed bottom-6 right-6 z-[80] flex flex-col items-end gap-3">
      {menuWpp && !wppDireto && (
        <>
          <button
            type="button"
            aria-label="Fechar menu"
            className="fixed inset-0 z-[79] cursor-default bg-black/20"
            onClick={() => setMenuWpp(false)}
          />
          <div className="relative z-[80] w-[min(100vw-2rem,300px)] overflow-hidden rounded-2xl bg-background shadow-2xl ring-1 ring-black/10 animate-in fade-in slide-in-from-bottom-2">
            <div className="border-b border-border bg-[#075E54] px-4 py-3 text-white">
              <p className="text-sm font-extrabold">Como podemos ajudar?</p>
              <p className="text-[11px] text-white/80">Escolha uma opção abaixo</p>
            </div>
            <ul className="divide-y divide-border">
              {itensMenuWpp.map((item) =>
                item.externo ? (
                  <li key={item.id}>
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => aoClicarOpcaoWpp(item.conversao)}
                      className="block px-4 py-3 text-left transition hover:bg-teal-50"
                    >
                      <p className="text-[13px] font-bold text-foreground">{item.titulo}</p>
                      <p className="text-[11px] text-muted-foreground">{item.sub}</p>
                    </a>
                  </li>
                ) : (
                  <li key={item.id}>
                    <Link
                      to={item.href}
                      onClick={() => aoClicarOpcaoWpp(item.conversao)}
                      className="block px-4 py-3 text-left transition hover:bg-teal-50"
                    >
                      <p className="text-[13px] font-bold text-foreground">{item.titulo}</p>
                      <p className="text-[11px] text-muted-foreground">{item.sub}</p>
                    </Link>
                  </li>
                ),
              )}
            </ul>
          </div>
        </>
      )}

      {!menuWpp && (
        <button
          type="button"
          onClick={aoClicarWppFlutuante}
          className="max-w-[260px] animate-in fade-in slide-in-from-bottom-2 rounded-2xl bg-background px-4 py-3 text-left shadow-xl ring-2 ring-[#25D366]/40"
        >
          <p className="text-[13px] font-extrabold leading-snug text-foreground">
            Precisa de atendimento médico?
          </p>
          <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
            {wppDireto ? "Toque para falar no WhatsApp" : "Toque no botão e escolha o que precisa"}
          </p>
        </button>
      )}

      <button
        type="button"
        onClick={aoClicarWppFlutuante}
        aria-label={wppDireto ? "Abrir WhatsApp" : menuWpp ? "Fechar menu" : "Abrir menu de atendimento"}
        aria-expanded={wppDireto ? undefined : menuWpp}
        className="relative z-[80] flex size-16 items-center justify-center rounded-full bg-[#25D366] text-white shadow-2xl transition-transform hover:scale-110"
      >
        {menuWpp && !wppDireto ? (
          <X className="size-7" />
        ) : (
          <svg viewBox="0 0 24 24" className="size-9" aria-hidden fill="currentColor">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.435 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
          </svg>
        )}
      </button>

      {aberto && (
        <div className="fixed inset-0 z-[81] flex items-end justify-end bg-black/20 p-3 sm:items-end sm:p-6">
          <div className="relative w-full max-w-md">{painel}</div>
        </div>
      )}
    </div>
  );
}
