import { createFileRoute } from "@tanstack/react-router";
import { FormularioSolicitacao } from "@/components/site/FormularioSolicitacao";

export const Route = createFileRoute("/solicitar-atestado")({
  head: () => ({
    meta: [
      { title: "Solicitação Expressa de Atestado Médico — Clicou Consulta" },
      {
        name: "description",
        content:
          "Solicite seu atestado médico online: triagem rápida, prévia do documento e pagamento via Pix no site.",
      },
      { property: "og:title", content: "Solicitação Expressa de Atestado Médico — Clicou Consulta" },
      {
        property: "og:description",
        content:
          "Peça seu atestado médico online com emissão em minutos, prévia do documento e validade em todo o Brasil.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://validqrcode.online/solicitar-atestado" },
      { property: "og:image", content: "https://validqrcode.online/icon-512.png" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://validqrcode.online/icon-512.png" },
    ],
    links: [{ rel: "canonical", href: "https://validqrcode.online/solicitar-atestado" }],
  }),
  component: Pagina,
});

function Pagina() {
  return <FormularioSolicitacao />;
}
