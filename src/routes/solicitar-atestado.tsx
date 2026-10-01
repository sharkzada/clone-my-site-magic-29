import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { FormularioSolicitacao } from "@/components/site/FormularioSolicitacao";
import { supabase } from "@/integrations/supabase/client";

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
  component: Pagina,
});

function Pagina() {
  const navigate = useNavigate();
  const [ok, setOk] = useState(false);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) setOk(true);
      else navigate({ to: "/auth", search: { voltar: "/solicitar-atestado" }, replace: true });
    });
  }, [navigate]);

  if (!ok)
    return (
      <main className="flex min-h-screen items-center justify-center bg-surface text-sm text-muted-foreground">
        Carregando…
      </main>
    );
  return <FormularioSolicitacao />;
}
