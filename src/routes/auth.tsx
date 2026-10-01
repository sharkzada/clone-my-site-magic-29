import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { capturarRef, prepararContaCliente } from "@/lib/conta-cliente";
import { Link } from "@tanstack/react-router";
import { BookOpenCheck, FileCheck2, UserPlus } from "lucide-react";

type Busca = { voltar?: string | undefined };

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): Busca => {
    const v = s["voltar"];
    return { voltar: typeof v === "string" && v.startsWith("/") && !v.startsWith("//") ? v : undefined };
  },
  head: () => ({
    meta: [
      { title: "Entrar ou criar conta — ValidDoc" },
      { name: "description", content: "Acesse sua conta ValidDoc para ver seus atestados e indicar amigos." },
      { property: "og:title", content: "Entrar ou criar conta — ValidDoc" },
      { property: "og:description", content: "Histórico de atestados e programa de indicação ValidDoc." },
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

  const veioDoAtestado = voltar === "/solicitar-atestado";

  async function seguir() {
    await prepararContaCliente();
    navigate({ to: (voltar ?? "/minha-conta") as "/minha-conta", replace: true });
  }

  useEffect(() => {
    capturarRef();
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void seguir();
    });
    const { data } = supabase.auth.onAuthStateChange((ev) => {
      if (ev === "SIGNED_IN") void seguir();
    });
    return () => data.subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function google() {
    setMsg("");
    setCarregando(true);
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: `${window.location.origin}/auth` });
    if (r.error) setMsg(r.error.message);
    setCarregando(false);
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-surface px-4 py-10">
      <div className="w-full max-w-md rounded-3xl bg-background p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-extrabold">
          {veioDoAtestado ? "Falta só um passo: entrar na sua conta" : "Entrar ou criar conta"}
        </h1>

        {veioDoAtestado ? (
          <>
            <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
              Para solicitar um atestado, <strong className="text-foreground">você precisa de uma conta</strong>.
              Ela garante que o documento fique salvo no seu histórico, pronto para baixar em PDF quando quiser.
            </p>
            <ol className="mt-5 space-y-3">
              <li className="flex items-start gap-3 rounded-xl bg-surface p-3.5">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[13px] font-bold text-primary">
                  1
                </span>
                <span className="text-[14px] leading-relaxed">
                  Toque em <strong>Continuar com Google</strong>. Se você ainda não tem conta,{" "}
                  <strong>ela é criada na hora</strong> — não pede e-mail nem senha.
                </span>
              </li>
              <li className="flex items-start gap-3 rounded-xl bg-surface p-3.5">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[13px] font-bold text-primary">
                  2
                </span>
                <span className="text-[14px] leading-relaxed">
                  Você volta direto para o pedido do atestado, sem repetir nada.
                </span>
              </li>
              <li className="flex items-start gap-3 rounded-xl bg-surface p-3.5">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[13px] font-bold text-primary">
                  3
                </span>
                <span className="text-[14px] leading-relaxed">
                  Paga pelo Pix e baixa o PDF assinado em <strong>Minha conta</strong>.
                </span>
              </li>
            </ol>
          </>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground">
            Veja seus atestados e ganhe créditos indicando amigos. Não tem conta? Ela é criada com o Google.
          </p>
        )}

        <button
          disabled={carregando}
          onClick={() => void google()}
          className="mt-6 flex w-full items-center justify-center gap-3 rounded-xl bg-primary px-4 py-3 font-semibold text-primary-foreground disabled:opacity-60"
        >
          <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
            <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.9Z" />
            <path fill="#34A853" d="M12 24c3.2 0 6-.1 8.2-2.5l-3.9-3a7.2 7.2 0 0 1-10.8-3.8H1.5v3.1A12 12 0 0 0 12 24Z" />
            <path fill="#FBBC05" d="M5.5 14.7a7.2 7.2 0 0 1 0-4.6V7H1.5a12 12 0 0 0 0 10.8l4-3.1Z" />
            <path fill="#EA4335" d="M12 4.8c1.8 0 3.4.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.5 7l4 3.1A7.2 7.2 0 0 1 12 4.8Z" />
          </svg>
          Continuar com Google
        </button>
        {msg && <p className="mt-3 text-sm text-primary">{msg}</p>}

        <Link
          to="/guia"
          className="mt-5 flex items-center justify-center gap-2 text-[14px] font-medium text-primary hover:opacity-80"
        >
          <BookOpenCheck className="size-4" />
          Ver guia de como usar a plataforma
        </Link>

        <div className="mt-6 flex items-center justify-center gap-5 text-[12px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <UserPlus className="size-3.5" /> Conta criada em segundos
          </span>
          <span className="flex items-center gap-1.5">
            <FileCheck2 className="size-3.5" /> Atestados salvos no histórico
          </span>
        </div>
      </div>
    </main>
  );
}
