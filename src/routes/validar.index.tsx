import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ConsultaBuscaForm } from "@/components/encaminhamento/ConsultaPublicaShell";
import { ehCodigoEncaminhamento } from "@/lib/codigo-documento";

export const Route = createFileRoute("/validar/")({
  head: () => ({
    meta: [
      { title: "Consulta de autenticidade" },
      {
        name: "description",
        content:
          "Informe o código impresso no documento ou escaneie o QR Code para verificar a autenticidade do registro.",
      },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Consulta de autenticidade" },
      {
        property: "og:description",
        content: "Consulta pública de autenticidade de documentos por código.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Consulta,
});

function Consulta() {
  const navigate = useNavigate();

  return (
    <ConsultaBuscaForm
      placeholder="Código do atestado ou CFMP-…"
      onConsultar={(limpo) => {
        if (ehCodigoEncaminhamento(limpo)) {
          void navigate({ to: "/consulta-documento/$codigo", params: { codigo: limpo } });
          return;
        }
        void navigate({ to: "/validar/$codigo", params: { codigo: limpo } });
      }}
    />
  );
}
