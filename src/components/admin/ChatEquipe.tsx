import { comprimirImagem, lerPdfComoDataUrl } from "@/lib/imagem-chat";
import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, CheckCheck, Copy, CreditCard, Eye, EyeOff, FileText, Forward, MessageCircle, Paperclip, Search, Send } from "lucide-react";
import { AvisoNotificacoes } from "@/components/site/AvisoNotificacoes";
import { AnexoPdfChat } from "@/components/site/AnexoPdfChat";
import { EditorDocumentoEncaminhamento } from "@/components/admin/EditorDocumentoEncaminhamento";
import {
  assumirConversa,
  finalizarConversa,
  listarConversas,
  listarOperadoresChat,
  mensagensEquipe,
  transferirConversa,
  urgenciaFila,
  type ConversaResumo,
  type DadosPacienteChat,
  type MensagemChat,
} from "@/lib/chat.functions";
import { criarCobrancaChat } from "@/lib/cobrancas-chat.functions";
import { encaminhamentoDaConversa } from "@/lib/encaminhamentos.functions";
import type { Encaminhamento } from "@/lib/encaminhamento-tipos";
import { formatarCpf, formatarTelefone } from "@/lib/formato";

const diaHora = (d: string) =>
  new Date(d).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

/** Dia + horário legível: "hoje, 14:17" / "ontem, 09:05" / "10/11, 14:17". */
function quandoCliente(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const agora = new Date();
  const inicioHoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
  const inicioOntem = new Date(inicioHoje);
  inicioOntem.setDate(inicioOntem.getDate() - 1);
  const hora = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  if (d >= inicioHoje) return `hoje, ${hora}`;
  if (d >= inicioOntem) return `ontem, ${hora}`;
  const mesmoAno = d.getFullYear() === agora.getFullYear();
  const data = d.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    ...(mesmoAno ? {} : { year: "2-digit" }),
  });
  return `${data}, ${hora}`;
}

function rotuloCanal(c: ConversaResumo["canal"]) {
  if (c === "suporte") return "Suporte";
  if (c === "encaminhamento") return "Encaminhamento";
  return "Atestado";
}

function tempoEspera(iso: string | null) {
  if (!iso) return "";
  const min = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60_000));
  if (min < 1) return "agora";
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  return `${h}h${min % 60 ? ` ${min % 60}m` : ""}`;
}

/** Momento de referência do cliente: entrada na fila ou última mensagem. */
function momentoCliente(c: ConversaResumo) {
  return c.atendente_pedido_em || c.ultima_mensagem_em || null;
}

function classeLinhaFila(c: ConversaResumo, ativa: boolean) {
  if (ativa) return "bg-teal-100 ring-1 ring-inset ring-teal-400";
  if (c.finalizada_em) return "opacity-55 hover:bg-slate-50";
  // Novo na fila (ninguém pegou) — azul
  if (c.aguardando || !c.operador_codigo) return "bg-sky-50 hover:bg-sky-100";
  // Já peguei / em atendimento — roxo
  return "bg-violet-50 hover:bg-violet-100";
}

type FiltroFila = "ativas" | "fila" | "minhas" | "finalizadas";

export function ChatEquipe() {
  const [conversas, setConversas] = useState<ConversaResumo[]>([]);
  const [filtro, setFiltro] = useState<FiltroFila>("ativas");
  const [buscaInput, setBuscaInput] = useState("");
  const [busca, setBusca] = useState("");
  const [ativa, setAtiva] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<MensagemChat[]>([]);
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState("");
  const [abaPainel, setAbaPainel] = useState<"chat" | "documento">("chat");
  const [doc, setDoc] = useState<Encaminhamento | null>(null);
  const [docErro, setDocErro] = useState("");
  const [docCarregando, setDocCarregando] = useState(false);
  const [finalizando, setFinalizando] = useState(false);
  const [cobrarAberto, setCobrarAberto] = useState(false);
  const [cobrarValor, setCobrarValor] = useState("");
  const [cobrarDesc, setCobrarDesc] = useState("Documento médico");
  const [cobrando, setCobrando] = useState(false);
  const [dadosPaciente, setDadosPaciente] = useState<DadosPacienteChat | null>(null);
  const [verDados, setVerDados] = useState(false);
  const [copiado, setCopiado] = useState("");
  const [transferirAberto, setTransferirAberto] = useState(false);
  const [opsTransferir, setOpsTransferir] = useState<{ codigo: string; nome: string }[]>([]);
  const [opDestino, setOpDestino] = useState("");
  const [transferindo, setTransferindo] = useState(false);
  const fim = useRef<HTMLDivElement>(null);
  const fotoRef = useRef<HTMLInputElement>(null);
  const pdfRef = useRef<HTMLInputElement>(null);
  const buscaTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function recarregarLista(termo = busca) {
    const c = await listarConversas({
      data: {
        incluirFinalizadas: filtro === "finalizadas" || termo.trim().length >= 2,
        busca: termo.trim(),
      },
    });
    setConversas(c);
    setErro("");
  }

  useEffect(() => {
    if (buscaTimer.current) clearTimeout(buscaTimer.current);
    buscaTimer.current = setTimeout(() => setBusca(buscaInput.trim()), 350);
    return () => {
      if (buscaTimer.current) clearTimeout(buscaTimer.current);
    };
  }, [buscaInput]);

  useEffect(() => {
    const carregar = () => void recarregarLista(busca).catch((e) => setErro((e as Error).message));
    void carregar();
    const id = setInterval(carregar, 5000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtro, busca]);

  useEffect(() => {
    if (!ativa) {
      setDadosPaciente(null);
      setVerDados(false);
      return;
    }
    const carregar = () =>
      mensagensEquipe({ data: { conversaId: ativa } }).then((r) => {
        setMsgs(r.mensagens);
        setDadosPaciente(r.dadosPaciente ?? null);
      });
    void carregar();
    const id = setInterval(carregar, 4000);
    return () => clearInterval(id);
  }, [ativa]);

  useEffect(() => {
    fim.current?.scrollIntoView({ block: "end" });
  }, [msgs.length]);

  async function copiarCampo(rotulo: string, valor: string) {
    try {
      await navigator.clipboard.writeText(valor);
      setCopiado(rotulo);
      setTimeout(() => setCopiado(""), 1500);
    } catch {
      /* ignore */
    }
  }

  const buscando = busca.trim().length >= 2;

  const listaFiltrada = useMemo(() => {
    // Busca ignora o filtro de abas para achar o paciente mesmo finalizado / fora da fila.
    if (buscando) return conversas;
    if (filtro === "fila") return conversas.filter((c) => c.aguardando && !c.finalizada_em);
    if (filtro === "minhas") return conversas.filter((c) => c.operador_codigo && !c.aguardando && !c.finalizada_em);
    if (filtro === "finalizadas") return conversas.filter((c) => Boolean(c.finalizada_em));
    return conversas.filter((c) => !c.finalizada_em);
  }, [conversas, filtro, buscando]);

  const naFila = conversas.filter((c) => c.aguardando && !c.finalizada_em).length;
  const atual = conversas.find((c) => c.id === ativa);
  const ehEncaminhamento = atual?.canal === "encaminhamento";

  useEffect(() => {
    setAbaPainel("chat");
    setDoc(null);
    setDocErro("");
  }, [ativa]);

  useEffect(() => {
    if (!ativa || !ehEncaminhamento || abaPainel !== "documento") return;
    setDocCarregando(true);
    setDocErro("");
    encaminhamentoDaConversa({ data: { conversaId: ativa } })
      .then((d) => {
        setDoc(d);
        if (!d) setDocErro("Nenhum documento ligado a esta conversa ainda.");
      })
      .catch((e) => setDocErro((e as Error).message))
      .finally(() => setDocCarregando(false));
  }, [ativa, ehEncaminhamento, abaPainel]);

  async function enviarFoto(f: File | undefined) {
    if (!f || !ativa) return;
    try {
      const imagem = await comprimirImagem(f);
      const r = await mensagensEquipe({ data: { conversaId: ativa, texto, imagem } });
      setMsgs(r.mensagens);
      setTexto("");
      await recarregarLista();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Não foi possível enviar a foto.");
    } finally {
      if (fotoRef.current) fotoRef.current.value = "";
    }
  }

  async function enviarPdf(f: File | undefined) {
    if (!f || !ativa) return;
    try {
      const anexo = await lerPdfComoDataUrl(f);
      const r = await mensagensEquipe({
        data: { conversaId: ativa, texto: texto.trim() || "📄 Documento PDF", anexo },
      });
      setMsgs(r.mensagens);
      setTexto("");
      await recarregarLista();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Não foi possível enviar o PDF.");
    } finally {
      if (pdfRef.current) pdfRef.current.value = "";
    }
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!ativa || !texto.trim()) return;
    const r = await mensagensEquipe({ data: { conversaId: ativa, texto } });
    setMsgs(r.mensagens);
    setTexto("");
    await recarregarLista();
  }

  async function pegar(id?: string) {
    const alvo = id ?? ativa;
    if (!alvo) return;
    try {
      await assumirConversa({ data: { conversaId: alvo } });
      setAtiva(alvo);
      await recarregarLista();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Não foi possível pegar o chat.");
    }
  }

  async function finalizar() {
    if (!ativa) return;
    if (!confirm("Finalizar este atendimento? O paciente some da fila ativa.")) return;
    setFinalizando(true);
    try {
      await finalizarConversa({ data: { conversaId: ativa } });
      setAtiva(null);
      setMsgs([]);
      await recarregarLista();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Não foi possível finalizar.");
    } finally {
      setFinalizando(false);
    }
  }

  async function enviarCobranca() {
    if (!ativa) return;
    setCobrando(true);
    try {
      await criarCobrancaChat({
        data: {
          conversaId: ativa,
          valor: cobrarValor,
          descricao: cobrarDesc || "Documento médico",
        },
      });
      setCobrarAberto(false);
      setCobrarValor("");
      const r = await mensagensEquipe({ data: { conversaId: ativa } });
      setMsgs(r.mensagens);
      await recarregarLista();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Não foi possível criar a cobrança.");
    } finally {
      setCobrando(false);
    }
  }

  async function abrirTransferir() {
    setTransferirAberto(true);
    setOpDestino("");
    try {
      setOpsTransferir(await listarOperadoresChat());
    } catch (e) {
      alert(e instanceof Error ? e.message : "Não foi possível carregar operadores.");
      setTransferirAberto(false);
    }
  }

  async function confirmarTransferir() {
    if (!ativa || !opDestino) return;
    setTransferindo(true);
    try {
      await transferirConversa({ data: { conversaId: ativa, operadorCodigo: opDestino } });
      setTransferirAberto(false);
      setAtiva(null);
      setMsgs([]);
      await recarregarLista();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Não foi possível encaminhar.");
    } finally {
      setTransferindo(false);
    }
  }

  const filtros: { id: FiltroFila; rotulo: string; n?: number }[] = [
    { id: "ativas", rotulo: "Ativas" },
    { id: "fila", rotulo: "Na fila", n: naFila },
    { id: "minhas", rotulo: "Em atendimento" },
    { id: "finalizadas", rotulo: "Finalizadas" },
  ];

  return (
    <div className="mt-2 flex flex-col gap-2">
      <AvisoNotificacoes texto="Ative as notificações para o sistema apitar quando um paciente entrar na fila ou mandar mensagem." />

      <div className="flex flex-wrap items-center gap-1.5">
        {filtros.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFiltro(f.id)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
              filtro === f.id
                ? "bg-teal-700 text-white"
                : "border border-teal-900/10 bg-white text-slate-500"
            }`}
          >
            {f.rotulo}
            {typeof f.n === "number" && f.n > 0 ? ` (${f.n})` : ""}
          </button>
        ))}
        <div className="ml-auto flex flex-wrap gap-3 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-sky-400" /> Novo / fila
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-violet-500" /> Comigo
          </span>
        </div>
      </div>

      <div className="grid h-[calc(100dvh-10rem)] min-h-[560px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:grid-cols-[340px_1fr]">
        <aside className={`flex min-h-0 flex-col border-r border-slate-200 ${ativa ? "hidden md:flex" : "flex"}`}>
          <div className="shrink-0 border-b border-slate-200 bg-white px-4 py-3 text-slate-800">
            <p className="font-bold">Conversas</p>
            <p className="text-[11px] text-slate-500">
              {listaFiltrada.length} · {naFila} na fila
              {buscando ? " · busca" : ""}
            </p>
            <label className="relative mt-2 block">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={buscaInput}
                onChange={(e) => setBuscaInput(e.target.value)}
                placeholder="Nome ou código do documento"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs text-slate-800 outline-none placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:ring-1 focus:ring-teal-500"
              />
            </label>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto bg-white">
            {erro && <p className="p-4 text-sm text-red-600">{erro}</p>}
            {!erro && listaFiltrada.length === 0 && (
              <p className="p-4 text-sm text-slate-500">
                {buscando
                  ? "Nenhuma conversa com esse nome ou código."
                  : "Nenhuma conversa neste filtro."}
              </p>
            )}
            {listaFiltrada.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setAtiva(c.id)}
                className={`flex w-full items-center gap-3 border-b border-slate-100 px-3 py-3 text-left transition-colors ${classeLinhaFila(
                  c,
                  ativa === c.id,
                )}`}
              >
                <div className="relative flex size-12 shrink-0 items-center justify-center rounded-full bg-teal-600 text-base font-bold text-white">
                  {c.nome.slice(0, 1).toUpperCase()}
                  {c.aguardando && (
                    <span
                      className={`absolute -right-0.5 -top-0.5 size-3 rounded-full ring-2 ring-white ${
                        urgenciaFila(c.atendente_pedido_em) === "urgente"
                          ? "animate-pulse bg-red-500"
                          : urgenciaFila(c.atendente_pedido_em) === "atencao"
                            ? "bg-amber-500"
                            : "bg-emerald-500"
                      }`}
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <span className="truncate font-semibold text-slate-800">{c.nome}</span>
                    {!c.operador_codigo && !c.finalizada_em && (
                      <span className="shrink-0 rounded-full bg-sky-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-sky-800">
                        Novo
                      </span>
                    )}
                    {c.operador_codigo && !c.finalizada_em && !c.aguardando && (
                      <span className="shrink-0 rounded-full bg-violet-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-violet-800">
                        Meu
                      </span>
                    )}
                    <span
                      className="ml-auto shrink-0 text-right text-[10px] leading-tight text-slate-500"
                      title={quandoCliente(momentoCliente(c))}
                    >
                      {quandoCliente(momentoCliente(c))}
                      {c.aguardando && c.atendente_pedido_em ? (
                        <span className="mt-0.5 block text-[9px] text-sky-700">
                          espera {tempoEspera(c.atendente_pedido_em)}
                        </span>
                      ) : null}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5">
                    <span className="truncate text-[12px] text-slate-500">{c.ultima || "—"}</span>
                    {c.nao_lidas > 0 && (
                      <span className="ml-auto shrink-0 rounded-full bg-teal-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {c.nao_lidas}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-[10px] text-slate-400">
                    {rotuloCanal(c.canal)}
                    {c.codigo_doc ? ` · ${c.codigo_doc}` : ""}
                    {c.personalizado ? " · Personalizado" : ""}
                    {c.finalizada_em
                      ? " · Finalizada"
                      : c.aguardando
                        ? " · Na fila"
                        : c.operador_codigo
                          ? ` · ${c.operador_codigo}`
                          : " · Livre"}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </aside>

        <section className={`flex min-h-0 flex-col bg-[#f0f2f5] ${ativa ? "flex" : "hidden md:flex"}`}>
          {!atual ? (
            <div className="m-auto max-w-sm px-6 text-center text-sm text-slate-500">
              <MessageCircle className="mx-auto mb-3 size-12 opacity-40" />
              <p className="font-semibold text-slate-800">Fila de atendimento</p>
              <p className="mt-1">
                Paciente entra na fila → você pega → some para os outros → finalize ao concluir.
              </p>
            </div>
          ) : (
            <>
              <div className="flex shrink-0 items-center gap-3 border-b border-slate-200 bg-white px-3 py-2.5 text-slate-800 shadow-sm">
                <button type="button" className="md:hidden" onClick={() => setAtiva(null)} aria-label="Voltar">
                  ←
                </button>
                <div className="flex size-10 items-center justify-center rounded-full bg-teal-600 text-sm font-bold text-white">
                  {atual.nome.slice(0, 1).toUpperCase()}
                </div>
                <div className="mr-auto min-w-0 leading-tight">
                  <p className="truncate font-semibold">{atual.nome}</p>
                  <p className="truncate text-[11px] text-slate-500">
                    {rotuloCanal(atual.canal)}
                    {atual.operador_codigo ? ` · ${atual.operador_codigo}` : " · sem operador"}
                    {atual.aguardando
                      ? ` · na fila · ${tempoEspera(atual.atendente_pedido_em)}`
                      : " · online"}
                    {atual.finalizada_em ? " · finalizada" : ""}
                  </p>
                  <p className="truncate text-[11px] font-medium text-slate-600">
                    Cliente desde {quandoCliente(momentoCliente(atual)) || "—"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setVerDados((v) => !v)}
                  title="Ver dados do paciente (CPF)"
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold ${
                    verDados
                      ? "bg-teal-600 text-white"
                      : "border border-slate-300 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {verDados ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                  Dados
                </button>
                {!atual.operador_codigo && !atual.finalizada_em && (
                  <button
                    type="button"
                    onClick={() => void pegar()}
                    className="rounded-full bg-teal-600 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    Pegar chat
                  </button>
                )}
                {(atual.operador_codigo || atual.aguardando) && !atual.finalizada_em && (
                  <button
                    type="button"
                    onClick={() => void abrirTransferir()}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <Forward className="size-3.5" /> Encaminhar
                  </button>
                )}
                {atual.operador_codigo && !atual.finalizada_em && (
                  <>
                    <button
                      type="button"
                      onClick={() => setCobrarAberto(true)}
                      className="inline-flex items-center gap-1 rounded-full bg-teal-600 px-3 py-1.5 text-xs font-bold text-white"
                    >
                      <CreditCard className="size-3.5" /> Cobrar
                    </button>
                    <button
                      type="button"
                      disabled={finalizando}
                      onClick={() => void finalizar()}
                      className="inline-flex items-center gap-1 rounded-full border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 disabled:opacity-50"
                    >
                      <CheckCheck className="size-3.5" /> Finalizar
                    </button>
                  </>
                )}
              </div>

              {transferirAberto && (
                <div className="shrink-0 border-b border-slate-200 bg-violet-50 px-3 py-3">
                  <p className="text-xs font-semibold text-slate-800">Encaminhar conversa</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Escolha o operador. O chat some da sua lista e aparece na dele.
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <select
                      value={opDestino}
                      onChange={(e) => setOpDestino(e.target.value)}
                      className="min-w-[200px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="">Selecione o operador…</option>
                      {opsTransferir.map((o) => (
                        <option key={o.codigo} value={o.codigo}>
                          {o.nome} ({o.codigo})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!opDestino || transferindo}
                      onClick={() => void confirmarTransferir()}
                      className="rounded-full bg-violet-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
                    >
                      {transferindo ? "Enviando…" : "Enviar"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTransferirAberto(false)}
                      className="rounded-full border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600"
                    >
                      Cancelar
                    </button>
                  </div>
                  {opsTransferir.length === 0 && (
                    <p className="mt-2 text-[11px] text-amber-700">
                      Nenhum outro operador ativo cadastrado.
                    </p>
                  )}
                </div>
              )}

              {verDados && (
                <div className="shrink-0 border-b border-slate-200 bg-white px-3 py-3">
                  <p className="mb-2 text-xs font-semibold text-slate-800">
                    Dados do paciente
                    {dadosPaciente?.codigo ? (
                      <span className="ml-1 font-normal text-slate-500">· pedido {dadosPaciente.codigo}</span>
                    ) : null}
                  </p>
                  {!dadosPaciente || (!dadosPaciente.cpf && !dadosPaciente.telefone && !dadosPaciente.origem) ? (
                    <p className="text-xs text-slate-500">
                      Ainda não há pedido com CPF ligado a esta conversa. No canal atestado, os dados
                      aparecem depois que o paciente termina o formulário.
                    </p>
                  ) : (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {(
                        [
                          ["Nome", dadosPaciente.nome],
                          ["CPF", dadosPaciente.cpf ? formatarCpf(dadosPaciente.cpf) : ""],
                          ["Telefone", dadosPaciente.telefone ? formatarTelefone(dadosPaciente.telefone) : ""],
                          [
                            "Nascimento",
                            dadosPaciente.nascimento
                              ? (() => {
                                  const m = String(dadosPaciente.nascimento).match(/^(\d{4})-(\d{2})-(\d{2})/);
                                  return m ? `${m[3]}/${m[2]}/${m[1]}` : dadosPaciente.nascimento;
                                })()
                              : "",
                          ],
                          [
                            "Cidade",
                            [dadosPaciente.cidade, dadosPaciente.estado].filter(Boolean).join(" - "),
                          ],
                          ["CEP", dadosPaciente.cep ?? ""],
                          ["Endereço", dadosPaciente.endereco ?? ""],
                          ["Hospital", dadosPaciente.hospital ?? ""],
                          ["Dias", dadosPaciente.dias != null ? String(dadosPaciente.dias) : ""],
                          ["Problema", dadosPaciente.problema ?? ""],
                          ["Sintomas", dadosPaciente.sintomas.join(", ")],
                        ] as [string, string][]
                      )
                        .filter(([, v]) => Boolean(v && String(v).trim() && v !== "-"))
                        .map(([rotulo, valor]) => (
                          <div
                            key={rotulo}
                            className="flex items-start justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2"
                          >
                            <div className="min-w-0">
                              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                                {rotulo}
                              </p>
                              <p className="truncate text-sm font-semibold text-slate-800">{valor}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                void copiarCampo(
                                  rotulo,
                                  rotulo === "CPF" ? String(dadosPaciente.cpf ?? "").replace(/\D/g, "") || valor : valor,
                                )
                              }
                              className="shrink-0 rounded-lg p-1.5 text-slate-500 hover:bg-white hover:text-teal-700"
                              title={`Copiar ${rotulo}`}
                            >
                              <Copy className="size-3.5" />
                            </button>
                          </div>
                        ))}
                    </div>
                  )}
                  {copiado && (
                    <p className="mt-2 text-[11px] font-semibold text-teal-700">{copiado} copiado</p>
                  )}
                </div>
              )}

              {cobrarAberto && (
                <div className="shrink-0 space-y-2 border-b border-slate-200 bg-white p-3">
                  <p className="text-xs font-semibold text-slate-800">Cobrar via HubPay (Pix)</p>
                  <div className="flex flex-wrap gap-2">
                    <input
                      value={cobrarValor}
                      onChange={(e) => setCobrarValor(e.target.value)}
                      placeholder="Valor R$ (ex: 49,90)"
                      inputMode="decimal"
                      className="min-w-[8rem] flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-500"
                    />
                    <input
                      value={cobrarDesc}
                      onChange={(e) => setCobrarDesc(e.target.value)}
                      placeholder="Descrição (receita, laudo…)"
                      className="min-w-[10rem] flex-[2] rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-500"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={cobrando || !cobrarValor.trim()}
                      onClick={() => void enviarCobranca()}
                      className="rounded-full bg-teal-600 px-4 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                    >
                      {cobrando ? "Enviando…" : "Enviar cobrança ao paciente"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCobrarAberto(false)}
                      className="rounded-full border border-slate-300 px-4 py-1.5 text-xs font-semibold text-slate-600"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}

              {ehEncaminhamento && (
                <div className="grid shrink-0 grid-cols-2 gap-1 border-b border-slate-200 bg-white p-1.5">
                  <button
                    type="button"
                    onClick={() => setAbaPainel("chat")}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold ${
                      abaPainel === "chat" ? "bg-teal-600 text-white" : "text-slate-500"
                    }`}
                  >
                    <MessageCircle className="size-3.5" /> Chat
                  </button>
                  <button
                    type="button"
                    onClick={() => setAbaPainel("documento")}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold ${
                      abaPainel === "documento" ? "bg-teal-600 text-white" : "text-slate-500"
                    }`}
                  >
                    <FileText className="size-3.5" /> Editar documento
                  </button>
                </div>
              )}

              {abaPainel === "documento" && ehEncaminhamento ? (
                <div className="min-h-0 flex-1 overflow-y-auto bg-white">
                  {docCarregando && (
                    <p className="p-4 text-sm text-slate-500">Carregando documento…</p>
                  )}
                  {docErro && <p className="p-4 text-sm text-red-600">{docErro}</p>}
                  {doc && (
                    <EditorDocumentoEncaminhamento
                      key={doc.id}
                      inicial={doc}
                      compacto
                      onSalvo={setDoc}
                    />
                  )}
                </div>
              ) : (
                <>
                  <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto px-3 py-3 md:px-6">
                    {msgs.map((m) => (
                      <div
                        key={m.id}
                        className={`flex ${m.autor === "equipe" ? "justify-end" : "justify-start"}`}
                      >
                        <div
                          className={`max-w-[min(85%,42rem)] whitespace-pre-wrap rounded-2xl px-2.5 py-1.5 text-[14.5px] leading-snug shadow-sm ${
                            m.autor === "equipe"
                              ? "rounded-tr-sm bg-[#d9fdd3] text-slate-800"
                              : "rounded-tl-sm bg-white text-slate-800"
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
                          {m.anexo && <AnexoPdfChat anexo={m.anexo} />}
                          {m.texto}
                          <span className="ml-2 inline-flex items-center gap-0.5 align-bottom text-[10px] text-slate-400">
                            {diaHora(m.created_at)}
                            {m.autor === "equipe" && (
                              <svg
                                viewBox="0 0 18 10"
                                className={`h-2.5 w-4 ${m.lida_paciente ? "text-sky-500" : "text-current opacity-60"}`}
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.6"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-label={m.lida_paciente ? "Visualizada" : "Entregue"}
                              >
                                <path d="M1 5.5 3.5 8 8 2.5" />
                                <path d="M7 5.5 9.5 8 14 2.5" />
                              </svg>
                            )}
                          </span>
                        </div>
                      </div>
                    ))}
                    <div ref={fim} />
                  </div>

                  {atual.finalizada_em ? (
                    <div className="shrink-0 border-t border-slate-200 bg-white p-4 text-center text-sm text-slate-500">
                      Atendimento finalizado. Se o paciente pedir de novo na conta, volta para a fila.
                    </div>
                  ) : !atual.operador_codigo ? (
                    <div className="shrink-0 border-t border-slate-200 bg-white p-4 text-center">
                      <p className="mb-3 text-sm text-slate-500">
                        Na fila. Ao pegar, some da lista dos outros operadores.
                      </p>
                      <button
                        type="button"
                        onClick={() => void pegar()}
                        className="rounded-full bg-teal-600 px-6 py-2.5 text-sm font-bold text-white"
                      >
                        Pegar chat
                      </button>
                    </div>
                  ) : (
                    <form
                      onSubmit={(e) => void enviar(e)}
                      className="flex shrink-0 items-center gap-1.5 border-t border-slate-200 bg-white px-2 py-2"
                    >
                      <input
                        ref={fotoRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => void enviarFoto(e.target.files?.[0])}
                      />
                      <input
                        ref={pdfRef}
                        type="file"
                        accept="application/pdf,.pdf"
                        className="hidden"
                        onChange={(e) => void enviarPdf(e.target.files?.[0])}
                      />
                      <button
                        type="button"
                        onClick={() => fotoRef.current?.click()}
                        aria-label="Enviar foto"
                        className="flex size-11 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
                      >
                        <Camera className="size-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => pdfRef.current?.click()}
                        aria-label="Enviar PDF"
                        title="Enviar PDF"
                        className="flex size-11 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
                      >
                        <Paperclip className="size-5" />
                      </button>
                      <input
                        value={texto}
                        onChange={(e) => setTexto(e.target.value)}
                        placeholder="Digite uma mensagem"
                        className="min-h-11 flex-1 rounded-full border border-slate-200 bg-[#f0f2f5] px-4 py-2.5 text-[15px] text-slate-800 outline-none placeholder:text-slate-400 focus:border-teal-500 focus:bg-white"
                      />
                      <button
                        type="submit"
                        aria-label="Enviar"
                        className="flex size-11 items-center justify-center rounded-full bg-teal-600 text-white"
                      >
                        <Send className="size-5" />
                      </button>
                    </form>
                  )}
                </>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
