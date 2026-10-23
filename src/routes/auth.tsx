import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  BookOpenCheck,
  FileCheck2,
  Gift,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import {
  capturarRef,
  onboardingJaFeito,
  prepararContaCliente,
} from "@/lib/conta-cliente";

type Busca = { voltar?: string | undefined };

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): Busca => {
    const v = s["voltar"];
    return { voltar: typeof v === "string" && v.startsWith("/") && !v.startsWith("//") ? v : undefined };
  },
  head: () => ({
    meta: [
      { title: "Entrar ou criar conta — ValidDoc" },
      { name: "description", content: "Crie sua conta grátis com Google e solicite atestado médico online." },
      { property: "og:title", content: "Entrar ou criar conta — ValidDoc" },
      { property: "og:description", content: "Conta grátis, documentos salvos e atendimento médico online." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Auth,
});

function Auth() {
  const { voltar } = Route.useSearch();
  const navigate = useNavigate();
  const [msg, setMsg] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [entrando, setEntrando] = useState(false);

  const veioDoAtestado = voltar === "/solicitar-atestado" || Boolean(voltar?.includes("novo=1"));
  const veioDoChat = Boolean(voltar?.includes("minha-conta"));

  function lerVoltarSalvo() {
    try {
      const v = sessionStorage.getItem("validdoc_auth_voltar");
      if (v && v.startsWith("/") && !v.startsWith("//")) return v;
    } catch {
      /* ignore */
    }
    return voltar && voltar.startsWith("/") ? voltar : null;
  }

  async function seguir(criado: boolean) {
    setEntrando(true);
    const destino = lerVoltarSalvo() ?? "/minha-conta";
    try {
      sessionStorage.removeItem("validdoc_auth_voltar");
    } catch {
      /* ignore */
    }

    // Conta acabou de ser criada OU ainda não viu o tour neste aparelho.
    const mostrarBoasVindas = criado || !onboardingJaFeito();
    if (mostrarBoasVindas) {
      const u = new URL("/minha-conta", window.location.origin);
      u.searchParams.set("bemvindo", "1");
      if (destino.includes("novo=1") || destino === "/solicitar-atestado") {
        u.searchParams.set("novo", "1");
      }
      window.location.replace(u.pathname + u.search);
      return;
    }
    if (destino === "/solicitar-atestado") {
      window.location.replace("/minha-conta?novo=1");
      return;
    }
    if (destino.startsWith("/minha-conta")) {
      window.location.replace(destino);
      return;
    }
    navigate({ to: destino as "/minha-conta", replace: true });
  }

  useEffect(() => {
    capturarRef();
    if (voltar) {
      try {
        sessionStorage.setItem("validdoc_auth_voltar", voltar);
      } catch {
        /* ignore */
      }
    }
    let ativo = true;
    void supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session || !ativo) return;
      const r = await prepararContaCliente();
      if (ativo) void seguir(r.criado);
    });
    const { data } = supabase.auth.onAuthStateChange((ev) => {
      if (ev !== "SIGNED_IN") return;
      void prepararContaCliente().then((r) => {
        if (ativo) void seguir(r.criado);
      });
    });
    return () => {
      ativo = false;
      data.subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function google() {
    setMsg("");
    setCarregando(true);
    if (voltar) {
      try {
        sessionStorage.setItem("validdoc_auth_voltar", voltar);
      } catch {
        /* ignore */
      }
    }
    const r = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: `${window.location.origin}/auth`,
    });
    if (r.error) {
      setMsg(r.error.message);
      setCarregando(false);
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#e8f5f1]">
      <div
        aria-hidden
        className="pointer-events-none absolute -left-24 -top-24 size-72 rounded-full bg-teal-400/25 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-20 -right-16 size-80 rounded-full bg-emerald-300/30 blur-3xl"
      />

      <div className="relative mx-auto flex min-h-screen max-w-lg flex-col justify-center px-4 py-10">
        <div className="mb-6 text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-teal-700 text-white shadow-lg shadow-teal-700/25">
            <Sparkles className="size-7" />
          </div>
          <p className="mt-3 text-sm font-semibold tracking-wide text-teal-800">ValidDoc</p>
        </div>

        <div className="rounded-3xl bg-white p-6 shadow-xl shadow-teal-900/5 ring-1 ring-teal-900/5 sm:p-8">
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[1.7rem]">
            {veioDoAtestado
              ? "Falta só criar sua conta"
              : veioDoChat
                ? "Crie sua conta para solicitar"
                : "Entrar ou criar conta"}
          </h1>
          <p className="mt-2 text-[15px] leading-relaxed text-slate-600">
            {veioDoAtestado || veioDoChat ? (
              <>
                Conta <strong className="font-semibold text-slate-800">grátis com Google</strong> — em
                segundos. Seu documento fica salvo pra baixar quando quiser.
              </>
            ) : (
              <>
                Veja seus atestados, fale no chat com a equipe médica e ganhe créditos indicando amigos.
              </>
            )}
          </p>

          <ul className="mt-5 space-y-2.5">
            {(
              [
                [ShieldCheck, "Médico com CRM ativo · documento válido"],
                [MessageCircle, "Atendimento e prévia no chat"],
                [FileCheck2, "PDF salvo no histórico da conta"],
                [Gift, "Indique amigos e acumule créditos"],
              ] as const
            ).map(([Ic, txt]) => (
              <li key={txt} className="flex items-start gap-2.5 text-sm text-slate-700">
                <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-700">
                  <Ic className="size-3.5" />
                </span>
                <span className="leading-snug">{txt}</span>
              </li>
            ))}
          </ul>

          <button
            type="button"
            disabled={carregando || entrando}
            onClick={() => void google()}
            className="mt-6 flex w-full items-center justify-center gap-3 rounded-2xl bg-teal-700 px-4 py-3.5 text-[15px] font-bold text-white shadow-md shadow-teal-700/20 transition hover:bg-teal-800 disabled:opacity-60"
          >
            {entrando ? (
              "Abrindo sua conta…"
            ) : (
              <>
                <span className="grid size-6 place-items-center rounded-md bg-white">
                  <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
                    <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.9Z" />
                    <path fill="#34A853" d="M12 24c3.2 0 6-.1 8.2-2.5l-3.9-3a7.2 7.2 0 0 1-10.8-3.8H1.5v3.1A12 12 0 0 0 12 24Z" />
                    <path fill="#FBBC05" d="M5.5 14.7a7.2 7.2 0 0 1 0-4.6V7H1.5a12 12 0 0 0 0 10.8l4-3.1Z" />
                    <path fill="#EA4335" d="M12 4.8c1.8 0 3.4.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.5 7l4 3.1A7.2 7.2 0 0 1 12 4.8Z" />
                  </svg>
                </span>
                {carregando ? "Conectando…" : "Continuar com Google"}
              </>
            )}
          </button>
          <p className="mt-2.5 text-center text-[12px] leading-snug text-slate-500">
            Não tem conta? <span className="font-semibold text-slate-700">Ela é criada na hora</span> —
            sem e-mail nem senha pra digitar.
          </p>
          {msg && <p className="mt-3 text-center text-sm font-medium text-red-600">{msg}</p>}

          <Link
            to="/guia"
            className="mt-5 flex items-center justify-center gap-2 text-[13px] font-semibold text-teal-700 hover:text-teal-900"
          >
            <BookOpenCheck className="size-4" />
            Ver guia de como usar
          </Link>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[12px] text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <UserPlus className="size-3.5 text-teal-700" /> Conta em segundos
          </span>
          <span className="inline-flex items-center gap-1.5">
            <FileCheck2 className="size-3.5 text-teal-700" /> Histórico seguro
          </span>
        </div>
      </div>
    </main>
  );
}
