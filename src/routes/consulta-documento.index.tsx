import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ConsultaBuscaForm } from "@/components/encaminhamento/ConsultaPublicaShell";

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
        // Atestado (código curto) → /validar; CFMP → esta rota.
        if (!c.startsWith("CFMP-") && !c.includes("-RM-") && c.length <= 16) {
          void navigate({ to: "/validar/$codigo", params: { codigo: c } });
          return;
        }
        void navigate({ to: "/consulta-documento/$codigo", params: { codigo: c } });
      }}
    />
  );
}
