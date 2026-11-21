import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BadgeDollarSign,
  Link2,
  Share2,
  UserPlus,
  Wallet,
} from "lucide-react";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";

export const Route = createFileRoute("/afiliados")({
  head: () => ({
    meta: [
      { title: "Programa de afiliados — Indique e ganhe | Clicou Consulta" },
      {
        name: "description",
        content:
          "Indique amigos e ganhe dinheiro a cada atestado pago. Crie sua conta, copie o link e acompanhe o saldo para desconto ou saque Pix.",
      },
      { property: "og:title", content: "Programa de afiliados — Indique e ganhe | Clicou Consulta" },
      { property: "og:type", content: "website" },
      { name: "robots", content: "index,follow" },
    ],
    links: [{ rel: "canonical", href: "https://validqrcode.online/afiliados" }],
  }),
  component: AfiliadosPage,
});

const passos = [
  {
    icon: UserPlus,
    titulo: "1. Crie sua conta",
    texto: "Cadastro grátis com e-mail ou Google. Em Minha conta você vê o link exclusivo de indicação.",
  },
  {
    icon: Share2,
    titulo: "2. Compartilhe o link",
    texto: "Mande no WhatsApp, redes ou grupos. Quem se cadastrar pelo seu link fica vinculado a você.",
  },
  {
    icon: BadgeDollarSign,
    titulo: "3. Ganhe a cada pedido pago",
    texto: "Quando a pessoa indicar concluir um atestado pago, o valor da indicação cai no seu saldo.",
  },
  {
    icon: Wallet,
    titulo: "4. Use ou saque",
    texto: "Use o saldo como desconto em novas consultas ou peça saque via Pix (quando atingir o mínimo).",
  },
];

function AfiliadosPage() {
  return (
    <div className="min-h-screen bg-background">
      <Header />

      <section className="bg-deep pb-20 pt-[100px] text-deep-foreground">
        <div className="mx-auto max-w-[900px] px-6 pt-10 text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-deep-foreground/10 px-4 py-1.5 text-[13px] ring-1 ring-deep-foreground/15">
            <Link2 className="size-3.5 text-gold" />
            Programa de afiliados
          </span>
          <h1 className="mt-6 text-[36px] font-bold leading-tight tracking-tight sm:text-[44px]">
            Indique e <span className="text-gold">ganhe dinheiro</span>
          </h1>
          <p className="mx-auto mt-5 max-w-[560px] text-[17px] leading-relaxed text-deep-foreground/75">
            Cada amigo que se cadastrar pelo seu link e concluir um atendimento pago gera comissão
            na sua conta. Simples, transparente e feito pra quem indica de verdade.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/auth"
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-7 py-4 text-[16px] font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              Criar conta e começar <ArrowRight className="size-4" />
            </Link>
            <Link
              to="/minha-conta"
              className="inline-flex items-center gap-2 rounded-lg border border-deep-foreground/25 bg-deep-foreground/5 px-7 py-4 text-[16px] font-semibold text-deep-foreground transition-opacity hover:opacity-90"
            >
              Já tenho conta
            </Link>
          </div>
        </div>
      </section>

      <section className="bg-surface py-16">
        <div className="mx-auto max-w-[1000px] px-6">
          <h2 className="text-center text-[28px] font-bold tracking-tight">Como funciona</h2>
          <p className="mx-auto mt-2 max-w-lg text-center text-[15px] text-muted-foreground">
            Quatro passos. Sem meta complicada: indique, acompanhe o saldo e escolha desconto ou Pix.
          </p>
          <div className="mt-10 grid gap-5 sm:grid-cols-2">
            {passos.map((p) => (
              <div key={p.titulo} className="rounded-2xl border border-border bg-card p-6">
                <span className="inline-flex size-10 items-center justify-center rounded-xl bg-mint">
                  <p.icon className="size-5 text-primary" />
                </span>
                <h3 className="mt-4 text-[17px] font-semibold">{p.titulo}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{p.texto}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-background py-16">
        <div className="mx-auto max-w-[720px] px-6 text-center">
          <h2 className="text-[26px] font-bold">Por que indicar?</h2>
          <ul className="mt-6 space-y-3 text-left text-[15px] text-muted-foreground">
            <li className="rounded-xl border border-border bg-card px-4 py-3">
              Você ajuda alguém a encontrar atendimento médico online com CRM ativo.
            </li>
            <li className="rounded-xl border border-border bg-card px-4 py-3">
              Ganha a cada indicação que gera pedido pago — o valor aparece em Minha conta → Afiliado.
            </li>
            <li className="rounded-xl border border-border bg-card px-4 py-3">
              Pode usar o saldo como desconto nas suas próximas consultas ou sacar via Pix.
            </li>
          </ul>
          <Link
            to="/auth"
            className="mt-10 inline-flex items-center gap-2 rounded-lg bg-primary px-7 py-4 text-[16px] font-semibold text-primary-foreground"
          >
            Criar minha conta grátis <ArrowRight className="size-4" />
          </Link>
        </div>
      </section>

      <Footer />
    </div>
  );
}
