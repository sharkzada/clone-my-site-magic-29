import { createFileRoute } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { consultarAtestado } from "@/lib/atestados.functions";
import { formatarData, porExtenso } from "@/lib/atestado-tipos";
import { formatarCpf } from "@/lib/formato";
import { MODELO_PADRAO, type ModeloAtestado } from "@/lib/modelos";
import { ehAssinaturaFisica } from "@/lib/assinatura-fisica";
import { lerCorPapel } from "@/lib/cor-receita";
import { AtestadoDocumento, type DadosAtestado } from "@/components/atestado/AtestadoDocumento";
import { baixarComoPdf } from "@/lib/pdf";
import {
  resolverTituloDocumento,
  rotuloCampoDias,
  rotuloTipoDocumento,
  slugArquivoDocumento,
} from "@/lib/tipos-documento-atestado";
import {
  ConsultaInvalido,
  ConsultaResultadoValidado,
  ConsultaShell,
} from "@/components/encaminhamento/ConsultaPublicaShell";

export const Route = createFileRoute("/validar/$codigo")({
  loader: ({ params }) => consultarAtestado({ data: { codigo: params.codigo } }),
  head: ({ params }) => ({
    meta: [
      { title: `Consulta de autenticidade ${params.codigo}` },
      {
        name: "description",
        content: "Consulta pública de autenticidade do registro clínico digital.",
      },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: `Consulta de autenticidade ${params.codigo}` },
      {
        property: "og:description",
        content: "Consulta pública de autenticidade de documentos.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  errorComponent: () => (
    <ConsultaInvalido
      titulo="Não foi possível consultar"
      texto="Tente novamente em alguns instantes."
      voltarPara="/validar"
    />
  ),
  notFoundComponent: () => (
    <ConsultaInvalido
      titulo="Documento não encontrado"
      texto="Confira o código informado."
      voltarPara="/validar"
    />
  ),
  component: Validacao,
});

const MESES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

function porExtensoData(iso: string | null | undefined) {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-");
  if (!y || !m || !d) return "—";
  return `${Number(d)} de ${MESES[Number(m) - 1]} de ${y}`;
}

function preencher(tpl: string, vals: Record<string, string>) {
  return tpl.replace(/\{(\w+)\}/g, (_, k: string) => vals[k] ?? "");
}

/** Texto do médico na consulta — mesmo modelo do PDF do atestado. */
function horaEntradaConsulta(emitidoEm: string | null | undefined, dataEmissao: string | null | undefined) {
  const bruto = String(emitidoEm ?? "").trim();
  const match = bruto.match(/T(\d{2}):(\d{2})/) || bruto.match(/\s(\d{2}):(\d{2})/);
  if (match) return `${match[1]}:${match[2]}`;
  if (dataEmissao) return "12:00";
  return "—";
}

function descricaoAtestado(dados: {
  paciente_nome: string;
  cpf: string | null;
  dias: number;
  inicio_sintomas: string | null;
  data_emissao: string | null;
  emitido_em?: string | null;
  cid: string | null;
  codigo: string;
  texto_corpo: string | null;
  modelo: unknown;
}) {
  const modelo = (dados.modelo as ModeloAtestado | null) ?? MODELO_PADRAO;
  const inicio = dados.inicio_sintomas || dados.data_emissao;
  const valores = {
    paciente: dados.paciente_nome || "—",
    cpf: dados.cpf ? formatarCpf(dados.cpf) : "—",
    dias: String(dados.dias),
    dias_extenso: porExtenso(dados.dias).toUpperCase(),
    hora_entrada: horaEntradaConsulta(dados.emitido_em, dados.data_emissao),
    inicio: formatarData(inicio),
    cid: dados.cid ?? "",
    codigo: dados.codigo,
  };
  const tpl =
    dados.texto_corpo?.trim() ||
    modelo.texto_corpo?.trim() ||
    MODELO_PADRAO.texto_corpo;
  return preencher(tpl, valores);
}

function Validacao() {
  const dados = Route.useLoaderData();
  const { codigo } = Route.useParams();
  const [verDoc, setVerDoc] = useState(false);

  if (!dados || !dados.valido) {
    return (
      <ConsultaInvalido
        titulo="Documento inválido"
        texto={`Nenhum documento válido encontrado com o código ${codigo}. O QR só confirma depois que o documento for validado no painel.`}
        voltarPara="/validar"
      />
    );
  }

  const crm =
    dados.medico_crm && dados.medico_uf
      ? `${dados.medico_crm} - ${dados.medico_uf}`
      : dados.medico_crm || "—";

  const modeloBase = (dados.modelo as ModeloAtestado | null) ?? MODELO_PADRAO;
  // problema (ex. PEDIDO DE EXAME) manda; senão título do modelo.
  const tituloDoc = resolverTituloDocumento(dados.problema, modeloBase.titulo);
  const modelo: ModeloAtestado = { ...modeloBase, titulo: tituloDoc };
  const tipoSlug = slugArquivoDocumento(tituloDoc);
  const rotuloTipo = rotuloTipoDocumento(tituloDoc);
  const rotuloDias = rotuloCampoDias(tituloDoc);

  const docDados: DadosAtestado = {
    codigo: dados.codigo,
    pacienteNome: dados.paciente_nome || "",
    cpf: dados.cpf ?? undefined,
    nascimento: dados.nascimento,
    endereco: dados.endereco,
    cep: dados.cep,
    cidade: dados.cidade ?? undefined,
    estado: dados.estado ?? undefined,
    hospital: dados.hospital ?? undefined,
    dias: Number(dados.dias) || 1,
    inicio: dados.inicio_sintomas ?? "",
    cid: dados.cid,
    medicoNome: dados.medico_nome,
    medicoCrm: dados.medico_crm,
    medicoUf: dados.medico_uf,
    dataEmissao: dados.data_emissao,
    emitidoEm: dados.emitido_em,
    textoCorpo: dados.texto_corpo,
    tituloDocumento: tituloDoc,
    tipoAssinatura: ehAssinaturaFisica(
      (dados as { extras?: string[] | null }).extras,
    )
      ? "fisica"
      : "digital",
    corPapel: lerCorPapel((dados as { extras?: string[] | null }).extras),
  };

  if (verDoc) {
    return (
      <ConsultaShell>
        <button
          type="button"
          onClick={() => setVerDoc(false)}
          className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-[#1b4d3e]"
        >
          <ArrowLeft className="size-4" /> Consulta de documento
        </button>
        <div className="mb-3 rounded-lg bg-[#dce8e0] px-3 py-2 text-sm font-bold text-[#1b4d3e]">
          {rotuloTipo}
        </div>
        <div
          id="atestado-pdf-area"
          className="mx-auto w-full max-w-lg overflow-visible bg-white shadow-md ring-1 ring-black/10"
        >
          <AtestadoDocumento dados={docDados} previa={false} validado modelo={modelo} />
        </div>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => setVerDoc(false)}
            className="flex-1 rounded-full border border-[#1b4d3e]/30 bg-white py-2.5 text-sm font-semibold text-[#1b4d3e]"
          >
            Voltar
          </button>
          <button
            type="button"
            onClick={() => {
              const area = document.getElementById("atestado-pdf-area");
              const doc =
                (area?.querySelector(".atestado-documento") as HTMLElement | null) ?? area;
              const paciente = (dados.paciente_nome || "paciente")
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .replace(/[^a-zA-Z0-9]+/g, "-")
                .replace(/^-|-$/g, "")
                .toLowerCase();
              void baixarComoPdf(doc, `${tipoSlug}-${paciente}-${dados.codigo}.pdf`);
            }}
            className="flex-1 rounded-full bg-[#2d5a42] py-2.5 text-sm font-bold text-white"
          >
            Baixar PDF
          </button>
        </div>
      </ConsultaShell>
    );
  }

  return (
    <ConsultaResultadoValidado
      tipo={rotuloTipo}
      dataEmissao={porExtensoData(dados.data_emissao)}
      codigo={dados.codigo}
      medicoNome={dados.medico_nome || "—"}
      medicoCrm={crm}
      tituloSecao={rotuloTipo}
      secoes={[
        {
          titulo: "Local / unidade",
          campos: [
            { rotulo: "Hospital", valor: dados.hospital || "Não informado" },
            {
              rotulo: "Cidade",
              valor: [dados.cidade, dados.estado].filter(Boolean).join(" - ") || "—",
            },
          ],
        },
        {
          titulo: "Dados do Paciente",
          campos: [
            { rotulo: "Nome", valor: dados.paciente_nome || "—" },
            { rotulo: "CPF", valor: dados.cpf ? formatarCpf(dados.cpf) : "—" },
            {
              rotulo: rotuloDias,
              valor: `${dados.dias} ${dados.dias === 1 ? "dia" : "dias"}`,
            },
          ],
        },
      ]}
      descricaoTitulo={`Descrição · ${rotuloTipo}`}
      descricaoTexto={descricaoAtestado({ ...dados, modelo })}
      {...(dados.cid ? { descricaoRodape: `CID-10: ${dados.cid}` } : {})}
      voltarPara="/validar"
      acaoExtra={
        <button
          type="button"
          onClick={() => setVerDoc(true)}
          className="flex-1 rounded-full bg-[#2d5a42] py-2.5 text-sm font-bold text-white"
        >
          Visualizar documento
        </button>
      }
    />
  );
}
