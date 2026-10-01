import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { FileText, CreditCard, FileCheck2, Sparkles, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { capturarRef } from "@/lib/conta-cliente";
import { buscarAfiliado } from "@/lib/convite.functions";

type Busca = { ref?: string | undefined };

export const Route = createFileRoute("/convite")({
  validateSearch: (s: Record<string, unknown>): Busca => {
    const r = s["ref"];
    return { ref: typeof r === "string" && /^[A-Za-z0-9]{4,12}$/.test(r) ? r.toUpperCase() : undefined };
  },
  beforeLoad: ({ search }) => {
    if (!search.ref) throw redirect({ to: "/" });
  },
  loader: async ({ location }) => {
    const r = (location.search as { ref?: string } | undefined)?.ref;
    return buscarAfiliado({ data: { ref: r ?? null } });
  },
  head: () => ({
    meta: [
      { title: "Você foi convidado — ValidDoc" },
      {
        name: "description",
        content:
          "Atestado médico online válido em todo o Brasil, emitido por médico com CRM ativo. Pague via Pix e receba o PDF assinado em minutos.",
      },
      { property: "og:title", content: "Você foi convidado — ValidDoc" },
      {
        property: "og:description",
        content: "Atestado médico online válido em todo o Brasil, emitido por médico com CRM ativo.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Convite,
});

function Convite() {
  const { ref } = Route.useSearch();
  const afiliado = Route.useLoaderData() as { nome: string | null };
  const navigate = useNavigate();
  const [logado, setLogado] = useState<boolean | null>(null);

  useEffect(() => {
    capturarRef();
  }, [ref]);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data: s }) => setLogado(!!s.session));
  }, []);

  function ir() {
    if (logado) {
      navigate({ to: "/solicitar-atestado" });
    } else {
      navigate({ to: "/auth", search: { voltar: "/solicitar-atestado" } });
    }
  }

  const passos = [
    {
      icone: FileText,
      titulo: "Responde umas perguntas rápidas",
      texto: "Você informa seus dados no chat e escolhe quantos dias precisa.",
    },
    {
      icone: CreditCard,
      titulo: "Paga pelo Pix",
      texto: "Escaneie o QR code ou cole o código no seu banco. Aprovação automática.",
    },
    {
      icone: FileCheck2,
      titulo: "Baixa o PDF assinado",
      texto: "O atestado original, com assinatura e QR code de validação, fica salvo na sua conta.",
    },
  ];

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md">
        <div className="rounded-3xl bg-surface p-6 shadow-sm sm:p-8">
          <div className="flex items-center justify-center gap-2 rounded-full bg-gold/15 px-4 py-1.5 text-[12px] font-semibold text-gold">
            <Sparkles className="size-3.5" />
            Convite especial
          </div>

          <h1 className="mt-5 text-center text-2xl font-extrabold leading-tight">
            {afiliado.nome ? (
              <>
                <span className="text-gold">{afiliado.nome}</span>
                {" te convidou para o ValidDoc"}
              </>
            ) : (
              <>Você foi convidado para o ValidDoc</>
            )}
          </h1>
          <p className="mt-3 text-center text-[15px] leading-relaxed text-muted-foreground">
            Atestado médico online, válido em todo o Brasil, emitido por médico com CRM ativo — direto no seu
            celular, em minutos.
          </p>

          <ol className="mt-6 space-y-3">
            {passos.map((p, i) => (
              <li key={i} className="flex items-start gap-3 rounded-xl bg-background p-3.5">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[13px] font-bold text-primary">
                  {i + 1}
                </span>
                <span>
                  <span className="flex items-center gap-1.5 text-[14px] font-semibold">
                    <p.icone className="size-4 text-primary" />
                    {p.titulo}
                  </span>
                  <span className="mt-0.5 block text-[13px] leading-relaxed text-muted-foreground">{p.texto}</span>
                </span>
              </li>
            ))}
          </ol>

          <button
            onClick={ir}
            className="mt-6 w-full rounded-xl bg-primary px-4 py-3.5 text-[16px] font-bold text-primary-foreground shadow-sm transition hover:opacity-90 active:opacity-80"
          >
            Fazer meu atestado!
          </button>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[12px] text-muted-foreground">
            <ShieldCheck className="size-3.5 shrink-0 text-primary" />
            {logado
              ? "Sua conta já está pronta — siga direto para o pedido."
              : "Sua conta é criada na hora com o Google — sem e-mail nem senha."}
          </p>
        </div>

        <p className="mt-4 text-center text-[12px] text-muted-foreground">
          Convite código <span className="font-mono font-semibold text-foreground">{ref}</span> ·{" "}
          <button onClick={() => navigate({ to: "/" })} className="underline underline-offset-2 hover:text-foreground">
            conhecer o site
          </button>
        </p>
      </div>
    </main>
  );
}
