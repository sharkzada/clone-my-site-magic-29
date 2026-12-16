import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, MapPin, Plus, RefreshCw, Search, Send, Trash2, Upload, Wand2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PreviaAtestado } from "@/components/atestado/PreviaAtestado";
import { CampoCid } from "@/components/CampoCid";
import { formatarCpf, formatarTelefone } from "@/lib/formato";
import { HOSPITAIS, logoHospital } from "@/lib/hospitais";
import {
  MODELO_PADRAO,
  matrizDoHospital,
  normalizarModelo,
  documentoSemCid,
  temCorpoMatrizEspecifico,
  textoCorpoPorTitulo,
  textoLocalPorTitulo,
  type ModeloAtestado,
} from "@/lib/modelos";
import { buscarPacientes, enviarPersonalizado, type PacienteEncontrado } from "@/lib/personalizado.functions";
import { diaBrasilIso, paraInputDataHoraBrasil } from "@/lib/data-brasil";
import { CampoMedicoPorUf } from "@/components/CampoMedicoPorUf";
import { CampoUf, CampoCidade } from "@/components/CampoBusca";
import { buscarCep, formatarCep } from "@/lib/viacep";
import { MEDICO_PADRAO } from "@/lib/encaminhamento-tipos";
import {
  ASSINATURA_FISICA_URL,
  logoMatrizFisica,
  rotuloMatrizFisica,
  type TipoAssinatura,
} from "@/lib/assinatura-fisica";
import { CarimboAssinaturaFisica } from "@/components/atestado/CarimboAssinaturaFisica";
import { AbasCorReceita } from "@/components/admin/AbasCorReceita";
import { COR_BRANCA, ehReceitaMedica } from "@/lib/cor-receita";

/** Sempre calendário/horário de Brasília — não o fuso da máquina. */
const hoje = () => diaBrasilIso(new Date());
const agora = () => paraInputDataHoraBrasil(new Date().toISOString());

const TITULOS_PRONTOS = [
  "ATESTADO MÉDICO",
  "ATESTADO ESCOLAR",
  "ATESTADO DE APTIDÃO FÍSICA",
  "DECLARAÇÃO DE COMPARECIMENTO",
  "DECLARAÇÃO DE ACOMPANHAMENTO",
  "DECLARAÇÃO MÉDICA",
  "ATESTADO DE PISCINA",
  "ATESTADO DE ACOMPANHAMENTO",
  "RECEITA MÉDICA",
  "PEDIDO DE EXAME",
  "LAUDO MÉDICO",
  "RELATÓRIO MÉDICO",
] as const;

/** Título amigável quando a matriz do banco só tem o nome curto (ex.: "piscina"). */
function tituloDaMatriz(b: ModeloAtestado): string {
  const nome = (b.nome || "").trim();
  const titulo = (b.titulo || "").trim();
  if (/piscina|sauna/i.test(nome) && !/piscina|sauna/i.test(titulo)) {
    return "ATESTADO DE PISCINA";
  }
  if (/acompanh/i.test(nome) && !/acompanh/i.test(titulo)) {
    return "DECLARAÇÃO DE ACOMPANHAMENTO";
  }
  if (/declara/i.test(nome) && /m[ée]dica/i.test(nome) && !(/declara/i.test(titulo) && /m[ée]dica/i.test(titulo))) {
    return "DECLARAÇÃO MÉDICA";
  }
  return titulo || "ATESTADO MÉDICO";
}

const input = "mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm";

function montarTitulo(principal: string, adicionais: string[]) {
  const partes = [principal.trim(), ...adicionais.map((a) => a.trim()).filter(Boolean)].filter(Boolean);
  return partes.join(" + ") || "ATESTADO MÉDICO";
}

/** Marca d'água da prévia acompanha o título (não fica preso em “ATESTADO”). */
function marcaDaTitulo(titulo: string) {
  const principal = (titulo.split(" + ")[0] ?? titulo).trim() || "ATESTADO MÉDICO";
  const curto =
    /declaração/i.test(principal)
      ? "DECLARAÇÃO"
      : /piscina|sauna/i.test(principal)
        ? "PISCINA"
        : /receita/i.test(principal)
          ? "RECEITA"
          : /exame/i.test(principal)
            ? "EXAME"
            : /laudo/i.test(principal)
              ? "LAUDO"
              : /relatório/i.test(principal)
                ? "RELATÓRIO"
                : /aptid[aã]o|aptidao|escolar|acompanhamento/i.test(principal)
                  ? "ATESTADO"
                  : /atestado/i.test(principal)
                    ? "ATESTADO"
                    : principal;
  const artigo = /declaração|receita/i.test(curto) ? "DA SUA" : "DO SEU";
  return `PRÉVIA ${artigo} ${curto}`.toUpperCase();
}

export function AtestadoPersonalizadoPainel({
  tituloInicial,
}: {
  /** Quando vem de “Novo pedido de exame” etc., já abre com esse tipo. */
  tituloInicial?: string | null;
} = {}) {
  const [bases, setBases] = useState<ModeloAtestado[]>([]);
  const [baseId, setBaseId] = useState("");
  const [modelo, setModelo] = useState<ModeloAtestado>(MODELO_PADRAO);
  const [termo, setTermo] = useState("");
  const [buscando, setBuscando] = useState(false);
  const [resultados, setResultados] = useState<PacienteEncontrado[]>([]);
  const [cliente, setCliente] = useState<PacienteEncontrado | null>(null);
  const [p, setP] = useState({
    nome: "",
    cpf: "",
    /** Paciente que foi acompanhado (só em declaração de acompanhamento). */
    acompanhadoNome: "",
    acompanhadoCpf: "",
    nascimento: "",
    telefone: "",
    cep: "",
    cidade: "",
    estado: "SP",
    dias: 1,
    inicio: hoje(),
    cid: "",
    emitidoEm: agora(),
    /** Endereço do hospital/consultório no documento (opcional). */
    enderecoHospital: "",
  });
  const [valor, setValor] = useState("");
  const [pago, setPago] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [msg, setMsg] = useState("");
  const [buscandoCep, setBuscandoCep] = useState(false);
  const [cepMsg, setCepMsg] = useState("");
  const [tipoAssinatura, setTipoAssinatura] = useState<TipoAssinatura>("digital");
  const [corPapel, setCorPapel] = useState(COR_BRANCA);
  const digitalAntesFisica = useRef<{
    assinatura_url: string;
    mostrar_assinatura: boolean;
  } | null>(null);
  const [codigoCriado, setCodigoCriado] = useState("");
  const [tituloPrincipal, setTituloPrincipal] = useState<string>(
    tituloInicial?.trim() || "ATESTADO MÉDICO",
  );
  const ehAcompanhamento = /acompanh/i.test(modelo.titulo || tituloPrincipal);
  const semCid = documentoSemCid(modelo.titulo || tituloPrincipal);
  const ehReceita = ehReceitaMedica(modelo.titulo) || ehReceitaMedica(tituloPrincipal);
  const [adicionais, setAdicionais] = useState<string[]>([]);
  const [novoAdicional, setNovoAdicional] = useState("");
  const inputLogo = useRef<HTMLInputElement>(null);
  const buscaTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function aplicarTitulo(principal: string, extras: string[]) {
    const titulo = montarTitulo(principal, extras);
    setTituloPrincipal(principal);
    setAdicionais(extras);
    setModelo((x) => {
      const atual = (x.texto_corpo || "").trim();
      const templateAnterior = textoCorpoPorTitulo(tituloPrincipal).trim();
      const aindaEraTemplate =
        !atual || atual === templateAnterior || atual === textoCorpoPorTitulo(x.titulo || "").trim();
      const corpo = aindaEraTemplate ? textoCorpoPorTitulo(principal) : x.texto_corpo;
      return {
        ...x,
        titulo,
        marca_texto: marcaDaTitulo(titulo),
        // Só troca o corpo se ainda era o texto padrão — anotações digitadas permanecem.
        texto_corpo: corpo,
        // Cidade/data no rodapé (acompanhamento: Cidade/UF).
        texto_local: textoLocalPorTitulo(titulo),
      };
    });
  }

  useEffect(() => {
    void (async () => {
      const { data } = await supabase
        .from("modelos_atestado")
        .select("*")
        .eq("visivel", true)
        .order("ordem", { ascending: true });
      // Digital padrão = Verônica; seleção por UF só entra na assinatura física.
      const medicoDigital = {
        medico_nome: MEDICO_PADRAO.medico_nome,
        medico_crm: MEDICO_PADRAO.medico_crm,
        medico_uf: MEDICO_PADRAO.medico_uf,
      };
      const doBanco = (data ?? [])
        .map((m) => normalizarModelo(m as unknown as Partial<ModeloAtestado>))
        .filter((m) => !m.nome.startsWith("Personalizado ·"));
      const matrizes = HOSPITAIS.map((h) => matrizDoHospital(h.nome)).filter(Boolean) as ModeloAtestado[];
      const lista = [...matrizes, ...doBanco].map((m) => ({ ...m, ...medicoDigital }));
      setBases(lista);
      if (lista[0]) {
        setBaseId(lista[0].id);
        const titIni = tituloInicial?.trim();
        const titulo = titIni || lista[0].titulo?.trim() || "ATESTADO MÉDICO";
        setModelo({
          ...lista[0],
          titulo,
          marca_texto: marcaDaTitulo(titulo),
          texto_corpo: titIni ? textoCorpoPorTitulo(titIni) : lista[0].texto_corpo,
          ...medicoDigital,
        });
        setTituloPrincipal(titulo);
        setAdicionais([]);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const t = tituloInicial?.trim();
    if (!t) return;
    aplicarTitulo(t, []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tituloInicial]);

  function escolherBase(id: string) {
    setBaseId(id);
    const b = bases.find((x) => x.id === id);
    if (b) {
      const titulo = tituloDaMatriz(b);
      const chaveCorpo = `${b.nome} ${titulo}`;
      const usaMatriz = temCorpoMatrizEspecifico(chaveCorpo);
      const corpo = usaMatriz ? textoCorpoPorTitulo(chaveCorpo) : b.texto_corpo;
      const montado: ModeloAtestado = {
        ...b,
        titulo,
        marca_texto: marcaDaTitulo(titulo),
        texto_corpo: corpo,
        // Sempre no rodapé (flex); acompanhamento usa Cidade/UF.
        texto_local: textoLocalPorTitulo(titulo),
      };
      // Assinatura física: troca a matriz inteira (logo do hospital Celso + médico).
      // Digital: sempre Verônica (sem seleção por UF).
      const comMedico =
        tipoAssinatura === "digital"
          ? {
              ...montado,
              medico_nome: MEDICO_PADRAO.medico_nome,
              medico_crm: MEDICO_PADRAO.medico_crm,
              medico_uf: MEDICO_PADRAO.medico_uf,
            }
          : montado;
      setModelo(tipoAssinatura === "fisica" ? aplicarMatrizFisicaNoModelo(comMedico) : comMedico);
      setTituloPrincipal(titulo);
      setAdicionais([]);
      setNovoAdicional("");
    }
  }

  function m<K extends keyof ModeloAtestado>(k: K, v: ModeloAtestado[K]) {
    if (k === "hospital_nome") {
      const nome = String(v ?? "").trim();
      const logoRede = logoHospital(nome);
      // Nome personalizado (ex. Hospital Regional…): limpa logo antiga (São Camilo etc.).
      setModelo((x) => ({
        ...x,
        hospital_nome: nome,
        logo_url: logoRede || "",
      }));
      return;
    }
    setModelo((x) => ({ ...x, [k]: v }));
  }

  function aplicarMatrizFisicaNoModelo(base: ModeloAtestado): ModeloAtestado {
    const hospital = base.hospital_nome || base.nome;
    const logo = logoMatrizFisica(hospital) || logoMatrizFisica(base.nome) || base.logo_url;
    const rotulo = rotuloMatrizFisica(hospital) || rotuloMatrizFisica(base.nome) || base.hospital_nome;
    // Mantém o médico já escolhido; só troca layout + marca de carimbo físico.
    return {
      ...base,
      hospital_nome: rotulo || base.hospital_nome,
      logo_url: logo || base.logo_url,
      assinatura_url: ASSINATURA_FISICA_URL,
      mostrar_assinatura: true,
      mostrar_qr: false,
    };
  }

  function escolherTipoAssinatura(tipo: TipoAssinatura) {
    if (tipo === tipoAssinatura) return;
    if (tipo === "fisica") {
      digitalAntesFisica.current = {
        assinatura_url: modelo.assinatura_url,
        mostrar_assinatura: modelo.mostrar_assinatura,
      };
      setModelo((x) => aplicarMatrizFisicaNoModelo(x));
    } else {
      const prev = digitalAntesFisica.current;
      const base = bases.find((b) => b.id === baseId);
      setModelo((x) => ({
        ...x,
        // Digital: volta Verônica e restaura assinatura / logo da base.
        assinatura_url: prev?.assinatura_url ?? "",
        mostrar_assinatura: prev?.mostrar_assinatura ?? true,
        logo_url: base?.logo_url ?? x.logo_url,
        hospital_nome: base?.hospital_nome ?? x.hospital_nome,
        medico_nome: MEDICO_PADRAO.medico_nome,
        medico_crm: MEDICO_PADRAO.medico_crm,
        medico_uf: MEDICO_PADRAO.medico_uf,
      }));
    }
    setTipoAssinatura(tipo);
  }

  async function aoDigitarCep(valor: string) {
    const formatado = formatarCep(valor);
    setP((prev) => ({ ...prev, cep: formatado }));
    const digitos = formatado.replace(/\D/g, "");
    if (digitos.length !== 8) {
      setCepMsg("");
      return;
    }
    setBuscandoCep(true);
    const dados = await buscarCep(digitos);
    setBuscandoCep(false);
    if (!dados) {
      setCepMsg("CEP não encontrado — preencha UF e cidade manualmente.");
      return;
    }
    setCepMsg(`${dados.cidade} - ${dados.uf}`);
    setP((prev) => ({
      ...prev,
      cidade: dados.cidade || prev.cidade,
      estado: dados.uf || prev.estado,
    }));
  }

  function adicionarExtra() {
    const t = novoAdicional.trim().toUpperCase();
    if (!t) return;
    if (t === tituloPrincipal.trim().toUpperCase() || adicionais.some((a) => a.toUpperCase() === t)) {
      setNovoAdicional("");
      return;
    }
    const extras = [...adicionais, t];
    setNovoAdicional("");
    aplicarTitulo(tituloPrincipal, extras);
  }

  async function buscar(texto = termo) {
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

  function onTermoChange(v: string) {
    const digitos = v.replace(/\D/g, "");
    // Digitando CPF: formata e busca sozinho com 11 dígitos.
    const pareceCpf = digitos.length >= 3 && digitos.length <= 11 && !/[a-zA-Z@]/.test(v);
    const exibir = pareceCpf ? formatarCpf(digitos) : v;
    setTermo(exibir);
    if (buscaTimer.current) clearTimeout(buscaTimer.current);
    buscaTimer.current = setTimeout(() => {
      if (pareceCpf && digitos.length >= 6) void buscar(digitos);
      else if (!pareceCpf && exibir.trim().length >= 3) void buscar(exibir);
    }, 350);
  }

  function selecionar(c: PacienteEncontrado) {
    // Só vincula conta do site se existir user_id; dados do doc sempre pré-preenchem.
    setCliente(c.user_id ? c : null);
    setResultados([]);
    setTermo(c.cpf ? formatarCpf(c.cpf) : c.nome || c.email);
    setP((x) => ({
      ...x,
      nome: c.nome || x.nome,
      cpf: c.cpf ? formatarCpf(c.cpf) : x.cpf,
      telefone: c.telefone ? formatarTelefone(c.telefone) : x.telefone,
      nascimento: c.nascimento?.slice(0, 10) || x.nascimento,
      cidade: c.cidade || x.cidade,
      estado: (c.estado || x.estado || "SP").slice(0, 2).toUpperCase(),
      enderecoHospital: c.endereco || x.enderecoHospital,
      cep: c.cep ? c.cep : x.cep,
    }));
    if (c.cep && c.cep.replace(/\D/g, "").length === 8) {
      void aoDigitarCep(c.cep);
    }
  }

  /** Limpa paciente/conta pra trocar de cliente sem misturar dados. */
  function limparCliente() {
    setCliente(null);
    setTermo("");
    setResultados([]);
    setCodigoCriado("");
    setValor("");
    setPago(false);
    setMsg("");
    setCepMsg("");
    setP({
      nome: "",
      cpf: "",
      acompanhadoNome: "",
      acompanhadoCpf: "",
      nascimento: "",
      telefone: "",
      cep: "",
      cidade: "",
      estado: "SP",
      dias: 1,
      inicio: hoje(),
      cid: "",
      emitidoEm: agora(),
      enderecoHospital: "",
    });
  }

  function carregarLogo(file: File | undefined) {
    if (!file) return;
    if (file.size > 500_000) return setMsg("Logo muito grande (máx. 500 KB).");
    const r = new FileReader();
    r.onload = () => m("logo_url", String(r.result));
    r.readAsDataURL(file);
  }

  const valorNum = Number(String(valor).replace(/\./g, "").replace(",", ".")) || 0;
  const semConta = !cliente;
  const previaPronta = Boolean(
    p.nome.trim() && (semConta || pago || valorNum >= 1),
  );

  async function enviar() {
    setMsg("");
    if (!p.nome.trim()) {
      return setMsg(ehAcompanhamento ? "Informe o nome do acompanhante." : "Informe o nome do paciente.");
    }
    if (ehAcompanhamento && !p.acompanhadoNome.trim()) {
      return setMsg("Informe o nome do paciente que foi acompanhado.");
    }
    if (cliente && !pago && valorNum < 1) {
      return setMsg("Informe o valor a cobrar antes de enviar a prévia.");
    }
    setEnviando(true);
    try {
      const { id: _id, nome: _n, padrao: _p, ordem: _o, visivel: _v, ...campos } = modelo;
      const r = await enviarPersonalizado({
        data: {
          clienteId: cliente?.user_id ?? null,
          paciente: semCid ? { ...p, cid: "" } : p,
          modelo: campos as unknown as Record<string, string | boolean | string[] | number | null>,
          valor: valorNum,
          pago,
          tipoAssinatura,
          corPapel: ehReceita ? corPapel : null,
        },
      });
      setCodigoCriado(r.codigo);
      const tipo = r.titulo || modelo.titulo || "documento";
      if (r.semConta) {
        setMsg(
          pago || r.status === "validado"
            ? `${tipo} ${r.codigo} liberado. Está no Histórico (filtro «${tipo.split(" + ")[0]}») — QR já valida.`
            : `${tipo} ${r.codigo} criado sem conta. Abra Histórico → filtro do tipo e use Validar / Prévia / Imprimir.`,
        );
      } else {
        setMsg(
          pago || r.status === "validado"
            ? `Documento ${r.codigo} liberado na conta de ${cliente?.nome || cliente?.email}. Histórico + QR já validam.`
            : `Pedido ${r.codigo} (${tipo}) em Pendentes (R$ ${r.valor.toFixed(2).replace(".", ",")}). Valide no Histórico para o QR funcionar, ou o paciente paga no chat.`,
        );
      }
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  const dados = useMemo(
    () => ({
      codigo: codigoCriado || "CFMP-AT-PREVIA00",
      pacienteNome: p.nome || (ehAcompanhamento ? "Nome do acompanhante" : "Nome do paciente"),
      cpf: p.cpf || undefined,
      acompanhadoNome: ehAcompanhamento ? p.acompanhadoNome || "Nome do paciente acompanhado" : null,
      acompanhadoCpf: ehAcompanhamento ? p.acompanhadoCpf || null : null,
      nascimento: p.nascimento || null,
      endereco: p.enderecoHospital.trim() || null,
      cidade: p.cidade || undefined,
      estado: p.estado || undefined,
      hospital: modelo.hospital_nome,
      dias: p.dias,
      inicio: p.inicio,
      cid: semCid ? null : p.cid || null,
      medicoNome: modelo.medico_nome || null,
      medicoCrm: modelo.medico_crm || null,
      medicoUf: modelo.medico_uf || null,
      // Mantém o dia digitado (ex.: 20), sem cair no "hoje" da prévia.
      emitidoEm: p.emitidoEm || null,
      dataEmissao: (String(p.emitidoEm || "").match(/^(\d{4}-\d{2}-\d{2})/) ?? [])[1] ?? null,
      tituloDocumento: modelo.titulo || "ATESTADO MÉDICO",
      // Texto / anotações digitadas no formulário → prévia ao vivo.
      textoCorpo: modelo.texto_corpo || null,
      tipoAssinatura,
      corPapel: ehReceita ? corPapel : null,
    }),
    [p, modelo, codigoCriado, ehAcompanhamento, semCid, tipoAssinatura, ehReceita, corPapel],
  );

  const texto = (k: keyof ModeloAtestado, rotulo: string, area = false) => (
    <label className="block">
      <span className="text-sm font-semibold">{rotulo}</span>
      {area ? (
        <textarea rows={4} value={String(modelo[k] ?? "")} onChange={(e) => m(k, e.target.value as never)} className={input} />
      ) : (
        <input value={String(modelo[k] ?? "")} onChange={(e) => m(k, e.target.value as never)} className={input} />
      )}
    </label>
  );

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1fr]">
      <div className="space-y-5">
        <section className="rounded-2xl bg-background p-5 shadow-sm">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Wand2 className="size-5 text-primary" /> Documento personalizado
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Escolha o tipo (atestado, pedido de exame, receita…) e envie. O documento aparece no
            Histórico filtrado pelo tipo — com Validar, Prévia, Imprimir etc.{" "}
            <b>Não baixe o PDF antes de enviar</b> — a prévia usa código PREVIA00 e o QR não
            valida.
          </p>

          <p className="mt-4 text-sm font-semibold">
            1. {ehAcompanhamento ? "Acompanhante e paciente" : "Paciente"}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {ehAcompanhamento
              ? "Busque o acompanhante por nome ou CPF (docs já validados). Se não existir, preencha do zero."
              : "Busque por nome ou CPF — se a pessoa já tiver documento no sistema, os dados vêm preenchidos. Se não achar, preencha do zero."}
          </p>
          <div className="mt-2 flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={termo}
                onChange={(e) => onTermoChange(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void buscar()}
                placeholder="Buscar por nome ou CPF…"
                className="w-full rounded-xl border border-border bg-background py-2.5 pl-10 pr-3 text-sm outline-none focus:border-primary"
              />
            </div>
            <button
              type="button"
              onClick={() => void buscar()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground"
            >
              {buscando ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
              Buscar
            </button>
            <button
              type="button"
              onClick={limparCliente}
              title="Limpar paciente e começar outro"
              className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 text-sm font-semibold hover:bg-surface"
            >
              <RefreshCw className="size-4" />
              Limpar
            </button>
          </div>
          {resultados.length > 0 && (
            <ul className="mt-2 max-h-48 divide-y divide-border overflow-y-auto rounded-xl border border-border">
              {resultados.map((r) => (
                <li key={r.key}>
                  <button type="button" onClick={() => selecionar(r)} className="w-full px-3 py-2.5 text-left text-sm hover:bg-surface">
                    <span className="font-semibold">{r.nome || "(sem nome)"}</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {r.cpf ? `CPF ${formatarCpf(r.cpf)}` : "Sem CPF"}
                      {r.telefone ? ` · ${formatarTelefone(r.telefone)}` : ""}
                      {r.cidade ? ` · ${r.cidade}${r.estado ? `/${r.estado}` : ""}` : ""}
                      {r.docs > 0 ? ` · ${r.docs} doc(s)` : ""}
                      {r.email ? ` · ${r.email}` : ""}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {cliente ? (
            <p className="mt-2 rounded-xl bg-primary/10 px-3 py-2 text-sm">
              Conta: <b>{cliente.nome || cliente.email}</b> ({cliente.email})
              <button type="button" onClick={() => setCliente(null)} className="ml-2 text-xs underline">
                remover conta (só dados do doc)
              </button>
            </p>
          ) : (
            <p className="mt-2 rounded-xl border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
              Sem conta vinculada — o documento só fica no Histórico. Se a busca não achar ninguém,
              preencha os campos abaixo do zero.
            </p>
          )}

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className="text-sm font-semibold">
                {ehAcompanhamento ? "Nome do acompanhante" : "Nome no documento"}
              </span>
              <input value={p.nome} onChange={(e) => setP({ ...p, nome: e.target.value })} className={input} />
            </label>
            <label className="block">
              <span className="text-sm font-semibold">
                {ehAcompanhamento ? "CPF do acompanhante" : "CPF"}
              </span>
              <input value={p.cpf} onChange={(e) => setP({ ...p, cpf: formatarCpf(e.target.value) })} className={input} />
            </label>
            {ehAcompanhamento ? (
              <>
                <label className="block sm:col-span-2">
                  <span className="text-sm font-semibold">Nome do paciente acompanhado</span>
                  <input
                    value={p.acompanhadoNome}
                    onChange={(e) => setP({ ...p, acompanhadoNome: e.target.value })}
                    placeholder="Quem recebeu o atendimento"
                    className={input}
                  />
                </label>
                <label className="block sm:col-span-2">
                  <span className="text-sm font-semibold">CPF do paciente acompanhado</span>
                  <input
                    value={p.acompanhadoCpf}
                    onChange={(e) => setP({ ...p, acompanhadoCpf: formatarCpf(e.target.value) })}
                    className={input}
                  />
                </label>
              </>
            ) : null}
            <label className="block">
              <span className="text-sm font-semibold">Telefone</span>
              <input
                value={p.telefone}
                onChange={(e) => setP({ ...p, telefone: formatarTelefone(e.target.value) })}
                className={input}
              />
            </label>
            <label className="block">
              <span className="text-sm font-semibold">Nascimento</span>
              <input type="date" value={p.nascimento} onChange={(e) => setP({ ...p, nascimento: e.target.value })} className={input} />
            </label>
            <label className="block">
              <span className="text-sm font-semibold">Emissão</span>
              <input type="datetime-local" value={p.emitidoEm} onChange={(e) => setP({ ...p, emitidoEm: e.target.value })} className={input} />
            </label>
            <label className="block">
              <span className="text-sm font-semibold">
                CEP {buscandoCep ? <span className="text-xs font-normal text-muted-foreground">buscando…</span> : null}
              </span>
              <input
                value={p.cep}
                onChange={(e) => void aoDigitarCep(e.target.value)}
                placeholder="00000-000"
                inputMode="numeric"
                className={input}
              />
              {cepMsg ? <span className="mt-1 block text-xs text-muted-foreground">{cepMsg}</span> : null}
            </label>
            <label className="block">
              <span className="text-sm font-semibold">UF</span>
              <CampoUf
                value={p.estado}
                onChange={(uf) => setP((prev) => ({ ...prev, estado: uf, cidade: "" }))}
              />
            </label>
            <label className="block">
              <span className="text-sm font-semibold">Cidade</span>
              <CampoCidade
                uf={p.estado}
                value={p.cidade}
                onChange={(cidade) => setP((prev) => ({ ...prev, cidade }))}
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="flex items-center gap-1.5 text-sm font-semibold">
                <MapPin className="size-3.5 text-muted-foreground" />
                Endereço do hospital
                <span className="font-normal text-muted-foreground">(opcional — aparece no documento)</span>
              </span>
              <input
                value={p.enderecoHospital}
                onChange={(e) => setP({ ...p, enderecoHospital: e.target.value })}
                placeholder="Ex.: Rua Maestro Cardim, 407 – Bela Vista, São Paulo – SP"
                className={input}
              />
            </label>
            <label className="block">
              <span className="text-sm font-semibold">Dias</span>
              <input
                type="number"
                min={1}
                max={30}
                value={p.dias}
                onChange={(e) => setP({ ...p, dias: Number(e.target.value) || 1 })}
                className={input}
              />
            </label>
            <label className="block">
              <span className="text-sm font-semibold">Início</span>
              <input type="date" value={p.inicio} onChange={(e) => setP({ ...p, inicio: e.target.value })} className={input} />
            </label>
            {!semCid ? (
              <label className="block sm:col-span-2">
                <span className="text-sm font-semibold">CID</span>
                <CampoCid value={p.cid} onChange={(cid) => setP({ ...p, cid })} />
              </label>
            ) : (
              <p className="sm:col-span-2 rounded-xl border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
                Aptidão física / piscina: sem CID no documento (atesta saúde, não doença).
              </p>
            )}
          </div>
        </section>

        <section className="rounded-2xl bg-background p-5 shadow-sm">
          <p className="text-sm font-semibold">2. Modelo e textos (prévia ao lado)</p>
          {ehReceita ? (
            <div className="mt-3">
              <AbasCorReceita valor={corPapel} onChange={setCorPapel} />
            </div>
          ) : null}
          <label className="mt-2 block">
            <span className="text-sm">Começar a partir de</span>
            <select value={baseId} onChange={(e) => escolherBase(e.target.value)} className={input}>
              {bases.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.nome}
                </option>
              ))}
            </select>
          </label>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            {modelo.logo_url ? (
              <img src={modelo.logo_url} alt="Logo" className="h-14 max-w-[160px] rounded border border-border object-contain p-1" />
            ) : (
              <span className="rounded border border-dashed border-border px-3 py-4 text-xs text-muted-foreground">Sem logo</span>
            )}
            <input ref={inputLogo} type="file" accept="image/*" hidden onChange={(e) => carregarLogo(e.target.files?.[0])} />
            <button
              type="button"
              onClick={() => inputLogo.current?.click()}
              className="flex items-center gap-1 rounded-full border border-border px-3 py-1.5 text-xs font-semibold"
            >
              <Upload className="size-3.5" /> Trocar logo
            </button>
            {modelo.logo_url && (
              <button
                type="button"
                onClick={() => m("logo_url", "")}
                className="flex items-center gap-1 rounded-full border border-destructive/40 px-3 py-1.5 text-xs font-semibold text-destructive"
              >
                <Trash2 className="size-3.5" /> Remover logo
              </button>
            )}
          </div>

          <div className="mt-4 grid gap-3">
            {texto("hospital_nome", "Instituição")}

            <div>
              <span className="text-sm font-semibold">Título do documento</span>
              <select
                value={
                  TITULOS_PRONTOS.includes(tituloPrincipal as (typeof TITULOS_PRONTOS)[number])
                    ? tituloPrincipal
                    : "__outro__"
                }
                onChange={(e) => {
                  if (e.target.value === "__outro__") return;
                  const v = e.target.value;
                  aplicarTitulo(
                    v,
                    adicionais.filter((a) => a.toUpperCase() !== v.toUpperCase()),
                  );
                }}
                className={input}
              >
                {TITULOS_PRONTOS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
                {!TITULOS_PRONTOS.includes(tituloPrincipal as (typeof TITULOS_PRONTOS)[number]) && (
                  <option value="__outro__">{tituloPrincipal}</option>
                )}
              </select>

              {adicionais.length > 0 && (
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {adicionais.map((a, i) => (
                    <li
                      key={`${a}-${i}`}
                      className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary"
                    >
                      + {a}
                      <button
                        type="button"
                        aria-label={`Remover ${a}`}
                        onClick={() => aplicarTitulo(tituloPrincipal, adicionais.filter((_, j) => j !== i))}
                        className="rounded-full p-0.5 hover:bg-primary/20"
                      >
                        <X className="size-3" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-2 flex gap-2">
                <select
                  value={novoAdicional}
                  onChange={(e) => setNovoAdicional(e.target.value)}
                  className="min-w-0 flex-1 rounded-xl border border-border bg-background px-3 py-2 text-sm"
                >
                  <option value="">Adicional (exame, receita…)</option>
                  {TITULOS_PRONTOS.filter((t) => t !== tituloPrincipal && !adicionais.includes(t)).map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => adicionarExtra()}
                  disabled={!novoAdicional.trim()}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-40"
                  title="Adicionar ao título"
                >
                  <Plus className="size-4" />
                </button>
              </div>
              <p className="mt-1.5 text-[11px] text-muted-foreground">
                No documento: <b>{modelo.titulo || "ATESTADO MÉDICO"}</b>
              </p>
            </div>

            {texto(
              "texto_corpo",
              ehAcompanhamento
                ? "Texto do documento ({paciente}/{cpf} = acompanhante · {acompanhado}/{acompanhado_cpf} = paciente)"
                : "Texto / anotações do documento (use {paciente}, {dias}, {inicio}, {cid}…)",
              true,
            )}
            {texto("rotulo_cid", "Rótulo do CID")}
            {texto("texto_local", "Texto de local/data")}
            {texto("nota_rodape", "Nota / anotações extras (aparecem abaixo do texto)", true)}

            <div className="rounded-xl border border-border bg-surface/40 p-3">
              <p className="text-sm font-semibold">Tipo de assinatura / matriz</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Digital: sempre Verônica com selo ICP + QR. Física: mesma matriz, sem QR, com
                carimbo do médico (por UF) no canto inferior direito — some na prévia e aparece só
                no validado.
              </p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => escolherTipoAssinatura("digital")}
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
                  onClick={() => escolherTipoAssinatura("fisica")}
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
                      nome={modelo.medico_nome}
                      crm={modelo.medico_crm}
                      uf={modelo.medico_uf}
                    />
                  </div>
                  <div className="mt-3">
                    <CampoMedicoPorUf
                      medicoNome={modelo.medico_nome}
                      medicoCrm={modelo.medico_crm}
                      medicoUf={modelo.medico_uf}
                      onChange={(v) =>
                        setModelo((x) => ({
                          ...x,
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
                  Médica:{" "}
                  <span className="font-semibold text-foreground">{MEDICO_PADRAO.medico_nome}</span>
                  {" · "}CRM {MEDICO_PADRAO.medico_crm}/{MEDICO_PADRAO.medico_uf}
                </p>
              )}
            </div>
          </div>
        </section>

        <section className="rounded-2xl border-2 border-primary/30 bg-background p-5 shadow-sm">
          <p className="text-sm font-semibold">3. Valor e envio</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {semConta
              ? "Sem conta: o documento vai para o Histórico. Use Validar / Prévia / Imprimir lá (ou marque «já pago» para liberar o QR na hora)."
              : "Com conta: o paciente recebe a prévia no chat e, ao tocar em Pagar, gera o Pix desse valor."}
          </p>

          <label className="mt-3 block text-sm font-semibold">
            Valor {semConta ? "(opcional)" : "a cobrar"} (R$)
            <input
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              inputMode="decimal"
              placeholder="Ex: 89,90"
              disabled={pago}
              className={`${input} text-lg font-bold disabled:opacity-50`}
            />
          </label>

          <label className="mt-3 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={pago} onChange={(e) => setPago(e.target.checked)} />
            Já pago / cortesia (libera sem Pix — QR valida na hora)
          </label>

          <button
            type="button"
            onClick={() => void enviar()}
            disabled={enviando || !previaPronta}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3.5 text-sm font-bold text-primary-foreground disabled:opacity-50"
          >
            {enviando ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
            {pago
              ? "Salvar documento liberado"
              : semConta
                ? "Salvar no Histórico (para Validar)"
                : "Enviar prévia ao paciente (com Pagar)"}
          </button>
          {!p.nome.trim() && (
            <p className="mt-2 text-xs text-amber-700">Informe o nome no documento para habilitar.</p>
          )}
          {cliente && !pago && valorNum < 1 && (
            <p className="mt-2 text-xs text-amber-700">Informe o valor para habilitar o envio.</p>
          )}
          {msg && <p className="mt-3 rounded-xl bg-primary/10 px-3 py-2 text-sm font-semibold text-primary">{msg}</p>}
        </section>
      </div>

      <div className="lg:sticky lg:top-4 lg:self-start">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold">
            {codigoCriado ? `Documento ${codigoCriado} — PDF abaixo` : "Prévia ao vivo"}
          </p>
          {!pago && valorNum >= 1 && (
            <span className="rounded-full bg-gold/30 px-2.5 py-1 text-xs font-bold text-deep">
              Cobrar R$ {valorNum.toFixed(2).replace(".", ",")}
            </span>
          )}
        </div>
        <PreviaAtestado
          key={`previa-${tipoAssinatura}-${modelo.id}`}
          dados={dados}
          previa={!codigoCriado}
          validado={!!codigoCriado}
          modelo={modelo}
        />
        {previaPronta && !codigoCriado && (
          <button
            type="button"
            onClick={() => void enviar()}
            disabled={enviando}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-bold text-primary-foreground disabled:opacity-50"
          >
            {enviando ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
            Enviar esta prévia ao paciente
          </button>
        )}
      </div>
    </div>
  );
}
