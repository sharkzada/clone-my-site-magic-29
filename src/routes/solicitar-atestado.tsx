import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/solicitar-atestado")({
  head: () => ({
    meta: [
      { title: "Solicitação Expressa de Atestado Médico" },
      {
        name: "description",
        content:
          "Solicite seu atestado médico online pelo chat: o robô faz as perguntas e o atendente emite com QR Code.",
      },
      { property: "og:title", content: "Solicitação Expressa de Atestado Médico" },
      {
        property: "og:description",
        content:
          "Peça seu atestado médico online pelo chat, com emissão em minutos e validade em todo o Brasil.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Pagina,
});

function Pagina() {
  const navigate = useNavigate();

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) window.location.replace("/minha-conta?novo=1");
      else navigate({ to: "/auth", search: { voltar: "/solicitar-atestado" }, replace: true });
    });
  }, [navigate]);

  return (
      <main className="flex min-h-screen items-center justify-center bg-surface text-sm text-muted-foreground">
        Carregando…
      </main>
    );
}
