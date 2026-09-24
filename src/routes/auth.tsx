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
  const [modo, setModo] = useState<"entrar" | "criar">("entrar");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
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

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setCarregando(true);
    try {
      if (modo === "criar") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password: senha,
          options: { emailRedirectTo: `${window.location.origin}/auth`, data: { full_name: nome } },
        });
        if (error) throw error;
        if (!data.session) setMsg("Conta criada! Confirme pelo link enviado ao seu e-mail.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
        if (error) throw error;
      }
    } catch (err) {
      setMsg((err as Error).message);
    } finally {
      setCarregando(false);
    }
  }

  async function esqueci() {
    if (!email) return setMsg("Digite seu e-mail acima primeiro.");
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setMsg(error ? error.message : "Enviamos um link para redefinir sua senha.");
  }

  async function google() {
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: `${window.location.origin}/auth` });
    if (r.error) setMsg(r.error.message);
  }

  const campo = "mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5";
  return (
    <main className="flex min-h-screen items-center justify-center bg-surface px-4 py-10">
      <div className="w-full max-w-md rounded-3xl bg-background p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-extrabold">{modo === "entrar" ? "Entrar" : "Criar conta"}</h1>
        <p className="mt-1 text-sm text-muted-foreground">Veja seus atestados e ganhe créditos indicando amigos.</p>
        <button onClick={() => void google()} className="mt-6 w-full rounded-xl border border-border px-4 py-3 font-semibold">
          Continuar com Google
        </button>
        <div className="my-5 text-center text-xs text-muted-foreground">ou com e-mail</div>
        <form onSubmit={enviar} className="space-y-3">
          {modo === "criar" && (
            <label className="block text-sm font-semibold">Nome<input required value={nome} onChange={(e) => setNome(e.target.value)} className={campo} /></label>
          )}
          <label className="block text-sm font-semibold">E-mail<input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={campo} /></label>
          <label className="block text-sm font-semibold">Senha<input required type="password" minLength={6} value={senha} onChange={(e) => setSenha(e.target.value)} className={campo} /></label>
          <button disabled={carregando} className="w-full rounded-xl bg-primary px-4 py-3 font-semibold text-primary-foreground disabled:opacity-60">
            {modo === "entrar" ? "Entrar" : "Criar conta"}
          </button>
        </form>
        {msg && <p className="mt-3 text-sm text-primary">{msg}</p>}
        <div className="mt-5 flex justify-between text-sm">
          <button onClick={() => setModo(modo === "entrar" ? "criar" : "entrar")} className="text-primary underline">
            {modo === "entrar" ? "Criar uma conta" : "Já tenho conta"}
          </button>
          {modo === "entrar" && <button onClick={() => void esqueci()} className="text-muted-foreground underline">Esqueci a senha</button>}
        </div>
      </div>
    </main>
  );
}
