import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { FormularioSolicitacao } from "@/components/site/FormularioSolicitacao";
import { buscarOperador, type Operador } from "@/lib/operadores.functions";

export const Route = createFileRoute("/consultar/$codigo")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Atendimento personalizado | Clicou Consulta" },
      {
        name: "description",
        content:
          "Preencha seus dados neste atendimento personalizado e receba seu atestado médico com acompanhamento direto do seu atendente.",
      },
      { property: "og:title", content: "Atendimento personalizado | Clicou Consulta" },
      {
        property: "og:description",
        content: "Formulário de atendimento personalizado para emissão do seu atestado médico.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AtendimentoOperador,
});

function AtendimentoOperador() {
  const { codigo } = Route.useParams();
  const [operador, setOperador] = useState<Operador | null>(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    let ativo = true;
    void buscarOperador({ data: { codigo } })
      .then((o) => {
        if (ativo) setOperador(o);
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });
    return () => {
      ativo = false;
    };
  }, [codigo]);

  if (carregando) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface px-5 text-center text-base text-muted-foreground">
        Abrindo seu atendimento…
      </div>
    );
  }

  if (!operador) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface px-5">
        <div className="w-full max-w-sm rounded-2xl bg-background p-8 text-center shadow-sm">
          <h1 className="text-xl font-bold">Link não encontrado</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Este link de atendimento não está mais ativo. Peça um novo link ao seu atendente.
          </p>
          <Link to="/" className="mt-5 inline-block text-sm font-semibold text-primary underline">
            Ir para a página inicial
          </Link>
        </div>
      </div>
    );
  }

  return <FormularioSolicitacao operador={operador} />;
}
