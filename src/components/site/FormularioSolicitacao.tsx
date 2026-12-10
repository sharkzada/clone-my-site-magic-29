import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Brain,
  Bug,
  Check,
  Clock,
  Gift,
  Lock,
  Plus,
  ShieldCheck,
  Stethoscope,
  Thermometer,
  Ticket,
  UserPlus,
  X,
  Zap,
} from "lucide-react";
import { AtestadoDocumento } from "@/components/atestado/AtestadoDocumento";
import { formatarCpf, formatarTelefone, cpfValido } from "@/lib/formato";
import { buscarCep, formatarCep } from "@/lib/viacep";
import { HOSPITAIS } from "@/lib/hospitais";
import {
  criarAtestado,
  atualizarSolicitacao,
  marcarAguardandoPagamento,
} from "@/lib/atestados.functions";
import { aplicarCredito, minhaConta, vincularAtestado } from "@/lib/clientes.functions";
import { aplicarCupomPedido, descontoPercentualConta } from "@/lib/cupons.functions";
import { prepararContaCliente } from "@/lib/conta-cliente";
import { sugerirCid } from "@/lib/cid";
import {
  abrirWhatsappAtendimento,
  gravarLeadWhatsapp,
  mensagemWhatsappComDados,
  MSG_WHATSAPP_CORRIGIR_ATESTADO,
  MSG_WHATSAPP_FINALIZAR_PIX,
  useAdicionais,
  usePrecosDias,
  useSiteConfig,
} from "@/lib/site-config";
import {
  comExtraAssinaturaFisica,
  EXTRA_ASSINATURA_FISICA,
  type TipoAssinatura,
} from "@/lib/assinatura-fisica";
import { gravarClaimPedidoConvidado } from "@/lib/cliente-convidado";
import {
  conversaoContatoWhatsApp,
  conversaoGoogleAds,
  eventoGoogle,
} from "@/components/site/Rastreamento";
import type { Operador } from "@/lib/operadores.functions";
import {
  bannerContaJaDispensado,
  deveIncentivarCriarConta,
  dispensarBannerConta,
  marcarPedidoNesteAparelho,
  registrarVisitaSolicitar,
} from "@/lib/visitante-retorno";

const STEPS = ["PROBLEMA", "MÉDICO", "SINTOMAS", "AVALIAÇÃO", "DADOS", "FINALIZAÇÃO"];

const PROBLEMAS = [
  { label: "Gastroenterite", icon: Activity },
  { label: "Sintoma de coronavírus", icon: Bug },
  { label: "Estresse", icon: Zap },
  { label: "Enxaqueca", icon: Brain },
  { label: "Dor nas costas", icon: Activity },
  { label: "Cólica menstrual", icon: Activity },
  { label: "Cistite", icon: Activity },
  { label: "Outros", icon: Plus },
  { label: "Resfriado / gripe", icon: Thermometer },
];

const SINTOMAS = [
  "Febre",
  "Náusea",
  "Diarreia",
  "Tosse sem catarro",
  "Tosse com catarro",
  "Mal-estar",
  "Fadiga",
  "Pressão arterial elevada",
  "O corpo não pode se mover livremente",
  "Evento estressante na vida",
  "Distúrbio do sono",
];





import { ESTADOS } from "@/lib/localidades";
import { useCidades } from "@/lib/useCidades";



export function FormularioSolicitacao({ operador }: { operador?: Operador | null }) {
  const EXTRAS = useAdicionais();
  const OPCOES_DIAS = usePrecosDias();
  const [step, setStep] = useState(0);
  const [problema, setProblema] = useState("");
  const [diagnostico, setDiagnostico] = useState("");
  const [sintomas, setSintomas] = useState<string[]>([]);
  const [detalhes, setDetalhes] = useState("");
  const [inicio, setInicio] = useState("");
  const [dias, setDias] = useState(1);
  const [hospital, setHospital] = useState("");
  const [outroHospital, setOutroHospital] = useState("");
  const [cpf, setCpf] = useState("");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [telefone, setTelefone] = useState("");
  const [tipoAssinatura, setTipoAssinatura] = useState<TipoAssinatura>("digital");
  const [cidade, setCidade] = useState("");
  const [estado, setEstado] = useState("");
  const [nascimento, setNascimento] = useState("");
  const [cep, setCep] = useState("");
  const [endereco, setEndereco] = useState("");
  const [cepStatus, setCepStatus] = useState("");
  const { cidades: cidadesUf, carregando: carregandoCidades } = useCidades(estado);

  async function aoDigitarCep(v: string) {
    const formatado = formatarCep(v);
    setCep(formatado);
    const digitos = formatado.replace(/\D/g, "");
    if (digitos.length !== 8) {
      setCepStatus("");
      return;
    }
    setCepStatus("Buscando CEP...");
    const dados = await buscarCep(digitos);
    if (!dados) {
      setCepStatus("CEP não encontrado — preencha manualmente.");
      return;
    }
    setCepStatus(`Cidade encontrada: ${dados.cidade} ${dados.uf}`);
    // No atestado só entram cidade e estado — não grava rua/bairro do CEP.
    setEndereco("");
    if (dados.uf) setEstado(dados.uf);
    if (dados.cidade) setCidade(dados.cidade);
  }
  const [extras, setExtras] = useState<string[]>([]);
  const pagamentoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (step !== 5) return;
    const t = setTimeout(() => {
      pagamentoRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 120);
    return () => clearTimeout(t);
  }, [step]);
  const [aceitaTermos, setAceitaTermos] = useState(false);
  const [codigo, setCodigo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState("");
  const [enviadoWpp, setEnviadoWpp] = useState(false);

  useEffect(() => {
    if (operador?.codigo) localStorage.setItem("validdoc_op", operador.codigo);
  }, [operador?.codigo]);

  const base = useMemo(
    () => OPCOES_DIAS.find((o) => o.dias === dias)?.preco ?? 39.9,
    [dias, OPCOES_DIAS],
  );

  const total = useMemo(
    () =>
      base +
      extras.reduce((acc, id) => acc + (EXTRAS.find((e) => e.chave === id)?.preco ?? 0), 0),
    [base, extras],
  );


  const telefoneOk = telefone.replace(/\D/g, "").length >= 10;
  const podeAvancar = [
    !!problema,
    !!diagnostico,
    sintomas.length > 0,
    !!inicio,
    !!telefoneOk && !!cidade && !!estado && cpfValido(cpf) && !!nome.trim() && !!tipoAssinatura,
    aceitaTermos,
  ][step];

  function extrasComAssinatura(lista: string[]) {
    const limpa = lista.filter(
      (e) => e !== "qr" && e !== "cid" && e !== EXTRA_ASSINATURA_FISICA,
    );
    return tipoAssinatura === "fisica" ? comExtraAssinaturaFisica(limpa) : limpa;
  }

  function toggle(list: string[], value: string, setter: (v: string[]) => void) {
    setter(list.includes(value) ? list.filter((i) => i !== value) : [...list, value]);
  }

  const hospitalFinal = outroHospital || hospital || "";

  const cidSugerido = useMemo(
    () => sugerirCid(problema, sintomas, `${diagnostico} ${detalhes}`),
    [problema, sintomas, diagnostico, detalhes],
  );

  const configSite = useSiteConfig();

  const [escolhaConta, setEscolhaConta] = useState<"carregando" | "pendente" | "convidado" | "conta">(
    "carregando",
  );
  const [retornoAparelho, setRetornoAparelho] = useState(false);
  const [mostrarBannerConta, setMostrarBannerConta] = useState(false);
  const logado = escolhaConta === "conta";

  useEffect(() => {
    registrarVisitaSolicitar();
    const retorno = deveIncentivarCriarConta();
    setRetornoAparelho(retorno);
    if (retorno && !bannerContaJaDispensado()) setMostrarBannerConta(true);
  }, []);
  const [saldoConta, setSaldoConta] = useState(0);
  const [minimoConta, setMinimoConta] = useState(15);
  const [usarCredito, setUsarCredito] = useState(false);
  const [descontoAplicado, setDescontoAplicado] = useState(0);
  const [cupomCodigo, setCupomCodigo] = useState("");
  const [cupomMsg, setCupomMsg] = useState("");
  const [mostrarCampoCupom, setMostrarCampoCupom] = useState(false);
  const [pctCupomConta, setPctCupomConta] = useState(0);

  useEffect(() => {
    let ativo = true;
    void (async () => {
      const r = await prepararContaCliente();
      if (!ativo) return;
      if (!r.ok) {
        setEscolhaConta("pendente");
        return;
      }
      setEscolhaConta("conta");
      try {
        const [conta, cup] = await Promise.all([
          minhaConta(),
          descontoPercentualConta().catch(() => ({ percentual: 0 })),
        ]);
        if (conta && ativo) {
          setSaldoConta(conta.saldo);
          setMinimoConta(conta.minimo);
          if (conta.nome) setNome((n) => n || conta.nome || "");
          if (conta.email) setEmail((e) => e || conta.email || "");
        }
        if (ativo) setPctCupomConta(cup.percentual);
      } catch {
        /* ignore */
      }
    })();
    return () => {
      ativo = false;
    };
  }, []);

  async function salvarFicha(): Promise<string> {
    if (codigo) return codigo;
    const extrasFinais = extrasComAssinatura(extras);
    const emailPedido = email.trim();
    const r = await criarAtestado({
      data: {
        paciente_nome: nome || "Não informado",
        cpf,
        ...(emailPedido ? { email: emailPedido } : {}),
        telefone,
        cidade,
        estado,
        nascimento: nascimento,
        endereco: endereco,
        cep: cep,
        problema,
        diagnostico_previo: diagnostico,
        sintomas,
        detalhes,
        inicio_sintomas: inicio,
        dias,
        hospital: hospitalFinal,
        extras: extrasFinais,
        valor: total,
        cid: cidSugerido || "",
        operador_codigo: operador?.codigo ?? null,
        regiao: operador?.regiao ?? "SP",
      },
    });
    setCodigo(r.codigo);
    marcarPedidoNesteAparelho();
    gravarLeadWhatsapp({ nome, cpf, telefone, codigo: r.codigo });
    gravarClaimPedidoConvidado({ codigo: r.codigo, cpf, telefone, nome });
    if (logado) {
      try {
        await vincularAtestado({ data: { codigo: r.codigo } });
      } catch {
        /* não bloqueia */
      }
    }
    return r.codigo;
  }

  async function irParaResumo() {
    setErroEnvio("");
    if (!cpfValido(cpf)) {
      setErroEnvio("CPF inválido. Corrija para prosseguir.");
      return;
    }
    setEnviando(true);
    try {
      await salvarFicha();
      setStep(5);
    } catch (e) {
      setErroEnvio((e as Error).message || "Falha ao salvar a ficha.");
    } finally {
      setEnviando(false);
    }
  }

  function abrirWhatsappPedido(
    codigoFinal: string,
    motivo: "finalizar" | "corrigir" | "incorreto" | "ajuda" = "ajuda",
  ) {
    const cabeca =
      motivo === "finalizar"
        ? MSG_WHATSAPP_FINALIZAR_PIX
        : motivo === "corrigir" || motivo === "incorreto"
          ? MSG_WHATSAPP_CORRIGIR_ATESTADO
          : "Olá! Preciso de ajuda com minha solicitação de atestado.";
    const texto = mensagemWhatsappComDados(cabeca, {
      nome,
      cpf,
      telefone,
      codigo: codigoFinal,
    });
    const extra = [
      ...(operador ? [`*Operador:* ${operador.nome} (${operador.regiao})`] : []),
      `*Problema:* ${problema || "-"}`,
      `*Dias de afastamento:* ${dias}`,
      `*Valor:* R$ ${total.toFixed(2).replace(".", ",")}`,
      motivo === "finalizar"
        ? "*Pedido:* quero só fazer o Pix — pode gerar o link e pedir o comprovante para validar."
        : "",
    ]
      .filter(Boolean)
      .join("\n");
    abrirWhatsappAtendimento(configSite, `${texto}\n${extra}`);
  }

  async function registrarPedido() {
    const codigoFinal = await salvarFicha();
    await atualizarSolicitacao({
      data: {
        codigo: codigoFinal,
        extras: extrasComAssinatura(extras),
        valor: total,
        dias,
        cid: cidSugerido || "",
      },
    });
    eventoGoogle("pedido_finalizado", {
      value: total,
      currency: "BRL",
      transaction_id: codigoFinal,
      items: [{ item_name: problema || "Atestado médico", quantity: dias }],
    });
    conversaoGoogleAds(configSite, total);
    return codigoFinal;
  }

  async function finalizarNoWhatsapp() {
    setErroEnvio("");
    if (!cpfValido(cpf)) {
      setErroEnvio("CPF inválido. Corrija o CPF para continuar.");
      return;
    }
    if (!telefoneOk) {
      setErroEnvio("Informe um telefone válido com DDD para continuar.");
      return;
    }
    setEnviando(true);
    try {
      const codigoFinal = await registrarPedido();
      try {
        await marcarAguardandoPagamento({ data: { codigo: codigoFinal } });
      } catch {
        /* não bloqueia o WhatsApp */
      }
      if (logado && (pctCupomConta > 0 || cupomCodigo.trim())) {
        try {
          const r = await aplicarCupomPedido({
            data: {
              pedidoCodigo: codigoFinal,
              ...(cupomCodigo.trim() ? { cupomCodigo: cupomCodigo.trim() } : {}),
            },
          });
          setCupomMsg(`${r.percentual}% OFF (−R$ ${r.desconto.toFixed(2).replace(".", ",")})`);
          setDescontoAplicado((d) => d + r.desconto);
          setPctCupomConta(r.percentual);
        } catch (e) {
          if (cupomCodigo.trim()) {
            setCupomMsg((e as Error).message);
            setErroEnvio((e as Error).message);
            setEnviando(false);
            return;
          }
        }
      }
      if (logado && usarCredito && descontoAplicado === 0) {
        try {
          const r = await aplicarCredito({ data: { codigo: codigoFinal } });
          setDescontoAplicado((d) => d + r.desconto);
        } catch {
          /* segue sem desconto */
        }
      }
      gravarLeadWhatsapp({ nome, cpf, telefone, codigo: codigoFinal });
      gravarClaimPedidoConvidado({ codigo: codigoFinal, cpf, telefone, nome });
      conversaoContatoWhatsApp(configSite);
      abrirWhatsappPedido(codigoFinal, "finalizar");
      setEnviadoWpp(true);
    } catch (e) {
      setErroEnvio((e as Error).message || "Falha ao registrar o pedido.");
    } finally {
      setEnviando(false);
    }
  }




  return (
    <div className="min-h-screen bg-surface">
      <div className="mx-auto max-w-3xl px-5 pb-20 pt-12 sm:pt-16">
        {operador ? (
          <p className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-2 text-sm font-semibold text-primary">
            <ShieldCheck className="size-4" /> Atendimento com {operador.nome} — {operador.regiao}
          </p>
        ) : (
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-base text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-5" /> Voltar para Início
          </Link>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            Solicitação Expressa
          </h1>
          <div className="min-w-[200px]">
            <p className="flex items-center justify-end gap-2 text-sm font-semibold tracking-widest text-muted-foreground">
              <ShieldCheck className="size-5 text-primary" /> AMBIENTE 100% SEGURO
            </p>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-border">
              <div
                className="h-full rounded-full bg-primary transition-all duration-300"
                style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
              />
            </div>
          </div>
        </div>

        <ol className="mt-10 grid grid-cols-6 gap-2">
          {STEPS.map((label, i) => {
            const done = i < step;
            const active = i === step;
            return (
              <li key={label} className="flex flex-col items-center gap-2">
                <span
                  className={`flex size-10 sm:size-11 items-center justify-center rounded-full border-2 text-base font-bold transition-colors ${
                    done
                      ? "border-primary bg-primary text-primary-foreground"
                      : active
                        ? "border-primary bg-background text-primary"
                        : "border-border bg-background text-muted-foreground"
                  }`}
                >
                  {done ? <Check className="size-5" /> : i + 1}
                </span>
                <span
                  className={`hidden text-center text-xs font-semibold tracking-wider sm:block ${
                    active ? "text-primary" : "text-muted-foreground"
                  }`}
                >
                  {label}
                </span>
              </li>
            );
          })}
        </ol>


        {escolhaConta === "pendente" && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-foreground/50 px-4">
            <div className="w-full max-w-md rounded-3xl bg-background p-6 shadow-xl sm:p-8">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-bold text-emerald-900">
                <Gift className="size-3.5" /> Oferta de boas-vindas
              </span>
              <h2 className="mt-3 text-xl font-extrabold leading-snug">
                Crie sua conta e ganhe{" "}
                <span className="text-primary">10% de desconto</span> agora
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {retornoAparelho
                  ? "Que bom te ver de novo! Com conta grátis você destrava 10% OFF neste pedido, guarda o histórico e ainda acumula cupons."
                  : "Cadastro rápido: 10% OFF na hora, histórico dos atestados e cupons exclusivos. Ou siga como convidado — seus dados (telefone e CPF) já ficam salvos."}
              </p>
              <ul className="mt-4 space-y-2 text-sm text-slate-700">
                <li className="flex gap-2">
                  <Ticket className="mt-0.5 size-4 shrink-0 text-teal-700" />
                  10% de desconto automático na conta nova
                </li>
                <li className="flex gap-2">
                  <UserPlus className="mt-0.5 size-4 shrink-0 text-teal-700" />
                  Histórico dos pedidos e indicação com saldo
                </li>
              </ul>
              <div className="mt-6 space-y-3">
                <Link
                  to="/auth"
                  search={{ voltar: "/solicitar-atestado" }}
                  className="block w-full rounded-xl bg-primary px-5 py-3 text-center font-semibold text-primary-foreground"
                >
                  Criar conta e ganhar 10% OFF
                </Link>
                <button
                  type="button"
                  onClick={() => setEscolhaConta("convidado")}
                  className="block w-full rounded-xl border border-border px-5 py-3 text-sm font-semibold text-muted-foreground"
                >
                  Continuar como convidado
                </button>
              </div>
            </div>
          </div>
        )}

        {escolhaConta === "convidado" && retornoAparelho && mostrarBannerConta && (
          <div className="mt-6 rounded-2xl border border-emerald-300/60 bg-emerald-50 px-4 py-3.5 shadow-sm">
            <div className="flex items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white">
                <Gift className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-extrabold text-emerald-950">
                  Ainda dá tempo: 10% OFF com conta grátis
                </p>
                <p className="mt-1 text-[12px] leading-snug text-emerald-900/80">
                  Crie a conta em segundos e o desconto entra na hora. Como convidado o pedido
                  também é salvo — depois é só cadastrar a senha.
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <Link
                    to="/auth"
                    search={{ voltar: "/solicitar-atestado" }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-teal-700 px-3.5 py-1.5 text-xs font-bold text-white"
                  >
                    <UserPlus className="size-3.5" /> Quero 10% OFF
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      dispensarBannerConta();
                      setMostrarBannerConta(false);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800/70 underline"
                  >
                    Agora não
                  </button>
                </div>
              </div>
              <button
                type="button"
                aria-label="Fechar"
                onClick={() => {
                  dispensarBannerConta();
                  setMostrarBannerConta(false);
                }}
                className="rounded-full p-1 text-emerald-800/50 hover:bg-emerald-100"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>
        )}

        <div className="mt-10 rounded-3xl bg-background p-6 sm:p-9 md:p-10 shadow-sm">
          {step === 0 && (
            <Bloco titulo="Qual seu problema de saúde?" sub="Selecione o motivo principal do seu atestado.">
              <div className="grid gap-4 sm:grid-cols-2">
                {PROBLEMAS.map(({ label, icon: Icon }) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setProblema(label)}
                    className={`flex items-center gap-4 rounded-2xl border bg-background px-5 py-5 text-left text-base shadow-sm transition-colors ${
                      problema === label ? "border-primary ring-1 ring-primary" : "border-border"
                    }`}
                  >
                    <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Icon className="size-5" />
                    </span>
                    <span className="flex-1">{label}</span>
                    <span
                      className={`size-6 rounded-full border ${
                        problema === label ? "border-primary bg-primary" : "border-border"
                      }`}
                    />
                  </button>
                ))}
              </div>
            </Bloco>
          )}


          {step === 1 && (
            <Bloco titulo="Diagnóstico Prévio" sub="Informação importante para o médico avaliador.">
              <p className="flex items-center justify-center gap-2 text-center text-sm font-semibold tracking-widest text-primary">
                <Stethoscope className="size-5" /> UM MÉDICO JÁ TE DIAGNOSTICOU ESTA DOENÇA
                PESSOALMENTE?*
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-4">
                {["Sim", "Não", "Talvez"].map((op) => (
                  <button
                    key={op}
                    type="button"
                    onClick={() => setDiagnostico(op)}
                    className={`min-w-[110px] rounded-xl border px-10 py-4 text-base transition-colors ${
                      diagnostico === op
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-surface text-foreground"
                    }`}
                  >
                    {op}
                  </button>
                ))}
              </div>
            </Bloco>
          )}

          {step === 2 && (
            <Bloco titulo="Seus Sintomas" sub="Escolha os sintomas que você está sentindo no momento.">
              <div className="flex flex-wrap justify-center gap-3">
                {SINTOMAS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => toggle(sintomas, s, setSintomas)}
                    className={`rounded-full border px-5 py-3 text-base transition-colors ${
                      sintomas.includes(s)
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background text-foreground"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </Bloco>
          )}


          {step === 3 && (
            <Bloco titulo="Detalhes Finais" sub="Informações sobre a data de início e período desejado do atestado.">
              <label className="block text-base font-medium">
                Outros sintomas ou detalhes que gostaria de mencionar?
                <textarea
                  value={detalhes}
                  onChange={(e) => setDetalhes(e.target.value)}
                  rows={5}
                  placeholder="Descreva aqui outros sintomas ou detalhes importantes..."
                  className="mt-3 w-full rounded-xl border border-border bg-background px-4 py-4 text-base outline-none focus:border-primary"
                />
              </label>

              <label className="mt-7 block text-base font-medium">
                A partir de qual data quer que inicie seu atestado?
                <input
                  type="date"
                  value={inicio}
                  onChange={(e) => setInicio(e.target.value)}
                  className="mt-3 w-full rounded-xl border border-border bg-background px-4 py-4 text-base outline-none focus:border-primary"
                />
              </label>

              <div className="mt-4 flex flex-wrap gap-2">
                {[
                  ["Hoje", 0],
                  ["Ontem", 1],
                  ["Anteontem", 2],
                  ["Há 7 dias", 7],
                ].map(([label, offset]) => (
                  <button
                    key={label as string}
                    type="button"
                    onClick={() => {
                      const d = new Date();
                      d.setDate(d.getDate() - (offset as number));
                      setInicio(d.toISOString().slice(0, 10));
                    }}
                    className="rounded-full border border-border px-5 py-2 text-sm"
                  >
                    {label}
                  </button>
                ))}
              </div>

              <p className="mt-7 text-base font-medium">Dias de afastamento necessários</p>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {OPCOES_DIAS.map((o) => (
                  <button
                    key={o.dias}
                    type="button"
                    onClick={() => setDias(o.dias)}
                    className={`rounded-2xl border bg-background px-3 py-4 text-center transition-colors ${
                      dias === o.dias
                        ? "border-primary bg-primary/10 ring-1 ring-primary"
                        : "border-border hover:border-primary/40"
                    }`}
                  >
                    <span className="block text-base font-semibold text-foreground">
                      {o.dias} {o.dias === 1 ? "dia" : "dias"}
                    </span>
                    <span
                      className={`mt-1 block text-sm ${
                        dias === o.dias ? "text-primary" : "text-muted-foreground"
                      }`}
                    >
                      R$ {o.preco.toFixed(2).replace(".", ",")}
                    </span>
                  </button>
                ))}
              </div>
              <p className="mt-4 rounded-2xl bg-primary/10 px-4 py-4 text-sm text-muted-foreground">
                O período final de afastamento será definido pelo médico após a avaliação do seu
                caso clínico.
              </p>

              <p className="mt-7 text-base font-medium">Escolher Hospital de preferência (opcional)</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {HOSPITAIS.map((h) => (
                  <button
                    key={h.nome}
                    type="button"
                    onClick={() => setHospital(hospital === h.nome ? "" : h.nome)}
                    className={`flex flex-col items-center gap-3 rounded-2xl border bg-background px-4 py-5 text-sm transition-colors ${
                      hospital === h.nome
                        ? "border-primary ring-1 ring-primary"
                        : "border-border hover:border-primary/40"
                    }`}
                  >
                    <span className="flex h-20 w-full items-center justify-center">
                      <img
                        src={h.logo}
                        alt={`Logo ${h.nome}`}
                        loading="lazy"
                        className="max-h-16 max-w-[85%] object-contain"
                      />
                    </span>
                    <span className="text-muted-foreground">{h.nome}</span>
                  </button>
                ))}
              </div>

              <label className="mt-5 block text-base font-medium">
                Não encontrou o hospital que deseja?
                <input
                  value={outroHospital}
                  onChange={(e) => setOutroHospital(e.target.value.replace(/[\n\r]/g, "").slice(0, 60))}
                  maxLength={60}
                  placeholder="Ex.: Hospital Santa Rita"
                  className="mt-3 w-full rounded-xl border border-border bg-background px-4 py-4 text-base outline-none focus:border-primary"
                />
                <span className="mt-2 block text-sm font-normal text-muted-foreground">
                  Digite apenas o nome da instituição — não coloque endereço, rua ou CEP.
                </span>
              </label>

            </Bloco>
          )}


          {step === 4 && (
            <Bloco
              titulo="Informe seus dados pessoais"
              sub="Essas informações serão usadas para gerar seu atestado médico."
            >
              <div className="mx-auto max-w-lg space-y-5">
                <div>
                  <label className="block text-base font-medium">
                    CPF *
                    <input
                      type="text"
                      inputMode="numeric"
                      value={cpf}
                      placeholder="000.000.000-00"
                      onChange={(e) => setCpf(formatarCpf(e.target.value))}
                      className={`mt-3 w-full rounded-xl border bg-background px-4 py-4 text-base font-normal outline-none focus:border-primary ${
                        cpf.replace(/\D/g, "").length === 11 && !cpfValido(cpf)
                          ? "border-destructive focus:border-destructive"
                          : cpfValido(cpf)
                            ? "border-primary"
                            : "border-border"
                      }`}
                    />
                  </label>
                  {cpf.replace(/\D/g, "").length > 0 && cpf.replace(/\D/g, "").length < 11 && (
                    <p className="mt-2 text-sm text-muted-foreground">
                      Digite os 11 dígitos do CPF.
                    </p>
                  )}
                  {cpf.replace(/\D/g, "").length === 11 && !cpfValido(cpf) && (
                    <p className="mt-2 text-sm font-bold text-destructive">
                      CPF inválido — confira os números para continuar.
                    </p>
                  )}
                  {cpfValido(cpf) && (
                    <p className="mt-2 text-sm font-medium text-primary">
                      CPF válido.
                    </p>
                  )}
                </div>

                <Campo
                  label="Nome Completo *"
                  value={nome}
                  onChange={setNome}
                  placeholder="Digite seu nome completo"
                />
                <div>
                  <Campo
                    label="Telefone *"
                    value={telefone}
                    onChange={(v) => setTelefone(formatarTelefone(v))}
                    inputMode="tel"
                    placeholder="(00) 00000-0000"
                  />
                  <p className="mt-1.5 text-sm text-muted-foreground">
                    Usamos o telefone para liberar o acesso após o Pix e localizar seu pedido.
                  </p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-base font-medium">
                    Data de nascimento
                    <input
                      type="date"
                      value={nascimento}
                      onChange={(e) => setNascimento(e.target.value)}
                      className="mt-3 w-full rounded-xl border border-border bg-background px-4 py-4 text-base outline-none focus:border-primary"
                    />
                  </label>
                  <label className="block text-base font-medium">
                    CEP
                    <input
                      type="text"
                      inputMode="numeric"
                      value={cep}
                      placeholder="00000-000"
                      onChange={(e) => void aoDigitarCep(e.target.value)}
                      className="mt-3 w-full rounded-xl border border-border bg-background px-4 py-4 text-base outline-none focus:border-primary"
                    />
                    {cepStatus && (
                      <p className="mt-1.5 text-sm text-muted-foreground">{cepStatus}</p>
                    )}
                  </label>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-base font-medium">
                    Estado *
                    <select
                      value={estado}
                      onChange={(e) => {
                        setEstado(e.target.value);
                        setCidade("");
                      }}
                      className="mt-3 w-full rounded-xl border border-border bg-background px-4 py-4 text-base outline-none focus:border-primary"
                    >
                      <option value="">Selecione</option>
                      {ESTADOS.map((uf) => (
                        <option key={uf} value={uf}>
                          {uf}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-base font-medium">
                    Cidade *
                    <select
                      value={cidade}
                      onChange={(e) => setCidade(e.target.value)}
                      disabled={!estado}
                      className="mt-3 w-full rounded-xl border border-border bg-background px-4 py-4 text-base outline-none focus:border-primary disabled:opacity-50"
                    >
                      <option value="">
                        {!estado
                          ? "Selecione o estado"
                          : carregandoCidades
                            ? "Carregando cidades..."
                            : "Selecione a cidade"}
                      </option>
                      {cidadesUf.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="rounded-2xl border border-border bg-surface/60 p-4">
                  <p className="text-base font-semibold">Tipo de assinatura *</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Escolha como o médico assina o documento na prévia e no PDF final.
                  </p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {(
                      [
                        ["digital", "Assinatura digital", "QR Code e assinatura eletrônica CFM"],
                        ["fisica", "Assinatura física", "Carimbo e rubrica no documento"],
                      ] as const
                    ).map(([valor, titulo, sub]) => (
                      <button
                        key={valor}
                        type="button"
                        onClick={() => setTipoAssinatura(valor)}
                        className={`rounded-2xl border px-4 py-4 text-left transition-colors ${
                          tipoAssinatura === valor
                            ? "border-primary bg-primary/10 ring-1 ring-primary"
                            : "border-border bg-background"
                        }`}
                      >
                        <span className="block text-sm font-bold">{titulo}</span>
                        <span className="mt-1 block text-xs text-muted-foreground">{sub}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </Bloco>
          )}


          {step === 5 && (
            <div className="space-y-6">
              <div className="rounded-2xl bg-primary/10 p-6">
                <p className="text-xl font-bold text-primary">
                  Olá{nome ? `, ${(nome.split(" ")[0] ?? "").toUpperCase()}` : ""}!
                </p>
                <p className="mt-1 text-base text-muted-foreground">
                  Estamos quase lá! Confira os detalhes do seu atestado antes de finalizar.
                </p>
              </div>

              <div>
                <p className="text-base font-semibold">Prévia do seu atestado</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Documento gerado com os dados que você preencheu. A prévia não tem validade: o
                  QR Code só passa a validar como documento autêntico após a confirmação do
                  pagamento e a liberação pela nossa equipe.
                </p>
                <div className="mt-3">
                  <AtestadoDocumento
                    previa
                    marcaDagua
                    forcarFisica={tipoAssinatura === "fisica"}
                    dados={{
                      codigo: codigo || "PREVIA00",
                      pacienteNome: nome,
                      cpf: cpf || undefined,
                      cidade: cidade || undefined,
                      estado: estado || undefined,
                      nascimento: nascimento || null,
                      endereco: endereco || null,
                      cep: cep || null,
                      hospital: hospitalFinal || undefined,
                      dias,
                      inicio,
                      cid: cidSugerido || null,
                      tipoAssinatura,
                    }}
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-[#25D366]/40 bg-[#25D366]/10 p-6">
                <p className="text-base font-semibold text-[#075E54]">
                  O atestado não ficou como queria?
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  Chame a médica agora para corrigir. A mensagem já vai com seu nome e CPF para
                  localizar o pedido rápido no sistema.
                </p>
                <button
                  type="button"
                  onClick={() => abrirWhatsappPedido(codigo || "SEM-CODIGO", "corrigir")}
                  className="mt-4 w-full rounded-full bg-[#25D366] px-4 py-3 text-sm font-bold text-white"
                >
                  Chamar a médica no WhatsApp
                </button>
              </div>

              <div className="rounded-2xl bg-surface p-6">
                <p className="text-base font-semibold">Resumo do Pedido</p>
                <div className="mt-3 rounded-xl border border-border bg-background px-4 py-4 text-base">
                  <span className="block text-xs font-semibold tracking-widest text-muted-foreground">
                    HOSPITAL SELECIONADO
                  </span>
                  {outroHospital || hospital || "Não informado"}
                </div>
                <div className="mt-4 flex items-center justify-between text-base">
                  <span>
                    Atestado Médico - {dias} Dia{dias > 1 ? "s" : ""}
                    <span className="block text-sm text-muted-foreground">{problema}</span>
                  </span>
                  <span>R$ {base.toFixed(2).replace(".", ",")}</span>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-border pt-4 text-xl font-bold text-primary">
                  <span>Total:</span>
                  <span>R$ {total.toFixed(2).replace(".", ",")}</span>
                </div>
              </div>

              <div className="rounded-2xl bg-mint p-6 text-base text-mint-foreground">
                <p className="font-semibold">Emissão Local</p>
                <p className="mt-1 text-sm">
                  Seu atestado é emitido digitalmente em minutos por médicos parceiros com CRM
                  ativo, com validade em todo o Brasil.
                </p>
              </div>

              {!enviadoWpp && logado && pctCupomConta > 0 && (
                <div className="space-y-3 rounded-xl border border-primary/30 bg-primary/5 px-4 py-4">
                  <p className="text-sm font-semibold text-primary">
                    {pctCupomConta}% OFF na sua conta
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Desconto da conta — aplica sozinho no Pix. Total estimado: R${" "}
                    {(total * (1 - pctCupomConta / 100)).toFixed(2).replace(".", ",")}
                  </p>
                  {!mostrarCampoCupom ? (
                    <button
                      type="button"
                      onClick={() => setMostrarCampoCupom(true)}
                      className="w-full text-center text-sm font-semibold text-primary underline"
                    >
                      Adicionar outro código
                    </button>
                  ) : (
                    <label className="block text-sm">
                      <span className="font-semibold">Código do cupom</span>
                      <input
                        value={cupomCodigo}
                        onChange={(e) => setCupomCodigo(e.target.value.toUpperCase())}
                        placeholder="Ex.: NATAL20"
                        className="mt-2 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-base uppercase outline-none focus:border-primary"
                      />
                      {cupomMsg && <p className="mt-1.5 text-xs text-primary">{cupomMsg}</p>}
                    </label>
                  )}
                </div>
              )}
              {logado && !enviadoWpp && saldoConta >= minimoConta && saldoConta > 0 && (
                <label className="flex items-start gap-4 rounded-xl border border-primary bg-primary/10 px-4 py-4 text-base">
                  <input
                    type="checkbox"
                    checked={usarCredito}
                    onChange={(e) => setUsarCredito(e.target.checked)}
                    className="mt-1 size-5 accent-primary"
                  />
                  <span>
                    Usar meu saldo de indicações (R$ {saldoConta.toFixed(2).replace(".", ",")}) como
                    desconto neste pedido.
                  </span>
                </label>
              )}
              {descontoAplicado > 0 && (
                <p className="rounded-xl bg-primary/10 px-4 py-3 text-sm font-semibold text-primary">
                  Desconto de R$ {descontoAplicado.toFixed(2).replace(".", ",")} aplicado.
                </p>
              )}

              <div ref={pagamentoRef} className="scroll-mt-24">
                <p className="text-base font-semibold">Finalizar no WhatsApp</p>
                <div className="mt-3 rounded-xl border border-[#25D366]/40 bg-[#25D366]/10 px-4 py-4 text-sm text-[#075E54]">
                  A médica confere o pedido, envia o link do Pix e pede o comprovante. Com o PDF
                  anexado no sistema, o documento é validado.
                </div>
              </div>

              <label className="flex items-start gap-4 rounded-xl border border-border px-4 py-4 text-base">
                <input
                  type="checkbox"
                  checked={aceitaTermos}
                  onChange={(e) => setAceitaTermos(e.target.checked)}
                  className="mt-1 size-5 accent-primary"
                />
                <span>
                  Concordo com os{" "}
                  <Link to="/termos" className="text-primary underline">
                    Termos de Uso
                  </Link>{" "}
                  e Política de Privacidade
                </span>
              </label>

              {!enviadoWpp ? (
                <div className="space-y-3">
                  <p className="text-center text-sm text-muted-foreground">
                    Ao tocar no botão, salvamos sua ficha e abrimos o WhatsApp com nome, CPF e
                    dias — para você pedir só o Pix e enviar o comprovante.
                  </p>
                  <button
                    type="button"
                    disabled={!podeAvancar || enviando}
                    onClick={() => void finalizarNoWhatsapp()}
                    className="w-full rounded-full bg-[#25D366] px-6 py-5 text-lg font-semibold text-white transition-opacity disabled:opacity-50"
                  >
                    {enviando
                      ? "Registrando pedido…"
                      : `Finalizar no WhatsApp · R$ ${total.toFixed(2).replace(".", ",")}`}
                  </button>
                </div>
              ) : (
                <div className="space-y-4 rounded-2xl border-2 border-[#25D366]/50 bg-[#25D366]/10 p-5 text-center">
                  <p className="text-base font-bold text-[#075E54]">Pedido enviado no WhatsApp</p>
                  <p className="text-sm text-muted-foreground">
                    A médica vai localizar pelo seu nome e CPF, mandar o Pix e pedir o comprovante
                    para validar o atestado
                    {codigo ? (
                      <>
                        {" "}
                        (<strong className="text-foreground">{codigo}</strong>
                      </>
                    ) : null}
                    .
                  </p>
                  <button
                    type="button"
                    onClick={() => abrirWhatsappPedido(codigo || "SEM-CODIGO", "finalizar")}
                    className="w-full rounded-full bg-[#25D366] px-6 py-4 text-base font-semibold text-white"
                  >
                    Abrir WhatsApp de novo
                  </button>
                  {logado ? (
                    <Link
                      to="/minha-conta"
                      search={{ aba: "historico" }}
                      className="block w-full rounded-full border border-border bg-background px-6 py-3 text-sm font-semibold"
                    >
                      Ver histórico na conta
                    </Link>
                  ) : (
                    <Link
                      to="/auth"
                      search={{ voltar: "/minha-conta?aba=historico" }}
                      className="block w-full rounded-full border border-border bg-background px-6 py-3 text-sm font-semibold"
                    >
                      Criar senha e acompanhar o pedido
                    </Link>
                  )}
                </div>
              )}

              {erroEnvio && <p className="text-center text-sm text-destructive">{erroEnvio}</p>}

              {codigo && (
                <p className="rounded-xl bg-primary/10 px-4 py-4 text-center text-sm text-primary">
                  Pedido registrado com o código <strong>{codigo}</strong>. Guarde este código: a
                  verificação ficará disponível em /validar/{codigo} assim que o atestado for
                  liberado.
                </p>
              )}


            </div>
          )}


          {step < 5 && (
            <div className="mt-10 flex items-center justify-between border-t border-border pt-6">
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                disabled={step === 0}
                className="inline-flex items-center gap-2 text-base text-muted-foreground disabled:opacity-40"
              >
                <ArrowLeft className="size-5" /> Etapa Anterior
              </button>
              <button
                type="button"
                disabled={!podeAvancar || enviando}
                onClick={() => {
                  if (step === 4) void irParaResumo();
                  else setStep((s) => Math.min(5, s + 1));
                }}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-8 py-4 text-base font-semibold text-primary-foreground transition-opacity disabled:opacity-50"
              >
                {step === 4 && enviando ? "Salvando ficha…" : "Próxima Etapa"}{" "}
                <ArrowRight className="size-5" />
              </button>
            </div>
          )}

          {step < 5 && erroEnvio && (
            <p className="mt-3 text-center text-sm text-destructive">{erroEnvio}</p>
          )}

          {step === 5 && (
            <button
              type="button"
              onClick={() => setStep(4)}
              className="mt-6 inline-flex items-center gap-2 text-base text-muted-foreground"
            >
              <ArrowLeft className="size-5" /> Etapa Anterior
            </button>
          )}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-6 text-xs sm:text-sm font-semibold tracking-widest text-muted-foreground">
          <span className="flex items-center gap-2">
            <Lock className="size-4" /> DADOS CRIPTOGRAFADOS
          </span>
          <span className="flex items-center gap-2">
            <Check className="size-4" /> VALIDADE EM TODO BRASIL
          </span>
          <span className="flex items-center gap-2">
            <Clock className="size-4" /> EMISSÃO EM MINUTOS
          </span>
        </div>
      </div>
    </div>
  );
}

function Bloco({
  titulo,
  sub,
  children,
}: {
  titulo: string;
  sub: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <h2 className="text-center text-3xl font-bold tracking-tight sm:text-4xl">{titulo}</h2>
      <p className="mt-2 text-center text-base text-muted-foreground">{sub}</p>
      <div className="mt-8">{children}</div>
    </div>
  );
}




function Campo({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  inputMode,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  inputMode?: "text" | "numeric" | "tel" | "email";
}) {
  return (
    <label className="block text-base font-medium">
      {label}
      <input
        type={type}
        inputMode={inputMode}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="mt-3 w-full rounded-xl border border-border bg-background px-4 py-4 text-base font-normal outline-none focus:border-primary"
      />
    </label>
  );
}

