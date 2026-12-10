import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  BookOpenCheck,
  FileCheck2,
  Gift,
  MessageCircle,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import {
  capturarCupom,
  capturarRef,
  onboardingJaFeito,
  prepararContaCliente,
} from "@/lib/conta-cliente";
import { lerClaimPedidoConvidado } from "@/lib/cliente-convidado";
import { BrandLogo } from "@/components/site/BrandLogo";

type Busca = { voltar?: string | undefined; ref?: string | undefined; cupom?: string | undefined };
type Modo = "entrar" | "cadastrar" | "recuperar";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): Busca => {
    const v = s["voltar"];
    const r = s["ref"];
    const c = s["cupom"];
    return {
      voltar: typeof v === "string" && v.startsWith("/") && !v.startsWith("//") ? v : undefined,
      ref: typeof r === "string" && /^[A-Za-z0-9]{4,12}$/.test(r) ? r.toUpperCase() : undefined,
      cupom:
        typeof c === "string" && /^[A-Za-z0-9_-]{2,24}$/.test(c) ? c.toUpperCase() : undefined,
    };
  },
  head: () => ({
    meta: [
      { title: "Entrar ou criar conta — Clicou Consulta" },
      {
        name: "description",
        content: "Crie sua conta grátis com e-mail e senha ou Google e solicite atestado médico online.",
      },
      { property: "og:title", content: "Entrar ou criar conta — Clicou Consulta" },
      {
        property: "og:description",
        content: "Conta grátis, documentos salvos e atendimento médico online.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Auth,
});

function msgAuth(raw: string) {
  const e = raw.toLowerCase();
  if (e.includes("invalid login") || e.includes("invalid credentials")) {
    return "E-mail ou senha incorretos.";
  }
  if (e.includes("already registered") || e.includes("user already")) {
    return "Este e-mail já tem conta. Entre com a senha ou use “Esqueci a senha”.";
  }
  if (
    e.includes("weak") ||
    e.includes("easy to guess") ||
    e.includes("pwned") ||
    e.includes("breached") ||
    e.includes("not strong") ||
    (e.includes("password") && e.includes("please"))
  ) {
    return "Senha muito fraca ou comum. Use letras e números (ex.: Casa2024).";
  }
  if (e.includes("password should be") || (e.includes("password") && e.includes("at least"))) {
    return "A senha precisa ter pelo menos 6 caracteres.";
  }
  if (e.includes("email not confirmed")) {
    return "Confirme o e-mail pelo link que enviamos antes de entrar.";
  }
  if (e.includes("rate limit") || e.includes("too many")) {
    return "Muitas tentativas. Aguarde um minuto e tente de novo.";
  }
  return raw;
}

function senhaAceitavel(s: string): string | null {
  if (s.length < 6) return "A senha precisa ter pelo menos 6 caracteres.";
  const simples = /^(123456|12345678|password|senha|qwerty|abc123|111111|000000)$/i;
  if (simples.test(s)) return "Senha muito simples. Use letras e números juntos.";
  if (!/[a-zA-Z]/.test(s) || !/[0-9]/.test(s)) {
    return "Use pelo menos uma letra e um número na senha.";
  }
  return null;
}

function Auth() {
  const { voltar } = Route.useSearch();
  const navigate = useNavigate();
  const [msg, setMsg] = useState("");
  const [okMsg, setOkMsg] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [entrando, setEntrando] = useState(false);
  const veioHistorico =
    Boolean(voltar?.includes("aba=historico")) ||
    (() => {
      try {
        return sessionStorage.getItem("validdoc_ir_historico") === "1";
      } catch {
        return false;
      }
    })();
  const claimConvidado = (() => {
    try {
      return lerClaimPedidoConvidado();
    } catch {
      return null;
    }
  })();
  const [modo, setModo] = useState<Modo>(veioHistorico && !claimConvidado ? "entrar" : "cadastrar");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [senha2, setSenha2] = useState("");
  const [nome, setNome] = useState(claimConvidado?.nome ?? "");

  const veioDoAtestado = voltar === "/solicitar-atestado" || Boolean(voltar?.includes("novo=1"));
  const veioDoChat = Boolean(voltar?.includes("minha-conta"));
  const jaClienteConvidado = Boolean(claimConvidado?.cpf || claimConvidado?.codigo);

  function lerVoltarSalvo() {
    try {
      const v = sessionStorage.getItem("validdoc_auth_voltar");
      if (v && v.startsWith("/") && !v.startsWith("//")) return v;
    } catch {
      /* ignore */
    }
    return voltar && voltar.startsWith("/") ? voltar : null;
  }

  async function seguir(criado: boolean, cupomAplicado = false) {
    setEntrando(true);
    const destino = lerVoltarSalvo() ?? "/minha-conta";
    let irHistorico = false;
    try {
      irHistorico = sessionStorage.getItem("validdoc_ir_historico") === "1";
      sessionStorage.removeItem("validdoc_auth_voltar");
      if (irHistorico) sessionStorage.removeItem("validdoc_ir_historico");
    } catch {
      /* ignore */
    }

    // Senha liberada após Pix do atestado → histórico de atestados.
    if (irHistorico || destino.includes("aba=historico")) {
      window.location.replace("/minha-conta?aba=historico");
      return;
    }

    const mostrarBoasVindas = criado || !onboardingJaFeito() || Boolean(cupomAplicado);
    if (mostrarBoasVindas) {
      const u = new URL("/minha-conta", window.location.origin);
      u.searchParams.set("bemvindo", "1");
      if (cupomAplicado) u.searchParams.set("cupom", "1");
      if (destino.includes("novo=1") || destino === "/solicitar-atestado") {
        u.searchParams.set("novo", "1");
      }
      window.location.replace(u.pathname + u.search);
      return;
    }
    if (destino === "/solicitar-atestado" || destino.startsWith("/solicitar-atestado")) {
      window.location.replace("/solicitar-atestado");
      return;
    }
    if (destino.startsWith("/minha-conta")) {
      window.location.replace(destino);
      return;
    }
    navigate({ to: destino as "/minha-conta", replace: true });
  }

  useEffect(() => {
    // ?ref= do convite (ou cookie já travado) — vincula o afiliado ao criar a conta.
    capturarRef();
    // ?cupom= da campanha WhatsApp — resgata ao criar/entrar na conta.
    capturarCupom();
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
      if (ativo) void seguir(r.criado, Boolean(r.cupom));
    });
    const { data } = supabase.auth.onAuthStateChange((ev) => {
      if (ev !== "SIGNED_IN") return;
      void prepararContaCliente().then((r) => {
        if (ativo) void seguir(r.criado, Boolean(r.cupom));
      });
    });
    return () => {
      ativo = false;
      data.subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function guardarVoltar() {
    if (!voltar) return;
    try {
      sessionStorage.setItem("validdoc_auth_voltar", voltar);
    } catch {
      /* ignore */
    }
  }

  async function google() {
    setMsg("");
    setOkMsg("");
    setCarregando(true);
    guardarVoltar();
    // Garante indicação/cupom salvos antes do redirect do Google (URL volta limpa).
    capturarRef();
    capturarCupom();
    const r = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: `${window.location.origin}/auth`,
    });
    if (r.error) {
      setMsg(msgAuth(r.error.message));
      setCarregando(false);
    }
  }

  async function enviarEmailSenha(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setOkMsg("");
    const mail = email.trim().toLowerCase();
    if (!mail || !mail.includes("@")) {
      setMsg("Informe um e-mail válido.");
      return;
    }

    setCarregando(true);
    guardarVoltar();

    try {
      if (modo === "recuperar") {
        const { error } = await supabase.auth.resetPasswordForEmail(mail, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setOkMsg("Se o e-mail existir, enviamos um link para criar uma nova senha.");
        return;
      }

      if (modo === "cadastrar") {
        const falhaSenha = senhaAceitavel(senha);
        if (falhaSenha) {
          setMsg(falhaSenha);
          return;
        }
        if (senha !== senha2) {
          setMsg("As senhas não coincidem.");
          return;
        }
        const { data, error } = await supabase.auth.signUp({
          email: mail,
          password: senha,
          options: {
            emailRedirectTo: `${window.location.origin}/auth`,
            data: nome.trim() ? { full_name: nome.trim().slice(0, 80) } : undefined,
          },
        });
        if (error) throw error;
        if (!data.session) {
          setOkMsg("Conta criada. Confirme o e-mail pelo link que enviamos e depois entre aqui.");
          setModo("entrar");
          return;
        }
        // Session ativa: onAuthStateChange / seguir cuida do redirecionamento.
        setEntrando(true);
        const r = await prepararContaCliente();
        await seguir(r.criado, Boolean(r.cupom));
        return;
      }

      const { error } = await supabase.auth.signInWithPassword({
        email: mail,
        password: senha,
      });
      if (error) throw error;
      setEntrando(true);
      const r = await prepararContaCliente();
      await seguir(r.criado, Boolean(r.cupom));
    } catch (err) {
      setMsg(msgAuth(err instanceof Error ? err.message : "Não foi possível continuar."));
    } finally {
      setCarregando(false);
    }
  }

  function trocarModo(m: Modo) {
    setModo(m);
    setMsg("");
    setOkMsg("");
    setSenha("");
    setSenha2("");
  }

  const ocupado = carregando || entrando;

  return (
    <main className="relative min-h-screen overflow-x-hidden bg-[#e8f5f1]">
      <div
        aria-hidden
        className="pointer-events-none absolute -left-24 -top-24 size-72 rounded-full bg-teal-400/25 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-20 -right-16 size-80 rounded-full bg-emerald-300/30 blur-3xl"
      />

      <div className="relative mx-auto flex min-h-screen max-w-lg flex-col justify-center px-4 py-10 pb-16">
        <div className="mb-6 flex justify-center">
          <BrandLogo variante="completo" />
        </div>

        <div className="rounded-3xl bg-white p-6 shadow-xl shadow-teal-900/5 ring-1 ring-teal-900/5 sm:p-8">
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[1.7rem]">
            {modo === "recuperar"
              ? "Recuperar senha"
              : jaClienteConvidado
                ? "Você já é cliente — cadastre sua senha"
                : veioDoAtestado
                  ? "Falta só criar sua conta"
                  : veioDoChat
                    ? "Crie sua conta para solicitar"
                    : modo === "entrar"
                      ? "Entrar na conta"
                      : "Criar conta grátis"}
          </h1>
          <p className="mt-2 text-[15px] leading-relaxed text-slate-600">
            {modo === "recuperar" ? (
              <>Informe o e-mail da conta. Enviamos um link para definir uma nova senha.</>
            ) : jaClienteConvidado ? (
              <>
                Encontramos seu pedido
                {claimConvidado?.codigo ? (
                  <>
                    {" "}
                    <strong className="font-semibold text-slate-800">{claimConvidado.codigo}</strong>
                  </>
                ) : null}
                . Defina e-mail e senha para acessar o histórico e baixar o PDF. Conta nova também
                ganha <strong className="font-semibold text-teal-800">10% de desconto</strong>.
              </>
            ) : veioDoAtestado || veioDoChat ? (
              <>
                Conta <strong className="font-semibold text-slate-800">grátis</strong> com e-mail e
                senha ou Google — e <strong className="font-semibold text-teal-800">10% OFF</strong>{" "}
                de boas-vindas. Seu documento fica salvo pra baixar quando quiser.
              </>
            ) : (
              <>
                Veja seus atestados, fale com a equipe médica e ganhe{" "}
                <strong className="font-semibold text-teal-800">10% OFF</strong> ao criar a conta.
              </>
            )}
          </p>

          {modo !== "recuperar" && (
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
          )}

          <form onSubmit={(e) => void enviarEmailSenha(e)} className="mt-6 space-y-3">
            {modo === "cadastrar" && (
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-600">Nome</span>
                <input
                  type="text"
                  autoComplete="name"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Como prefere ser chamado"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:ring-1 focus:ring-teal-500"
                />
              </label>
            )}
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-slate-600">E-mail</span>
              <input
                required
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:ring-1 focus:ring-teal-500"
              />
            </label>
            {modo !== "recuperar" && (
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-600">Senha</span>
                <input
                  required
                  type="password"
                  autoComplete={modo === "cadastrar" ? "new-password" : "current-password"}
                  minLength={6}
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  placeholder={modo === "cadastrar" ? "Letras e números, mín. 6" : "Sua senha"}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:ring-1 focus:ring-teal-500"
                />
                {modo === "cadastrar" && (
                  <span className="mt-1 block text-[11px] leading-snug text-slate-500">
                    Ex.: Casa2024 — evite senhas óbvias como 123456.
                  </span>
                )}
              </label>
            )}
            {modo === "cadastrar" && (
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-600">Confirmar senha</span>
                <input
                  required
                  type="password"
                  autoComplete="new-password"
                  minLength={6}
                  value={senha2}
                  onChange={(e) => setSenha2(e.target.value)}
                  placeholder="Repita a senha"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:ring-1 focus:ring-teal-500"
                />
              </label>
            )}

            {(msg || okMsg) && (
              <p
                role="alert"
                className={`rounded-xl px-3 py-2 text-center text-sm font-medium ${
                  msg ? "bg-red-50 text-red-700" : "bg-teal-50 text-teal-800"
                }`}
              >
                {msg || okMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={ocupado}
              className="flex w-full items-center justify-center rounded-2xl bg-teal-700 px-4 py-3.5 text-[15px] font-bold text-white shadow-md shadow-teal-700/20 transition hover:bg-teal-800 disabled:opacity-60"
            >
              {entrando
                ? "Abrindo sua conta…"
                : carregando
                  ? "Aguarde…"
                  : modo === "recuperar"
                    ? "Enviar link"
                    : modo === "cadastrar"
                      ? "Criar conta"
                      : "Entrar"}
            </button>
          </form>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[12px] text-slate-500">
            {modo === "cadastrar" && (
              <button type="button" onClick={() => trocarModo("entrar")} className="font-semibold text-teal-700 hover:underline">
                Já tenho conta
              </button>
            )}
            {modo === "entrar" && (
              <>
                <button type="button" onClick={() => trocarModo("cadastrar")} className="font-semibold text-teal-700 hover:underline">
                  Criar conta
                </button>
                <span aria-hidden>·</span>
                <button type="button" onClick={() => trocarModo("recuperar")} className="font-semibold text-teal-700 hover:underline">
                  Esqueci a senha
                </button>
              </>
            )}
            {modo === "recuperar" && (
              <button type="button" onClick={() => trocarModo("entrar")} className="font-semibold text-teal-700 hover:underline">
                Voltar ao login
              </button>
            )}
          </div>

          {modo !== "recuperar" && (
            <>
              <div className="my-5 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                <span className="h-px flex-1 bg-slate-200" />
                ou
                <span className="h-px flex-1 bg-slate-200" />
              </div>

              <button
                type="button"
                disabled={ocupado}
                onClick={() => void google()}
                className="flex w-full items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-[15px] font-bold text-slate-800 transition hover:bg-slate-50 disabled:opacity-60"
              >
                <span className="grid size-6 place-items-center rounded-md bg-white">
                  <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
                    <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.9Z" />
                    <path fill="#34A853" d="M12 24c3.2 0 6-.1 8.2-2.5l-3.9-3a7.2 7.2 0 0 1-10.8-3.8H1.5v3.1A12 12 0 0 0 12 24Z" />
                    <path fill="#FBBC05" d="M5.5 14.7a7.2 7.2 0 0 1 0-4.6V7H1.5a12 12 0 0 0 0 10.8l4-3.1Z" />
                    <path fill="#EA4335" d="M12 4.8c1.8 0 3.4.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.5 7l4 3.1A7.2 7.2 0 0 1 12 4.8Z" />
                  </svg>
                </span>
                Continuar com Google
              </button>
            </>
          )}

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
