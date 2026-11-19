import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";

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
  const [msg, setMsg] = useState("");
  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.auth.updateUser({ password: senha });
    if (error) return setMsg(error.message);
    navigate({ to: "/minha-conta" });
  }
  return (
    <main className="flex min-h-screen items-center justify-center bg-surface px-4">
      <form onSubmit={salvar} className="w-full max-w-md space-y-4 rounded-3xl bg-background p-8 shadow-sm">
        <h1 className="text-2xl font-extrabold">Nova senha</h1>
        <input required type="password" minLength={6} value={senha} onChange={(e) => setSenha(e.target.value)} className="w-full rounded-xl border border-border bg-background px-3 py-2.5" />
        <button className="w-full rounded-xl bg-primary px-4 py-3 font-semibold text-primary-foreground">Salvar</button>
        {msg && <p className="text-sm text-primary">{msg}</p>}
      </form>
    </main>
  );
}
