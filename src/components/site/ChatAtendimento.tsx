import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { Camera, ChevronLeft, ChevronRight, ClipboardList, FileText, Headset, Loader2, LogOut, MessageCircle, Paperclip, Send, Sparkles as Estrela, X } from "lucide-react";
import { criarEncaminhamento } from "@/lib/encaminhamentos.functions";
import type { PointerEvent as ReactPointerEvent } from "react";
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

const CHAVE_TOKEN = "validdoc_chat_token";
const CHAVE_OP = "validdoc_op";
const CHAVE_ATIVO = "validdoc_chat_ativo";

type Canal = "atestado" | "suporte" | "encaminhamento";
type Bot = { id: string; texto: string; acao?: "formulario" | "atendente" };

type Pergunta = { chave: string; rotulo: string; texto: string; opcoes?: string[]; multi?: boolean; pular?: boolean };
const PERGUNTAS_BASE: Pergunta[] = [
  { chave: "problema", rotulo: "Problema", texto: "Qual o seu problema de saúde?", opcoes: ["Gastroenterite", "Sintoma de coronavírus", "Estresse", "Enxaqueca", "Dor nas costas", "Cólica menstrual", "Cistite", "Resfriado / gripe", "Outros"] },
  { chave: "diagnostico", rotulo: "Já diagnosticado por médico", texto: "Um médico já te diagnosticou essa doença pessoalmente?", opcoes: ["Sim", "Não", "Talvez"] },
  { chave: "sintomas", rotulo: "Sintomas", texto: "Quais sintomas você está sentindo? Toque em todos que tiver e depois em \"Pronto\".", opcoes: ["Febre", "Náusea", "Diarreia", "Tosse sem catarro", "Tosse com catarro", "Mal-estar", "Fadiga", "Pressão arterial elevada", "O corpo não pode se mover livremente", "Evento estressante na vida", "Distúrbio do sono"], multi: true },
  { chave: "detalhes", rotulo: "Detalhes", texto: "Quer contar mais algum detalhe? Pode escrever abaixo.", pular: true },
  { chave: "inicio", rotulo: "Início dos sintomas", texto: "Quando os sintomas começaram?", opcoes: ["Hoje", "Ontem", "Há 2 dias", "Há 3 dias ou mais"] },
  { chave: "dias", rotulo: "Dias de afastamento", texto: "De quantos dias de afastamento você precisa?", opcoes: ["1", "2", "3", "5", "7", "10", "14", "15"] },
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
  const [aberto, setAberto] = useState(embutido);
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
  const pagoAntes = useRef<boolean | null>(null);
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

  // Arraste pro lado troca o chat (Solicitar atestado ⇄ Suporte), com setinhas de dica.
  const [arrasto, setArrasto] = useState(0);
  const arrastoInfo = useRef<{ x: number; y: number; travado: "" | "x" | "y"; id: number } | null>(null);
  const [dicaArraste, setDicaArraste] = useState(false);
  useEffect(() => {
    if (!localStorage.getItem("validdoc_arrastou")) setDicaArraste(true);
  }, []);
  function marcarArraste() {
    if (!localStorage.getItem("validdoc_arrastou")) {
      localStorage.setItem("validdoc_arrastou", "1");
      setDicaArraste(false);
    }
  }
  const abaAtiva: "atestado" | "suporte" = canal === "suporte" ? "suporte" : "atestado";
  const dxArrasto = (dx: number) =>
    abaAtiva === "atestado" ? (dx < 0 ? dx : dx * 0.2) : dx > 0 ? dx : dx * 0.2;
  function arrastoInicio(e: ReactPointerEvent) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    // Evita seleção de texto/arrasto nativo atrapalharem o gesto lateral.
    e.preventDefault();
    arrastoInfo.current = { x: e.clientX, y: e.clientY, travado: "", id: e.pointerId };
  }
  function arrastoMover(e: ReactPointerEvent) {
    const info = arrastoInfo.current;
    if (!info) return;
    const dx = e.clientX - info.x;
    const dy = e.clientY - info.y;
    if (!info.travado) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      info.travado = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (info.travado === "x") {
        marcarArraste();
        // Captura o ponteiro apenas durante o arraste lateral real,
        // para cliques normais (botões, chips) continuarem funcionando.
        conversaRef.current?.setPointerCapture(info.id);
      }
    }
    if (info.travado !== "x") return;
    setArrasto(dx);
  }
  function arrastoFim() {
    const info = arrastoInfo.current;
    arrastoInfo.current = null;
    if (info?.travado === "x" && Math.abs(dxArrasto(arrasto)) > 55) {
      trocarCanal(abaAtiva === "atestado" ? "suporte" : "atestado");
    }
    setArrasto(0);
  }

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
    // CEP preenche cidade e estado sozinhos; rua e bairro vão no endereço do atestado.
    setCepMsg("");
    setCepValido(formatado);
    setCidadeUfSel(dados.uf);
    setCidadeSel(dados.cidade);
    setCepRua([dados.logradouro?.trim(), dados.bairro?.trim()].filter(Boolean).join(", "));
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
        notificar(nova.autor_nome || "Atendimento ValidDoc", nova.texto.slice(0, 120) || "📷 Foto");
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
      if (pagoAntes.current === false && r.pedido.pago) notificar("Pagamento confirmado!", "Seu atestado original já está no chat e fica salvo no Histórico de atestados da sua conta.");
      pagoAntes.current = r.pedido.pago;
    }
    // Não zera o card se o vínculo ainda não veio — a criação local já colocou o código.
    if (r.encaminhamento) {
      setEncaminhamento(r.encaminhamento);
      const liberado = r.encaminhamento.pago || r.encaminhamento.validado;
      if (encPagoAntes.current === false && liberado) {
        notificar("Relatório validado!", "QR e código CFMP já valem na consulta pública.");
      }
      encPagoAntes.current = liberado;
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

  const falarComAtendente = useCallback(async () => {
    setEnviando(true);
    try {
      await chamar(aguardando ? undefined : "Quero falar com um atendente.", true);
      setBot((b) => [
        ...b,
        {
          id: crypto.randomUUID(),
          texto:
            "Pronto! Você entrou na fila de atendimento. 🔔 Um atendente já foi avisado e vai responder aqui mesmo em instantes. Ative as notificações para não perder a resposta.",
        },
      ]);
    } finally {
      setEnviando(false);
    }
  }, [chamar, aguardando]);

  /** Suporte médico: atende primeiro e, se precisar, encaminha para o médico. */
  const falarComSuporteMedico = useCallback(async () => {
    setRoteiro(null);
    setBot([]);
    if (canalRef.current !== "suporte") {
      canalRef.current = "suporte";
      setCanal("suporte");
      setMsgs([]);
      ultimaEquipe.current = undefined;
      divisorPronto.current = false;
      vistoEm.current = localStorage.getItem("validdoc_visto_suporte") ?? "";
      setDivisorId(null);
    }
    setEnviando(true);
    try {
      await chamar(
        aguardando
          ? undefined
          : "Quero falar com o suporte médico. Após o atendimento, peço encaminhamento ao médico se for o caso.",
        true,
      );
      setBot((b) => [
        ...b,
        {
          id: crypto.randomUUID(),
          texto:
            "Pronto! 🩺 Você entrou na fila do suporte médico. Um atendente responde aqui em instantes; se precisar, ele encaminha sua conversa para o médico. Ative as notificações para não perder a resposta.",
        },
      ]);
    } finally {
      setEnviando(false);
    }
  }, [chamar, aguardando]);

  const falar = (texto: string, meu = false) =>
    setBot((b) => [...b, { id: crypto.randomUUID(), texto: meu ? texto + "\u0000" : texto }]);

  async function iniciar(tipo: "padrao" | "personalizado" | "encaminhamento") {
    const { data: s } = await supabase.auth.getSession();
    if (!s.session) {
      falar("Para solicitar você precisa entrar na sua conta (é rapidinho, só com o Google). Vou te levar para lá… 🔐");
      setTimeout(() => {
        window.location.href = "/auth?voltar=" + encodeURIComponent("/minha-conta?novo=1");
      }, 1200);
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
    falar(tipo === "padrao" ? "Fazer meu atestado!" : "Atestado personalizado!", true);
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

  async function responder(valor: string) {
    if (!roteiro || !pergunta) return;
    // A data de nascimento chega em AAAA-MM-DD do seletor; mostra como DD/MM/AAAA.
    const br =
      pergunta.chave === "nascimento"
        ? valor.trim().replace(/^(\d{4})-(\d{2})-(\d{2})$/, "$3/$2/$1")
        : valor.trim();
    const v = br || "—";
    falar(v, true);
    const respostas = { ...roteiro.respostas, [pergunta.chave]: v };
    // O CEP vai no pedido; no atestado o endereço mostra só cidade e estado.
    if (pergunta.chave === "cidade" && cepValido) {
      respostas["cep"] = cepValido;
      if (cepRua) respostas["rua"] = cepRua;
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
      await chamar(resumo, true, undefined, personalizado, respostas);
      falar("Prontinho! ✅ Seu pedido foi registrado. Veja abaixo a prévia do atestado e toque em \"Pagar agora\" para gerar o Pix (QR Code e copia e cola). Assim que o pagamento for confirmado, o original assinado aparece aqui no chat.");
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

  const enviar = useCallback(
    async (t: string) => {
      if (!t.trim()) return;
      setEnviando(true);
      try {
        await chamar(t, canalRef.current === "suporte" && !aguardando);
        setTexto("");
      } finally {
        setEnviando(false);
      }
    },
    [chamar, aguardando],
  );

  const fotoRef = useRef<HTMLInputElement>(null);
  const pdfRef = useRef<HTMLInputElement>(null);
  async function enviarFoto(f: File | undefined) {
    if (!f) return;
    setEnviando(true);
    try {
      await chamar(texto.trim() || undefined, false, await comprimirImagem(f));
      setTexto("");
    } catch (e) {
      alert(e instanceof Error ? e.message : "Não foi possível enviar a foto.");
    } finally {
      setEnviando(false);
      if (fotoRef.current) fotoRef.current.value = "";
    }
  }
  async function enviarPdf(f: File | undefined) {
    if (!f) return;
    setEnviando(true);
    try {
      const anexo = await lerPdfComoDataUrl(f);
      await chamar(texto.trim() || "📄 Documento PDF", false, undefined, false, undefined, anexo);
      setTexto("");
    } catch (e) {
      alert(e instanceof Error ? e.message : "Não foi possível enviar o PDF.");
    } finally {
      setEnviando(false);
      if (pdfRef.current) pdfRef.current.value = "";
    }
  }

  // Assim que o atendente responde, somem as mensagens automáticas e a conversa segue normal.
  const atendido = msgs.some((m) => m.autor === "equipe");
  const mensagensVisiveis = inicioNovaConversa
    ? msgs.filter((m) => m.created_at >= inicioNovaConversa)
    : msgs;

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
    if (aberto) setNaoLidas(0);
    const ativo = aberto || embutido || localStorage.getItem(CHAVE_ATIVO) === "1";
    if (!ativo) return;
    void chamar().catch(() => {});
    const id = setInterval(() => void chamar().catch(() => {}), aberto ? 4000 : 15000);
    return () => clearInterval(id);
  }, [aberto, embutido, chamar]);

  // Mantém a pergunta atual visível sem mover a página inteira para baixo.
  useEffect(() => {
    const conversa = conversaRef.current;
    if (!conversa) return;
    const id = requestAnimationFrame(() => conversa.scrollTo({ top: conversa.scrollHeight, behavior: "smooth" }));
    return () => cancelAnimationFrame(id);
  }, [msgs.length, bot.length, aberto, roteiro?.passo]);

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
        void falarComSuporteMedico();
      } else {
        trocarCanal("atestado");
        void iniciar("padrao");
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [iniciarTick, iniciarTipo]);

  // Modal no celular: trava o scroll da página atrás.
  useEffect(() => {
    if (!embutido) return;
    const mq = window.matchMedia("(max-width: 639px)");
    const aplicar = () => {
      if (mq.matches) document.body.style.overflow = "hidden";
      else document.body.style.overflow = "";
    };
    aplicar();
    mq.addEventListener("change", aplicar);
    return () => {
      mq.removeEventListener("change", aplicar);
      document.body.style.overflow = "";
    };
  }, [embutido]);

  if (
    !embutido &&
    (caminho.startsWith("/pipa") ||
      caminho.startsWith("/minha-conta") ||
      caminho.startsWith("/consulta-documento"))
  )
    return null;

  function fecharChat() {
    if (onSair) {
      onSair();
      return;
    }
    setAberto(false);
  }

  // No celular (embutido na conta): modal tela cheia. No desktop embutido: card alto.
  const painelClasse = embutido
    ? "h-[100dvh] w-full rounded-none sm:h-[min(720px,85dvh)] sm:max-h-[820px] sm:rounded-3xl sm:shadow-sm"
    : "h-[min(680px,calc(100dvh-2rem))] w-[min(420px,calc(100vw-1rem))] rounded-3xl shadow-2xl";

  const painel = (
    <div className={`flex flex-col overflow-hidden bg-background ${painelClasse}`}>
      <div className="flex items-center gap-3 bg-deep px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] text-deep-foreground">
        <div className="flex size-10 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
          {(operador ?? "A").slice(0, 1).toUpperCase()}
        </div>
        <div className="mr-auto leading-tight">
          <p className="font-semibold">{operador ?? "Atendimento ValidDoc"}</p>
          <p className="text-xs opacity-80">{aguardando ? "você está na fila · aguarde o atendente" : "online · responde em minutos"}</p>
        </div>
        <button
          type="button"
          onClick={fecharChat}
          aria-label="Sair do chat"
          className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold hover:bg-white/20"
        >
          <LogOut className="size-3.5" />
          Sair
        </button>
      </div>
      <div className="relative grid grid-cols-2 gap-1 border-b border-border bg-background p-1.5">
        {([["atestado", "Solicitar", FileText], ["suporte", "Suporte médico", Headset]] as const).map(([c, rot, Ic]) => (
          <button
            key={c}
            onClick={() => { marcarArraste(); trocarCanal(c); }}
            className={`flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${abaAtiva === c ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
          >
            <Ic className="size-3.5" /> {rot}
          </button>
        ))}
        <ChevronLeft
          aria-hidden
          className={`anim-setinha-esq pointer-events-none absolute left-1 top-1/2 size-4 text-muted-foreground transition-opacity ${abaAtiva === "suporte" ? "opacity-70" : "opacity-0"}`}
        />
        <ChevronRight
          aria-hidden
          className={`anim-setinha-dir pointer-events-none absolute right-1 top-1/2 size-4 text-muted-foreground transition-opacity ${abaAtiva === "atestado" ? "opacity-70" : "opacity-0"}`}
        />
      </div>
      <div className="relative flex-1 overflow-hidden bg-surface">
        <div
          ref={conversaRef}
          onPointerDown={arrastoInicio}
          onPointerMove={arrastoMover}
          onPointerUp={arrastoFim}
          onPointerCancel={arrastoFim}
          onDragStart={(e) => e.preventDefault()}
          className={`h-full touch-pan-y space-y-2 overflow-y-auto px-3 py-4 ${dicaArraste ? "pt-9" : ""}`}
          style={{ transform: `translateX(${dxArrasto(arrasto) * 0.45}px)`, transition: arrasto ? "none" : "transform 220ms ease" }}
        >
        <div className="mx-auto w-fit rounded-lg bg-gold/20 px-3 py-1 text-center text-[11px] text-foreground">
          Mensagens do atendimento oficial ValidDoc
        </div>
        {mensagensVisiveis.length === 0 && !roteiro && bot.length === 0 && (
          <div className="max-w-[80%] rounded-2xl rounded-tl-sm bg-background px-3 py-2 text-sm shadow-sm">
            {canal === "suporte"
              ? "Olá! 👋 Aqui é o suporte médico ValidDoc. Um atendente responde em instantes e, se precisar, encaminha você para o médico."
              : canal === "encaminhamento"
                ? "Olá! 👋 Após os dados do paciente, a médica assume — o documento depende de cada situação."
                : "Olá! 👋 Escolha abaixo: solicitar atestado, solicitar encaminhamento ou falar com o suporte médico."}
          </div>
        )}
        {mensagensVisiveis.map((m) => (
          <div key={m.id} className="contents">
          {m.id === divisorId && (
            <div className="flex items-center gap-2 py-1" aria-label="Mensagens novas">
              <div className="h-px flex-1 bg-primary/30" />
              <span className="rounded-full bg-primary/10 px-3 py-0.5 text-[11px] font-semibold text-primary">✨ Mensagens novas</span>
              <div className="h-px flex-1 bg-primary/30" />
            </div>
          )}
          <div className={`flex ${m.autor === "paciente" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm shadow-sm ${
                m.autor === "paciente"
                  ? "rounded-tr-sm bg-primary text-primary-foreground"
                  : "rounded-tl-sm bg-background text-foreground"
              }`}
            >
{m.imagem && (
                <a href={m.imagem} target="_blank" rel="noreferrer" className="mb-1 block">
                  <img src={m.imagem} alt="Foto enviada" className="max-h-64 w-full rounded-xl object-cover" />
                </a>
              )}
              {m.anexo && <AnexoPdfChat anexo={m.anexo} escuro={m.autor === "equipe"} />}
              {m.texto}
              <span className="ml-2 inline-flex items-center gap-0.5 align-bottom text-[10px] opacity-70">
                {hora(m.created_at)}
                {m.autor === "paciente" && (
                  <svg viewBox="0 0 18 10" className={`h-2.5 w-4 ${m.lida ? "text-sky-300" : "text-current opacity-60"}`} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-label={m.lida ? "Visualizada" : "Entregue"}>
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
            <div className="h-px flex-1 bg-border" />
            <span className="rounded-full bg-muted px-3 py-0.5 text-[11px] font-semibold text-muted-foreground">🆕 Nova solicitação</span>
            <div className="h-px flex-1 bg-border" />
          </div>
        )}
        {(roteiro || !atendido) && bot.map((b) =>
          b.texto.endsWith("\u0000") ? (
            <div key={b.id} className="flex justify-end">
              <div className="max-w-[80%] rounded-2xl rounded-tr-sm bg-primary px-3 py-2 text-sm text-primary-foreground shadow-sm">
                {b.texto.slice(0, -1)}
              </div>
            </div>
          ) : (
            <div key={b.id} className="max-w-[85%] rounded-2xl rounded-tl-sm bg-background px-3 py-2 text-sm shadow-sm">
              {b.texto}
              {b.acao === "formulario" &&
                (operador ? (
                  <Link
                    to="/consultar/$codigo"
                    params={{ codigo: operador }}
                    className="mt-2 block rounded-xl bg-primary px-3 py-2 text-center text-xs font-semibold text-primary-foreground"
                  >
                    Preencher meu atestado agora
                  </Link>
                ) : (
                  <Link
                    to="/solicitar-atestado"
                    className="mt-2 block rounded-xl bg-primary px-3 py-2 text-center text-xs font-semibold text-primary-foreground"
                  >
                    Preencher meu atestado agora
                  </Link>
                ))}
              {b.acao === "atendente" && (
                <button
                  onClick={() => void falarComAtendente()}
                  className="mt-2 block w-full rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground"
                >
                  Falar com suporte médico agora
                </button>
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
            onIncorreto={() => void chamar(`⚠️ A prévia do pedido ${pedido.codigo} não está correta. Preciso de ajuda de um atendente.`, true).catch(() => {})}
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
        {dicaArraste && (
          <div className="pointer-events-none absolute inset-x-0 top-2 flex justify-center">
            <div className="flex items-center gap-1 rounded-full bg-background/95 px-3 py-1 text-[11px] text-muted-foreground shadow-sm">
              <ChevronLeft className="anim-setinha-esq size-3" />
              arraste pro lado para trocar o chat
              <ChevronRight className="anim-setinha-dir size-3" />
            </div>
          </div>
        )}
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
          {pergunta.opcoes?.map((o) => {
            const sel = roteiro!.selecionados.includes(o);
            return (
              <button
                key={o}
                onClick={() =>
                  pergunta.multi
                    ? setRoteiro({ ...roteiro!, selecionados: sel ? roteiro!.selecionados.filter((x) => x !== o) : [...roteiro!.selecionados, o] })
                    : void responder(o)
                }
                className={`rounded-full border px-4 py-2.5 text-sm font-semibold ${sel ? "border-primary bg-primary text-primary-foreground" : "border-primary/40 text-primary"}`}
              >
                {o}
              </button>
            );
          })}
          {pergunta.pular && (
            <button onClick={() => void responder("—")} className="rounded-full border border-border px-4 py-2.5 text-sm text-muted-foreground">
              Pular
            </button>
          )}
          <button onClick={() => { setRoteiro(null); falar("Tudo bem, cancelei as perguntas. Escolha outra opção abaixo."); }} className="rounded-full border border-border px-4 py-2.5 text-sm text-muted-foreground">
            Cancelar
          </button>
        </div>
      )}
      {(canal === "atestado" || canal === "encaminhamento") && !roteiro && (
        <div className="space-y-1.5 border-t border-border bg-background px-2 pt-2 pb-1">
          <button
            type="button"
            onClick={() => opcao("fazer")}
            className="flex w-full items-center justify-center gap-1.5 rounded-full bg-primary px-3 py-2.5 text-sm font-semibold text-primary-foreground"
          >
            <FileText className="size-4" /> Solicitar atestado
          </button>
          <button
            type="button"
            onClick={() => opcao("encaminhamento")}
            className="flex w-full items-center justify-center gap-1.5 rounded-full border-2 border-primary bg-primary/5 px-3 py-2.5 text-sm font-semibold text-primary"
          >
            <ClipboardList className="size-4" /> Solicitar encaminhamento
          </button>
          <button
            type="button"
            onClick={() => opcao("suporte_medico")}
            className="flex w-full items-center justify-center gap-1.5 rounded-full border border-border px-3 py-2.5 text-sm font-semibold text-foreground"
          >
            <Headset className="size-4" /> Falar com suporte médico
          </button>
          <button
            type="button"
            onClick={() => opcao("personalizado")}
            className="flex w-full items-center justify-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-primary"
          >
            <Estrela className="size-3.5" /> Atestado personalizado
          </button>
        </div>
      )}
      {canal === "suporte" && !roteiro && !aguardando && (
        <div className="border-t border-border bg-background px-2 pt-2 pb-1">
          <button
            type="button"
            onClick={() => opcao("suporte_medico")}
            className="flex w-full items-center justify-center gap-1.5 rounded-full bg-primary px-3 py-2.5 text-sm font-semibold text-primary-foreground"
          >
            <Headset className="size-4" /> Entrar na fila do suporte médico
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
        className="flex gap-2 border-t border-border bg-background p-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]"
      >
        {pergunta?.multi ? (
          <button
            type="submit"
            disabled={enviando || quantidadeSelecionada === 0}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-base font-bold text-primary-foreground shadow-sm disabled:opacity-40"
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
          className="flex size-10 shrink-0 items-center justify-center rounded-full border border-border text-primary disabled:opacity-40"
        >
          <Camera className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => pdfRef.current?.click()}
          disabled={enviando}
          aria-label="Enviar PDF"
          title="Enviar PDF"
          className="flex size-10 shrink-0 items-center justify-center rounded-full border border-border text-primary disabled:opacity-40"
        >
          <Paperclip className="size-4" />
        </button>
        {pergunta?.chave === "nascimento" ? (
          <input
            type="date"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            className="flex-1 rounded-full border border-border bg-surface px-4 py-2 text-sm outline-none focus:border-primary [&::-webkit-calendar-picker-indicator]:opacity-60"
          />
        ) : (
          <input
            value={texto}
            onChange={(e) => setTexto(pergunta ? mascara(pergunta.chave, e.target.value) : e.target.value)}
            inputMode={pergunta && ["cpf", "telefone", "rg"].includes(pergunta.chave) ? "numeric" : undefined}
            placeholder={pergunta ? "Digite sua resposta" : "Digite uma mensagem"}
            className="flex-1 rounded-full border border-border bg-surface px-4 py-2 text-sm outline-none focus:border-primary"
          />
        )}
        <button
          disabled={enviando || !texto.trim()}
          aria-label="Enviar"
          className="flex size-10 items-center justify-center rounded-full bg-primary text-primary-foreground disabled:opacity-40"
        >
          <Send className="size-4" />
        </button>
          </>
        )}
      </form>
    </div>
  );

  if (embutido)
    return (
      <div
        className="fixed inset-0 z-[90] flex flex-col bg-background sm:relative sm:inset-auto sm:z-auto sm:space-y-3 sm:bg-transparent"
        role="dialog"
        aria-modal="true"
        aria-label="Chat de atendimento"
      >
        <div className="hidden sm:block">
          <AvisoNotificacoes />
        </div>
        {painel}
      </div>
    );
  return (
    <div className="fixed bottom-6 right-6 z-[80] flex flex-col items-end gap-3">
      {aberto && painel}
      {!aberto && (
        <button
          onClick={() => setAberto(true)}
          aria-label="Abrir chat de atendimento"
          className="relative flex size-16 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-2xl transition-transform hover:scale-110"
        >
          <MessageCircle className="size-8" />
          {naoLidas > 0 && (
            <span className="absolute -right-1 -top-1 flex min-w-6 items-center justify-center rounded-full bg-destructive px-1.5 text-xs font-bold text-destructive-foreground">
              {naoLidas}
            </span>
          )}
        </button>
      )}
    </div>
  );
}
