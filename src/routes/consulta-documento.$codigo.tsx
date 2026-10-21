import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, BadgeCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { consultarEncaminhamento } from "@/lib/encaminhamentos.functions";
import { formatarDataBr, type Encaminhamento } from "@/lib/encaminhamento-tipos";
import { formatarCpf } from "@/lib/formato";
import { PrescricaoHeader } from "@/components/encaminhamento/PrescricaoShell";
import { RelatorioMedicoDocumento } from "@/components/encaminhamento/RelatorioMedicoDocumento";
import { baixarComoPdf } from "@/lib/pdf";
import icpBrasil from "@/assets/icp-brasil.png.asset.json";

export const Route = createFileRoute("/consulta-documento/$codigo")({
  head: ({ params }) => ({
    meta: [{ title: `Documento ${params.codigo}` }],
  }),
  component: ConsultaDocumentoCodigo,
});

type Resultado =
  | { encontrado: false }
  | { encontrado: true; emitido: false; codigo: string }
  | ({ encontrado: true; emitido: true } & Encaminhamento);

function ConsultaDocumentoCodigo() {
  const { codigo } = Route.useParams();
  const [dados, setDados] = useState<Resultado | null>(null);
  const [verDoc, setVerDoc] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    setDados(null);
    setErro("");
    void consultarEncaminhamento({ data: { codigo } })
      .then((r) => setDados((r as Resultado | null) ?? { encontrado: false }))
      .catch((e: Error) => setErro(e.message));
  }, [codigo]);

  if (erro) {
    return (
      <Shell>
        <p className="text-center text-sm text-red-700">{erro}</p>
        <Link to="/consulta-documento" className="mt-4 block text-center text-sm font-semibold underline">
          Voltar
        </Link>
      </Shell>
    );
  }

  if (!dados) {
    return (
      <Shell>
        <p className="text-center text-sm text-[#1b4d3e]/70">Consultando…</p>
      </Shell>
    );
  }

  if (!dados.encontrado || !dados.emitido) {
    return (
      <Shell>
        <div className="rounded-2xl bg-white p-6 text-center shadow-sm">
          <p className="text-lg font-bold text-[#1b4d3e]">Documento não encontrado</p>
          <p className="mt-2 text-sm text-[#1b4d3e]/70">
            {!dados.encontrado
              ? "Confira o código informado."
              : "Este documento ainda não foi emitido ou foi cancelado."}
          </p>
          <Link
            to="/consulta-documento"
            className="mt-5 inline-block rounded-lg bg-[#2d5a42] px-5 py-2.5 text-sm font-bold text-white"
          >
            Nova consulta
          </Link>
        </div>
      </Shell>
    );
  }

  const enc = dados;

  if (verDoc) {
    return (
      <Shell>
        <button
          type="button"
          onClick={() => setVerDoc(false)}
          className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-[#1b4d3e]"
        >
          <ArrowLeft className="size-4" /> Consulta de documento
        </button>
        <div className="mb-3 rounded-lg bg-[#dce8e0] px-3 py-2 text-sm font-bold text-[#1b4d3e]">
          Relatório Médico
        </div>
        <div id="relatorio-pdf-area" className="mx-auto max-w-md overflow-hidden rounded-xl bg-white shadow">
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
              const el = document.getElementById("relatorio-pdf-area");
              void baixarComoPdf(el, `relatorio-${enc.codigo}.pdf`);
            }}
            className="flex-1 rounded-full bg-[#2d5a42] py-2.5 text-sm font-bold text-white"
          >
            Baixar PDF
          </button>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="rounded-2xl bg-[#ecefec] p-4 shadow-sm sm:p-6">
        <h1 className="text-xl font-bold text-[#1b4d3e]">Documento Validado com sucesso</h1>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <img src={icpBrasil.url} alt="ICP Brasil" className="h-8 w-auto" />
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
            <BadgeCheck className="size-3.5" /> Assinado Digitalmente
          </span>
        </div>

        <div className="mt-4 space-y-2">
          <Campo rotulo="Tipo" valor="Relatório Médico" />
          <Campo rotulo="Data da Prescrição" valor={formatarDataBr(enc.data_emissao)} />
          <Campo rotulo="Código de Validação" valor={enc.codigo} />
        </div>

        <div className="mt-5 overflow-hidden rounded-xl border border-[#1b4d3e]/10">
          <div className="bg-[#dce8e0] px-3 py-2 text-sm font-bold text-[#1b4d3e]">Dados do Médico</div>
          <div className="space-y-2 bg-white p-3">
            <Campo rotulo="Nome" valor={enc.medico_nome} />
            <Campo rotulo="CRM" valor={`${enc.medico_crm} - ${enc.medico_uf}`} />
            <Campo rotulo="Especialidade" valor={enc.especialidade} />
          </div>
        </div>
      </div>

      <div className="mt-4">
        <Link
          to="/consulta-documento"
          className="inline-flex items-center gap-1 text-sm font-semibold text-[#1b4d3e]"
        >
          <ArrowLeft className="size-4" /> Consulta de documento
        </Link>
      </div>

      <div className="mt-3 rounded-lg bg-[#dce8e0] px-3 py-2 text-sm font-bold text-[#1b4d3e]">
        Relatório Médico
      </div>

      <Secao titulo="Local de atendimento">
        <Campo rotulo="Endereço" valor={enc.endereco || "—"} />
        <Campo rotulo="Telefone" valor={enc.telefone || "—"} />
      </Secao>

      <Secao titulo="Dados do Paciente">
        <Campo rotulo="Nome" valor={enc.paciente_nome || "—"} />
        <Campo rotulo="Sexo" valor={enc.paciente_sexo || "—"} />
        <Campo rotulo="CPF" valor={enc.paciente_cpf ? formatarCpf(enc.paciente_cpf) : "—"} />
      </Secao>

      <div className="mt-3 rounded-xl border border-[#1b4d3e]/15 bg-white p-3">
        <p className="-mt-5 mb-2 w-fit bg-[#f3f6f4] px-1 text-xs font-bold text-[#1b4d3e]">
          Descrição do Relatório
        </p>
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#1b4d3e]/90">
          {enc.texto_declaracao}
        </p>
      </div>

      <div className="mt-5 flex gap-2 pb-8">
        <Link
          to="/consulta-documento"
          className="flex-1 rounded-full border border-[#1b4d3e]/30 bg-white py-2.5 text-center text-sm font-semibold text-[#1b4d3e]"
        >
          Voltar
        </Link>
        <button
          type="button"
          onClick={() => setVerDoc(true)}
          className="flex-1 rounded-full bg-[#2d5a42] py-2.5 text-sm font-bold text-white"
        >
          Visualizar documento
        </button>
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#f3f6f4] font-sans text-[#1b4d3e]">
      <PrescricaoHeader />
      <main className="mx-auto max-w-lg px-4 py-5">{children}</main>
    </div>
  );
}

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="mt-3 overflow-hidden rounded-xl bg-[#ecefec]">
      <div className="px-3 py-2 text-sm font-bold">{titulo}</div>
      <div className="space-y-2 px-3 pb-3">{children}</div>
    </div>
  );
}

function Campo({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="rounded-lg border border-[#1b4d3e]/10 bg-white px-3 py-2">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#1b4d3e]/55">{rotulo}</p>
      <p className="text-sm font-semibold text-[#1b4d3e]">{valor}</p>
    </div>
  );
}
