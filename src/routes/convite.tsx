import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Check,
  CreditCard,
  FileCheck2,
  FileText,
  Gift,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { capturarRef, lerRef } from "@/lib/conta-cliente";
import { buscarAfiliado } from "@/lib/convite.functions";
import { BrandLogo } from "@/components/site/BrandLogo";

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
  head: ({ match }) => {
    const ref = (match.search as Busca).ref;
    return {
      meta: [
        { title: "Você foi convidado — Clicou Consulta" },
        {
          name: "description",
          content:
            "Seu amigo te indicou: atestado médico online com CRM ativo, Pix e PDF em minutos.",
        },
        { property: "og:title", content: "Você foi convidado — Clicou Consulta" },
        {
          property: "og:description",
          content: "Atestado médico online com CRM ativo. Crie sua conta grátis e solicite.",
        },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
        { name: "robots", content: "noindex, nofollow" },
        ...(ref ? [{ property: "og:url", content: `https://validqrcode.online/convite?ref=${ref}` }] : []),
      ],
    };
  },
  component: Convite,
});

function Convite() {
  const { ref } = Route.useSearch();
  const afiliado = Route.useLoaderData() as { nome: string | null };
  const navigate = useNavigate();
  const [logado, setLogado] = useState<boolean | null>(null);
  const [refTravada, setRefTravada] = useState<string | null>(null);
  const [mesmoIndicador, setMesmoIndicador] = useState(true);

  useEffect(() => {
    const r = capturarRef();
    const salvo = r.ref ?? lerRef();
    setRefTravada(salvo);
    setMesmoIndicador(!salvo || !ref || salvo === ref);
  }, [ref]);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data: s }) => setLogado(!!s.session));
  }, []);

  function ir() {
    // Trava a indicação no cookie/localStorage e leva o código no /auth (backup).
    const cap = capturarRef();
    const codigo = cap.ref ?? lerRef() ?? ref ?? undefined;
    if (logado) {
      window.location.href = "/minha-conta?novo=1";
    } else {
      navigate({
        to: "/auth",
        search: {
          voltar: "/minha-conta?novo=1",
          ...(codigo ? { ref: codigo } : {}),
        },
      });
    }
  }

  const passos = [
    {
      icone: UserPlus,
      titulo: "Crie sua conta grátis",
      texto: "Com e-mail e senha ou Google, em segundos.",
    },
    {
      icone: FileText,
      titulo: "Solicite no chat",
      texto: "Responda umas perguntas rápidas e a equipe médica assume.",
    },
    {
      icone: CreditCard,
      titulo: "Pague pelo Pix",
      texto: "QR Code ou copia e cola. Confirmação automática.",
    },
    {
      icone: FileCheck2,
      titulo: "Baixe o PDF assinado",
      texto: "Fica salvo no histórico da sua conta pra quando precisar.",
    },
  ];

  const nomeConvite = afiliado.nome;

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#e8f5f1]">
      <div aria-hidden className="pointer-events-none absolute -left-20 -top-20 size-72 rounded-full bg-teal-400/25 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-24 -right-16 size-80 rounded-full bg-amber-300/25 blur-3xl" />

      <div className="relative mx-auto flex min-h-screen max-w-lg flex-col justify-center px-4 py-10">
        <div className="rounded-3xl bg-white p-6 shadow-xl shadow-teal-900/5 ring-1 ring-teal-900/5 sm:p-8">
          <div className="mb-5 flex justify-center">
            <BrandLogo variante="completo" />
          </div>
          <div className="flex justify-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3.5 py-1.5 text-[12px] font-bold text-amber-900">
              <Sparkles className="size-3.5" />
              Convite de indicação
            </span>
          </div>

          <h1 className="mt-5 text-center text-2xl font-extrabold leading-tight tracking-tight text-slate-900">
            {nomeConvite ? (
              <>
                <span className="text-teal-700">{nomeConvite}</span> te convidou
              </>
            ) : (
              <>Você foi convidado</>
            )}
          </h1>
          <p className="mt-2 text-center text-[15px] leading-relaxed text-slate-600">
            Atestado médico online com <strong className="font-semibold text-slate-800">CRM ativo</strong>,
            pagamento via Pix e PDF no celular — em minutos.
          </p>

          <div className="mt-5 rounded-2xl bg-teal-50 px-4 py-3 text-center">
            <p className="flex items-center justify-center gap-1.5 text-sm font-bold text-teal-900">
              <Gift className="size-4" />
              {mesmoIndicador
                ? nomeConvite
                  ? `Indicação de ${nomeConvite} registrada neste aparelho`
                  : "Indicação registrada neste aparelho"
                : "Você já tinha outra indicação neste aparelho"}
            </p>
            <p className="mt-1 text-[12px] leading-snug text-teal-800/80">
              {mesmoIndicador
                ? "Só a primeira indicação conta. Se abrir outro link depois, continua valendo esta."
                : `A primeira indicação (${refTravada}) já estava salva — esta não substitui.`}
            </p>
          </div>

          <ol className="mt-6 space-y-2.5">
            {passos.map((p, i) => (
              <li key={p.titulo} className="flex items-start gap-3 rounded-2xl bg-slate-50 px-3.5 py-3">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-teal-700 text-[12px] font-bold text-white">
                  {i + 1}
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 text-[14px] font-semibold text-slate-900">
                    <p.icone className="size-4 text-teal-700" />
                    {p.titulo}
                  </span>
                  <span className="mt-0.5 block text-[13px] leading-relaxed text-slate-600">{p.texto}</span>
                </span>
              </li>
            ))}
          </ol>

          <button
            type="button"
            onClick={ir}
            className="mt-6 w-full rounded-2xl bg-teal-700 px-4 py-3.5 text-[16px] font-bold text-white shadow-md shadow-teal-700/20 transition hover:bg-teal-800"
          >
            {logado ? "Solicitar meu atestado" : "Criar conta e solicitar"}
          </button>

          <ul className="mt-4 space-y-1.5 text-[12px] text-slate-500">
            <li className="flex items-center gap-2">
              <Check className="size-3.5 text-teal-600" /> Conta grátis (e-mail ou Google)
            </li>
            <li className="flex items-center gap-2">
              <ShieldCheck className="size-3.5 text-teal-600" /> Documento com validação por QR Code
            </li>
          </ul>
        </div>

        <p className="mt-4 text-center text-[12px] text-slate-500">
          Código <span className="font-mono font-semibold text-slate-700">{ref}</span>
          {refTravada && refTravada !== ref ? (
            <>
              {" "}
              · ativo: <span className="font-mono font-semibold text-slate-700">{refTravada}</span>
            </>
          ) : null}
        </p>
      </div>
    </main>
  );
}
