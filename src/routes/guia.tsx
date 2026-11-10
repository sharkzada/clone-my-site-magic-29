import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BookOpenCheck,
  CreditCard,
  Download,
  FileText,
  LifeBuoy,
  MessageSquareText,
  ShieldCheck,
  UserRoundPlus,
  Wallet,
} from "lucide-react";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";

export const Route = createFileRoute("/guia")({
  head: () => ({
    meta: [
      { title: "Guia de uso — como usar a plataforma | ValidDoc" },
      {
        name: "description",
        content:
          "Passo a passo para usar a ValidDoc: criar conta, iniciar atendimento, acompanhar pelo chat e receber o retorno clínico.",
      },
      { property: "og:title", content: "Guia de uso — como usar a plataforma | ValidDoc" },
      {
        property: "og:description",
        content:
          "Passo a passo para usar a ValidDoc: conta, atendimento online, Pix e acompanhamento do seu caso.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://validqrcode.online/guia" },
      { property: "og:image", content: "https://validqrcode.online/icon-512.png" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://validqrcode.online/icon-512.png" },
    ],
    links: [{ rel: "canonical", href: "https://validqrcode.online/guia" }],
  }),
  component: Guia,
});

const passos = [
  {
    icon: UserRoundPlus,
    titulo: "1. Crie sua conta (ou entre)",
    texto:
      "Na tela de entrada, toque em \"Continuar com Google\". Não precisa de e-mail nem senha: se você nunca usou a plataforma, sua conta é criada na hora com a sua conta do Google.",
  },
  {
    icon: FileText,
    titulo: "2. Inicie o atendimento",
    texto:
      "Use o botão \"Iniciar atendimento\" ou o chat na sua conta. Conte como está se sentindo; a equipe analisa o seu caso. Quando houver indicação clínica, o retorno pode incluir a documentação adequada.",
  },
  {
    icon: MessageSquareText,
    titulo: "3. Acompanhe pelo chat",
    texto:
      "No chat você fala com a equipe sobre o seu atendimento. Se precisar de outra ajuda, use a aba \"Suporte\". Um atendente assume quando você pede.",
  },
  {
    icon: CreditCard,
    titulo: "4. Confirme a consulta via Pix",
    texto:
      "Na tela de pagamento aparecem o QR code e o Pix copia e cola com o valor da consulta. Toque em \"Copiar\", cole no app do banco e conclua. A liberação segue quando o pagamento confirma.",
  },
  {
    icon: Download,
    titulo: "5. Receba o retorno do atendimento",
    texto:
      "Após a confirmação, o retorno clínico fica disponível na sua conta. Em \"Minha conta\" você acompanha o histórico e baixa o que for liberado para o seu caso.",
  },
  {
    icon: Wallet,
    titulo: "6. Indique e ganhe (opcional)",
    texto:
      "Na aba \"Área do afiliado\" copie seu link e envie para amigos. Cada indicação que concluir um atendimento credita R$ 5,00 no seu saldo. A partir de R$ 15,00 você pode pedir o saque via Pix em \"Saques\".",
  },
];

const duvidasRapidas = [
  {
    p: "Preciso criar conta com e-mail e senha?",
    r: "Não. A conta é criada com o Google, em um toque, e serve para iniciar o atendimento, acompanhar o histórico e o saldo de indicações.",
  },
  {
    p: "Onde vejo meus atendimentos?",
    r: "Em \"Minha conta\", na aba de histórico. Ali você acompanha o status de cada caso e acessa o retorno liberado.",
  },
  {
    p: "E se eu tiver uma dúvida durante o atendimento?",
    r: "Use o chat. A aba de solicitação é para o caso em andamento; a aba \"Suporte\" é para qualquer outra questão. Um atendente assume quando você pede.",
  },
  {
    p: "Quanto custa?",
    r: "O valor refere-se à consulta de telemedicina e aparece antes da confirmação. O preço final é transparente, sem surpresas.",
  },
];

function Guia() {
  return (
    <div className="min-h-screen bg-background">
      <Header />

      <section className="bg-deep pb-16 pt-[86px] text-deep-foreground">
        <div className="mx-auto max-w-[860px] px-6 pt-16 text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-deep-foreground/8 px-4 py-2 text-[13px] ring-1 ring-deep-foreground/12">
            <BookOpenCheck className="size-3.5 text-gold" />
            Guia de uso da plataforma
          </span>
          <h1 className="mt-6 text-[38px] font-bold leading-tight tracking-tight sm:text-[46px]">
            Como usar a ValidDoc, passo a passo
          </h1>
          <p className="mx-auto mt-5 max-w-[560px] text-[16px] leading-relaxed text-deep-foreground/70">
            Do primeiro acesso ao retorno do atendimento no seu celular. Siga as etapas abaixo — o
            caminho é simples e rápido.
          </p>
          <Link
            to="/solicitar-atestado"
            className="mt-8 inline-flex items-center gap-2 rounded-lg bg-primary px-7 py-4 text-[16px] font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            Começar agora <ArrowRight className="size-4" />
          </Link>
        </div>
      </section>

      <section className="bg-surface py-20">
        <div className="mx-auto max-w-[860px] px-6">
          <div className="space-y-5">
            {passos.map((p) => (
              <div key={p.titulo} className="flex gap-5 rounded-xl border border-border bg-card p-6">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-mint">
                  <p.icon className="size-5 text-primary" />
                </span>
                <div>
                  <h2 className="text-[18px] font-semibold">{p.titulo}</h2>
                  <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{p.texto}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-12 rounded-xl border border-border bg-mint/40 p-6">
            <div className="flex items-center gap-3">
              <ShieldCheck className="size-5 text-primary" />
              <h2 className="text-[17px] font-semibold">Vale lembrar</h2>
            </div>
            <ul className="mt-3 space-y-2 text-[15px] leading-relaxed text-muted-foreground">
              <li>• Guarde seu histórico: o retorno dos seus atendimentos fica salvo na conta.</li>
              <li>• O atendimento é feito por médico com CRM ativo, com foco no seu bem-estar.</li>
              <li>• Se algo der errado no pagamento, fale pelo chat na aba "Suporte" — o caso não se perde.</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="bg-background py-20">
        <div className="mx-auto max-w-[860px] px-6">
          <h2 className="text-[32px] font-bold tracking-tight">Dúvidas rápidas</h2>
          <div className="mt-8 space-y-4">
            {duvidasRapidas.map((d) => (
              <div key={d.p} className="rounded-xl border border-border bg-card p-5">
                <p className="font-semibold">{d.p}</p>
                <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{d.r}</p>
              </div>
            ))}
          </div>

          <div className="mt-12 rounded-xl border border-border bg-surface p-6 text-center">
            <LifeBuoy className="mx-auto size-8 text-primary" />
            <h2 className="mt-3 text-[18px] font-semibold">Ainda tem dúvidas?</h2>
            <p className="mx-auto mt-2 max-w-[420px] text-[15px] text-muted-foreground">
              Fale com a gente pelo chat na aba "Suporte" ou pelos contatos no rodapé da página.
            </p>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
