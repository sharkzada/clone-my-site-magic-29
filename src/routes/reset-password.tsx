import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { BrandLogo } from "@/components/site/BrandLogo";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Redefinir senha — Clicou Consulta" },
      { name: "description", content: "Crie uma nova senha para sua conta Clicou Consulta." },
      { property: "og:title", content: "Redefinir senha — Clicou Consulta" },
      { property: "og:description", content: "Crie uma nova senha para sua conta Clicou Consulta." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Reset,
});

function Reset() {
  const navigate = useNavigate();
  const [senha, setSenha] = useState("");
  const [senha2, setSenha2] = useState("");
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState(false);
  const [pronto, setPronto] = useState(false);

  useEffect(() => {
    // O link do e-mail traz o token na URL; o client do Supabase troca pela sessão.
    const { data } = supabase.auth.onAuthStateChange((ev) => {
      if (ev === "PASSWORD_RECOVERY" || ev === "SIGNED_IN") setPronto(true);
    });
    void supabase.auth.getSession().then(({ data: s }) => {
      if (s.session) setPronto(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    if (senha.length < 6) {
      setMsg("A senha precisa ter pelo menos 6 caracteres.");
      return;
    }
    if (senha !== senha2) {
      setMsg("As senhas não coincidem.");
      return;
    }
    const { error } = await supabase.auth.updateUser({ password: senha });
    if (error) return setMsg(error.message);
    setOk(true);
    setTimeout(() => navigate({ to: "/auth" }), 1200);
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#e8f5f1] px-4 py-10">
      <div className="relative w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <BrandLogo variante="completo" />
        </div>
        <form
          onSubmit={(e) => void salvar(e)}
          className="space-y-4 rounded-3xl bg-white p-8 shadow-xl shadow-teal-900/5 ring-1 ring-teal-900/5"
        >
          <h1 className="text-2xl font-extrabold text-slate-900">Nova senha</h1>
          <p className="text-sm text-slate-600">
            {pronto
              ? "Defina a nova senha da sua conta."
              : "Abra o link enviado no e-mail para liberar a troca de senha."}
          </p>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-600">Nova senha</span>
            <input
              required
              type="password"
              autoComplete="new-password"
              minLength={6}
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              disabled={!pronto || ok}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-teal-500 focus:bg-white focus:ring-1 focus:ring-teal-500 disabled:opacity-60"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-600">Confirmar senha</span>
            <input
              required
              type="password"
              autoComplete="new-password"
              minLength={6}
              value={senha2}
              onChange={(e) => setSenha2(e.target.value)}
              disabled={!pronto || ok}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-teal-500 focus:bg-white focus:ring-1 focus:ring-teal-500 disabled:opacity-60"
            />
          </label>
          <button
            type="submit"
            disabled={!pronto || ok}
            className="w-full rounded-xl bg-teal-700 px-4 py-3 font-semibold text-white disabled:opacity-60"
          >
            {ok ? "Senha salva…" : "Salvar senha"}
          </button>
          {msg && <p className="text-sm font-medium text-red-600">{msg}</p>}
          {ok && <p className="text-sm font-medium text-teal-700">Pronto. Redirecionando para entrar…</p>}
          <Link to="/auth" className="block text-center text-sm font-semibold text-teal-700 hover:underline">
            Voltar ao login
          </Link>
        </form>
      </div>
    </main>
  );
}
