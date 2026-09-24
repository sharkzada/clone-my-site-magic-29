import { createFileRoute } from "@tanstack/react-router";
import { FormularioSolicitacao } from "@/components/site/FormularioSolicitacao";

export const Route = createFileRoute("/solicitar-atestado")({
  head: () => ({
    meta: [
      { title: "Solicitação Expressa de Atestado Médico" },
      {
        name: "description",
        content:
          "Solicite seu atestado médico online em 6 etapas rápidas: sintomas, avaliação, dados e finalização do pedido via WhatsApp.",
      },
      { property: "og:title", content: "Solicitação Expressa de Atestado Médico" },
      {
        property: "og:description",
        content:
          "Formulário expresso de atestado médico online, com emissão em minutos e validade em todo o Brasil.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <FormularioSolicitacao />,
});
