import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Gift, PartyPopper, ShieldCheck, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { capturarCupom, lerCupom } from "@/lib/conta-cliente";
import { BrandLogo } from "@/components/site/BrandLogo";

type Busca = { cupom?: string | undefined };

export const Route = createFileRoute("/promo")({
  validateSearch: (s: Record<string, unknown>): Busca => {
    const c = s["cupom"];
    return {
      cupom:
        typeof c === "string" && /^[A-Za-z0-9_-]{2,24}$/.test(c) ? c.toUpperCase() : undefined,
    };
  },
  beforeLoad: ({ search }) => {
    if (!search.cupom) throw redirect({ to: "/auth" });
  },
  head: () => ({
    meta: [
      { title: "Resgate seu cupom — Clicou Consulta" },
      {
        name: "description",
        content: "Crie sua conta e resgate o desconto especial no próximo atendimento.",
      },
      { property: "og:title", content: "Você ganhou um cupom especial!" },
      {
        property: "og:description",
        content: "Crie a conta em minutos e o desconto entra sozinho — comemoramos com você.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: Promo,
});

function Promo() {
  const { cupom } = Route.useSearch();
  const navigate = useNavigate();
  const [logado, setLogado] = useState<boolean | null>(null);
  const codigo = cupom ?? lerCupom() ?? "";

  useEffect(() => {
    capturarCupom();
  }, [cupom]);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data: s }) => setLogado(!!s.session));
  }, []);

  function resgatar() {
    capturarCupom();
    const c = lerCupom() ?? codigo;
    if (logado) {
      navigate({
        to: "/minha-conta",
        search: { bemvindo: "1", cupom: "1" },
        replace: true,
      });
      return;
    }
    navigate({
      to: "/auth",
      search: {
        cupom: c || undefined,
        voltar: "/minha-conta?bemvindo=1",
      },
    });
  }

  return (
    <main className="relative min-h-screen overflow-x-hidden bg-[#e8f5f1]">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          background:
            "radial-gradient(ellipse 80% 50% at 50% -10%, rgba(13,148,136,0.22), transparent), radial-gradient(ellipse 60% 40% at 100% 100%, rgba(245,158,11,0.12), transparent)",
        }}
      />
      <div className="relative mx-auto flex min-h-screen max-w-lg flex-col px-5 pb-10 pt-8">
        <div className="flex items-center gap-3">
          <BrandLogo variante="icone" className="size-11" />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-teal-800/70">
              Clicou Consulta
            </p>
            <p className="text-sm font-semibold text-teal-950">Cupom especial</p>
          </div>
        </div>

        <div className="mt-8 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-teal-900/5">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
            <PartyPopper className="size-7" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-slate-900">
            Você recebeu 5% OFF
          </h1>
          <p className="mt-2 text-[15px] leading-relaxed text-slate-600">
            Crie sua conta em poucos minutos. Assim que entrar, o cupom entra sozinho e a gente
            comemora com você — vale no próximo atendimento.
          </p>

          {codigo ? (
            <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-teal-50 px-3.5 py-1.5 text-sm font-bold text-teal-900">
              <Gift className="size-4" /> Código: {codigo}
            </p>
          ) : null}

          <ul className="mt-5 space-y-2.5 text-sm text-slate-600">
            <li className="flex gap-2">
              <Sparkles className="mt-0.5 size-4 shrink-0 text-teal-600" />
              Desconto permanente na conta após o cadastro
            </li>
            <li className="flex gap-2">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-teal-600" />
              Atendimento com CRM ativo · documentos na conta
            </li>
          </ul>

          <button
            type="button"
            onClick={resgatar}
            disabled={logado === null}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-teal-700 px-5 py-3.5 text-[15px] font-bold text-white shadow-sm disabled:opacity-60"
          >
            {logado ? "Abrir minha conta e resgatar" : "Criar conta e resgatar cupom"}
          </button>
          <p className="mt-3 text-center text-xs text-slate-500">
            Já tem conta? Entre pelo mesmo botão — o cupom aplica na hora.
          </p>
        </div>
      </div>
    </main>
  );
}
