import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { consultarEncaminhamento } from "@/lib/encaminhamentos.functions";
import { consultarAtestado } from "@/lib/atestados.functions";
import { ehCodigoAtestado } from "@/lib/codigo-documento";
import { formatarDataBr, rotuloTipoDocumento, type Encaminhamento } from "@/lib/encaminhamento-tipos";
import { formatarCpf } from "@/lib/formato";
import { RelatorioMedicoDocumento } from "@/components/encaminhamento/RelatorioMedicoDocumento";
import { baixarComoPdf } from "@/lib/pdf";
import {
  ConsultaInvalido,
  ConsultaResultadoValidado,
  ConsultaShell,
} from "@/components/encaminhamento/ConsultaPublicaShell";

export const Route = createFileRoute("/consulta-documento/$codigo")({
  head: ({ params }) => ({
    meta: [
      { title: `Documento ${params.codigo}` },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: ConsultaDocumentoCodigo,
});

type Resultado =
  | { encontrado: false }
  | ({ encontrado: true; emitido: true } & Encaminhamento);

function ConsultaDocumentoCodigo() {
  const { codigo } = Route.useParams();
  const navigate = useNavigate();
  const [dados, setDados] = useState<Resultado | null>(null);
  const [verDoc, setVerDoc] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    setDados(null);
    setErro("");
    if (ehCodigoAtestado(codigo)) {
      void navigate({ to: "/validar/$codigo", params: { codigo }, replace: true });
      return;
    }
    void consultarEncaminhamento({ data: { codigo } })
      .then(async (r) => {
        const enc = (r as Resultado | null) ?? { encontrado: false as const };
        if (!enc.encontrado) {
          const at = await consultarAtestado({ data: { codigo } }).catch(() => null);
          if (at?.valido) {
            void navigate({ to: "/validar/$codigo", params: { codigo: at.codigo }, replace: true });
            return;
          }
        }
        setDados(enc);
      })
      .catch((e: Error) => setErro(e.message));
  }, [codigo, navigate]);

  if (erro) {
    return (
      <ConsultaInvalido titulo="Não foi possível consultar" texto={erro} voltarPara="/consulta-documento" />
    );
  }

  if (!dados) {
    return (
      <ConsultaShell>
        <p className="text-center text-sm text-[#1b4d3e]/70">Consultando…</p>
      </ConsultaShell>
    );
  }

  if (!dados.encontrado || !dados.emitido) {
    return (
      <ConsultaInvalido
        titulo="Documento não encontrado"
        texto="Confira o código informado."
        voltarPara="/consulta-documento"
      />
    );
  }

  const enc = dados;
  const tipo = rotuloTipoDocumento(enc.tipo_documento);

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
          {tipo}
        </div>
        <div
          id="relatorio-pdf-area"
          className="mx-auto w-full max-w-lg overflow-visible bg-white shadow-md ring-1 ring-black/10"
        >
          <RelatorioMedicoDocumento dados={enc} />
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
              const area = document.getElementById("relatorio-pdf-area");
              const doc =
                (area?.querySelector(".relatorio-medico-doc") as HTMLElement | null) ?? area;
              void baixarComoPdf(doc, `documento-${enc.codigo}.pdf`);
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
      tipo={tipo}
      dataEmissao={formatarDataBr(enc.data_emissao)}
      codigo={enc.codigo}
      medicoNome={enc.medico_nome || "—"}
      medicoCrm={`${enc.medico_crm} - ${enc.medico_uf}`}
      medicoExtra={[{ rotulo: "Especialidade", valor: enc.especialidade || "—" }]}
      tituloSecao={tipo}
      secoes={[
        {
          titulo: "Local de atendimento",
          campos: [
            { rotulo: "Endereço", valor: enc.endereco || "—" },
            { rotulo: "Telefone", valor: enc.telefone || "—" },
          ],
        },
        {
          titulo: "Dados do Paciente",
          campos: [
            { rotulo: "Nome", valor: enc.paciente_nome || "—" },
            { rotulo: "Sexo", valor: enc.paciente_sexo || "—" },
            { rotulo: "CPF", valor: enc.paciente_cpf ? formatarCpf(enc.paciente_cpf) : "—" },
          ],
        },
      ]}
      descricaoTitulo="Descrição do documento"
      descricaoTexto={enc.texto_declaracao || "—"}
      voltarPara="/consulta-documento"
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
