import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { capturarRef, prepararContaCliente } from "@/lib/conta-cliente";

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
        <h1 className="text-2xl font-extrabold">Entrar ou criar conta</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {voltar === "/solicitar-atestado"
            ? "Para solicitar seu atestado, entre na sua conta. Não tem conta? Ela é criada agora mesmo com o Google."
            : "Veja seus atestados e ganhe créditos indicando amigos. Não tem conta? Ela é criada com o Google."}
        </p>
        <button
          disabled={carregando}
          onClick={() => void google()}
          className="mt-6 w-full rounded-xl bg-primary px-4 py-3 font-semibold text-primary-foreground disabled:opacity-60"
        >
          Continuar com Google
        </button>
        {msg && <p className="mt-3 text-sm text-primary">{msg}</p>}
      </div>
    </main>
  );
}
