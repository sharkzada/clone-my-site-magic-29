import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { HelpCircle } from "lucide-react";
import { PrescricaoHeader } from "@/components/encaminhamento/PrescricaoShell";
import { CODIGO_ENCAMINHAMENTO_DEMO } from "@/lib/encaminhamento-tipos";

export const Route = createFileRoute("/consulta-documento/")({
  head: () => ({
    meta: [
      { title: "Consulta documento — Prescrição Eletrônica" },
      {
        name: "description",
        content: "Consulte documentos médicos através do Código de Validação.",
      },
    ],
  }),
  component: ConsultaDocumentoInicio,
});

function ConsultaDocumentoInicio() {
  const navigate = useNavigate();
  const [codigo, setCodigo] = useState("");

  function consultar(e: React.FormEvent) {
    e.preventDefault();
    const c = codigo.trim().toUpperCase().replace(/\s+/g, "");
    if (!c) return;
    void navigate({ to: "/consulta-documento/$codigo", params: { codigo: c } });
  }

  return (
    <div className="min-h-screen bg-[#f3f6f4] font-sans text-[#1b4d3e]">
      <PrescricaoHeader />
      <main className="mx-auto max-w-lg px-4 py-8 sm:py-12">
        <div className="rounded-2xl bg-[#e8efe9] p-5 shadow-sm sm:p-8">
          <h1 className="text-xl font-bold leading-snug text-[#1b4d3e] sm:text-2xl">
            Consulte documentos médicos através do Código de Validação ou numeração SNCR
          </h1>

          <form onSubmit={consultar} className="mt-6 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-[#1b4d3e]/60">
                Código de Validação ou numeração SNCR
              </span>
              <input
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
                placeholder="CFMP-RM-XXXXXXXX"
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
            <p className="flex items-center gap-2 text-sm font-bold text-[#1b4d3e]">
              <HelpCircle className="size-4" /> Onde encontrar?
            </p>
            <p className="mt-1 text-sm text-[#1b4d3e]/70">Próximo ao QR code em seu documento médico</p>
            <div className="mt-4 flex flex-col items-center gap-2">
              <div className="grid size-28 grid-cols-5 grid-rows-5 gap-0.5 bg-white p-2 ring-1 ring-[#1b4d3e]/20">
                {Array.from({ length: 25 }).map((_, i) => (
                  <div
                    key={i}
                    className={`${[0, 1, 2, 4, 5, 6, 8, 10, 12, 14, 16, 18, 20, 21, 22, 24].includes(i) ? "bg-[#1b4d3e]" : "bg-transparent"}`}
                  />
                ))}
              </div>
              <p className="rounded-md border-2 border-red-500 px-2 py-1 text-xs font-bold text-[#1b4d3e]">
                Código: CFMP-XX-XXXXXXXX
              </p>
            </div>
          </div>

          <p className="mt-5 text-center text-xs text-[#1b4d3e]/55">
            Teste a tela com o exemplo:{" "}
            <Link
              to="/consulta-documento/$codigo"
              params={{ codigo: CODIGO_ENCAMINHAMENTO_DEMO }}
              className="font-bold text-[#1b4d3e] underline"
            >
              {CODIGO_ENCAMINHAMENTO_DEMO}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
