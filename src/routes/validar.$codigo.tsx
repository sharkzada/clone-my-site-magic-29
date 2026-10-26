import { createFileRoute } from "@tanstack/react-router";
import { consultarAtestado } from "@/lib/atestados.functions";
import {
  ConsultaInvalido,
  ConsultaResultadoValidado,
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

function porExtenso(iso: string | null | undefined) {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-");
  if (!y || !m || !d) return "—";
  return `${Number(d)} de ${MESES[Number(m) - 1]} de ${y}`;
}

function Validacao() {
  const dados = Route.useLoaderData();
  const { codigo } = Route.useParams();

  if (!dados || !dados.valido) {
    return (
      <ConsultaInvalido
        titulo="Documento inválido"
        texto={`Nenhum atestado válido encontrado com o código ${codigo}. O QR só confirma depois que o documento for validado no painel.`}
        voltarPara="/validar"
      />
    );
  }

  const crm =
    dados.medico_crm && dados.medico_uf
      ? `${dados.medico_crm} - ${dados.medico_uf}`
      : dados.medico_crm || "—";

  return (
    <ConsultaResultadoValidado
      tipo="Atestado Médico"
      dataEmissao={porExtenso(dados.data_emissao)}
      codigo={dados.codigo}
      medicoNome={dados.medico_nome || "—"}
      medicoCrm={crm}
      tituloSecao="Atestado Médico"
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
            {
              rotulo: "Afastamento",
              valor: `${dados.dias} ${dados.dias === 1 ? "dia" : "dias"}`,
            },
          ],
        },
      ]}
      descricaoTitulo="Motivo / quadro clínico"
      descricaoTexto={dados.problema || "Não informado"}
      {...(dados.cid ? { descricaoRodape: `CID-10: ${dados.cid}` } : {})}
      voltarPara="/validar"
    />
  );
}
