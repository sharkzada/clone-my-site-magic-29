import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ConsultaBuscaForm } from "@/components/encaminhamento/ConsultaPublicaShell";
import { ehCodigoAtestado, ehCodigoEncaminhamento } from "@/lib/codigo-documento";

export const Route = createFileRoute("/consulta-documento/")({
  head: () => ({
    meta: [
      { title: "Consulta documento — Prescrição Eletrônica" },
      {
        name: "description",
        content: "Consulte documentos médicos através do Código de Validação.",
      },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: ConsultaDocumentoInicio,
});

function ConsultaDocumentoInicio() {
  const navigate = useNavigate();

  return (
    <ConsultaBuscaForm
      placeholder="CFMP-… ou código do atestado"
      onConsultar={(c) => {
        if (ehCodigoAtestado(c) || !ehCodigoEncaminhamento(c)) {
          void navigate({ to: "/validar/$codigo", params: { codigo: c } });
          return;
        }
        void navigate({ to: "/consulta-documento/$codigo", params: { codigo: c } });
      }}
    />
  );
}
