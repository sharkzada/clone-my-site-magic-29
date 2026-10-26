import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, BadgeCheck } from "lucide-react";
import { PrescricaoHeader } from "@/components/encaminhamento/PrescricaoShell";
import icpBrasil from "@/assets/icp-brasil.png.asset.json";

/** Casca + peças iguais na consulta de atestado e de encaminhamento/exames. */
export function ConsultaShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#f3f6f4] font-sans text-[#1b4d3e]">
      <PrescricaoHeader />
      <main className="mx-auto max-w-lg px-4 py-5">{children}</main>
    </div>
  );
}

export function ConsultaCampo({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="rounded-lg border border-[#1b4d3e]/10 bg-white px-3 py-2">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#1b4d3e]/55">{rotulo}</p>
      <p className="text-sm font-semibold text-[#1b4d3e]">{valor}</p>
    </div>
  );
}

export function ConsultaSecao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="mt-3 overflow-hidden rounded-xl bg-[#ecefec]">
      <div className="px-3 py-2 text-sm font-bold">{titulo}</div>
      <div className="space-y-2 px-3 pb-3">{children}</div>
    </div>
  );
}

export function ConsultaInvalido({
  titulo,
  texto,
  voltarPara = "/validar",
}: {
  titulo: string;
  texto: string;
  voltarPara?: "/validar" | "/consulta-documento";
}) {
  return (
    <ConsultaShell>
      <div className="rounded-2xl bg-white p-6 text-center shadow-sm">
        <p className="text-lg font-bold text-[#1b4d3e]">{titulo}</p>
        <p className="mt-2 text-sm text-[#1b4d3e]/70">{texto}</p>
        <Link
          to={voltarPara}
          className="mt-5 inline-block rounded-lg bg-[#2d5a42] px-5 py-2.5 text-sm font-bold text-white"
        >
          Nova consulta
        </Link>
      </div>
    </ConsultaShell>
  );
}

export type BlocoConsulta = {
  rotulo: string;
  valor: string;
};

/** Cartão “Documento Validado com sucesso” — mesmo layout pra atestado e demais docs. */
export function ConsultaResultadoValidado({
  tipo,
  dataEmissao,
  codigo,
  medicoNome,
  medicoCrm,
  medicoExtra,
  tituloSecao,
  secoes,
  descricaoTitulo,
  descricaoTexto,
  descricaoRodape,
  voltarPara = "/validar",
  acaoExtra,
}: {
  tipo: string;
  dataEmissao: string;
  codigo: string;
  medicoNome: string;
  medicoCrm: string;
  medicoExtra?: BlocoConsulta[];
  tituloSecao: string;
  secoes: { titulo: string; campos: BlocoConsulta[] }[];
  descricaoTitulo: string;
  descricaoTexto: string;
  descricaoRodape?: string;
  voltarPara?: "/validar" | "/consulta-documento";
  acaoExtra?: React.ReactNode;
}) {
  return (
    <ConsultaShell>
      <div className="rounded-2xl bg-[#ecefec] p-4 shadow-sm sm:p-6">
        <h1 className="text-xl font-bold text-[#1b4d3e]">Documento Validado com sucesso</h1>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <img src={icpBrasil.url} alt="ICP Brasil" className="h-8 w-auto" />
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
            <BadgeCheck className="size-3.5" /> Assinado Digitalmente
          </span>
        </div>

        <div className="mt-4 space-y-2">
          <ConsultaCampo rotulo="Tipo" valor={tipo} />
          <ConsultaCampo rotulo="Data da emissão" valor={dataEmissao} />
          <ConsultaCampo rotulo="Código de Validação" valor={codigo} />
        </div>

        <div className="mt-5 overflow-hidden rounded-xl border border-[#1b4d3e]/10">
          <div className="bg-[#dce8e0] px-3 py-2 text-sm font-bold text-[#1b4d3e]">Dados do Médico</div>
          <div className="space-y-2 bg-white p-3">
            <ConsultaCampo rotulo="Nome" valor={medicoNome} />
            <ConsultaCampo rotulo="CRM" valor={medicoCrm} />
            {(medicoExtra ?? []).map((c) => (
              <ConsultaCampo key={c.rotulo} rotulo={c.rotulo} valor={c.valor} />
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4">
        <Link
          to={voltarPara}
          className="inline-flex items-center gap-1 text-sm font-semibold text-[#1b4d3e]"
        >
          <ArrowLeft className="size-4" /> Consulta de documento
        </Link>
      </div>

      <div className="mt-3 rounded-lg bg-[#dce8e0] px-3 py-2 text-sm font-bold text-[#1b4d3e]">
        {tituloSecao}
      </div>

      {secoes.map((s) => (
        <ConsultaSecao key={s.titulo} titulo={s.titulo}>
          {s.campos.map((c) => (
            <ConsultaCampo key={c.rotulo} rotulo={c.rotulo} valor={c.valor} />
          ))}
        </ConsultaSecao>
      ))}

      <div className="mt-3 rounded-xl border border-[#1b4d3e]/15 bg-white p-3">
        <p className="-mt-5 mb-2 w-fit bg-[#f3f6f4] px-1 text-xs font-bold text-[#1b4d3e]">
          {descricaoTitulo}
        </p>
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#1b4d3e]/90">{descricaoTexto}</p>
        {descricaoRodape && (
          <p className="mt-2 text-xs font-semibold text-[#1b4d3e]/70">{descricaoRodape}</p>
        )}
      </div>

      <div className="mt-5 flex gap-2 pb-8">
        <Link
          to={voltarPara}
          className={`rounded-full border border-[#1b4d3e]/30 bg-white py-2.5 text-center text-sm font-semibold text-[#1b4d3e] ${
            acaoExtra ? "flex-1" : "flex w-full items-center justify-center"
          }`}
        >
          Voltar
        </Link>
        {acaoExtra}
      </div>
    </ConsultaShell>
  );
}

/** Formulário inicial idêntico nas duas entradas de consulta. */
export function ConsultaBuscaForm({
  onConsultar,
  placeholder = "Código do documento",
}: {
  onConsultar: (codigo: string) => void;
  placeholder?: string;
}) {
  const [codigo, setCodigo] = useState("");

  return (
    <div className="min-h-screen bg-[#f3f6f4] font-sans text-[#1b4d3e]">
      <PrescricaoHeader />
      <main className="mx-auto max-w-lg px-4 py-8 sm:py-12">
        <div className="rounded-2xl bg-[#e8efe9] p-5 shadow-sm sm:p-8">
          <h1 className="text-xl font-bold leading-snug text-[#1b4d3e] sm:text-2xl">
            Consulte documentos médicos através do Código de Validação
          </h1>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const c = codigo.trim().toUpperCase().replace(/\s+/g, "");
              if (c) onConsultar(c);
            }}
            className="mt-6 space-y-4"
          >
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-[#1b4d3e]/60">
                Código de Validação
              </span>
              <input
                value={codigo}
                onChange={(e) => setCodigo(e.target.value.toUpperCase())}
                placeholder={placeholder}
                className="w-full rounded-lg border border-[#1b4d3e]/25 bg-white px-4 py-3 text-sm outline-none focus:border-[#1b4d3e]"
              />
            </label>
            <button
              type="submit"
              className="w-full rounded-lg bg-[#2d5a42] px-4 py-3 text-sm font-bold text-white hover:bg-[#244a36]"
            >
              Consultar
            </button>
          </form>

          <div className="mt-6 rounded-xl bg-white p-4 shadow-sm">
            <p className="text-sm font-bold text-[#1b4d3e]">Onde encontrar?</p>
            <p className="mt-1 text-sm text-[#1b4d3e]/70">
              Próximo ao QR code no documento (atestado, relatório, encaminhamento, receita ou exame).
            </p>
            <ul className="mt-3 space-y-1.5 text-xs text-[#1b4d3e]/75">
              <li>
                <b>Atestado:</b> código curto do PDF
              </li>
              <li>
                <b>Relatório / encaminhamento / receita / exame:</b> código{" "}
                <code className="rounded bg-[#e8efe9] px-1">CFMP-…</code>
              </li>
            </ul>
          </div>
        </div>
      </main>
    </div>
  );
}
