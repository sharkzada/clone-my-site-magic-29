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
          "Passo a passo para usar a ValidDoc: criar conta, solicitar atestado, pagar via Pix, baixar o PDF e indicar amigos.",
      },
      { property: "og:title", content: "Guia de uso — como usar a plataforma | ValidDoc" },
      {
        property: "og:description",
        content: "Passo a passo completo para usar a ValidDoc: conta, atestado, pagamento Pix e indicação de amigos.",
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
    titulo: "2. Solicite o atestado",
    texto:
      "Você pode pedir pelo formulário expresso (botão \"Solicitar atestado\") ou pelo chat: toque em \"Fazer meu atestado!\" e o robô faz as perguntas uma por uma. Também dá para pedir um atestado personalizado com a logo da empresa.",
  },
  {
    icon: MessageSquareText,
    titulo: "3. Acompanhe pelo chat",
    texto:
      "Na aba \"Solicitar atestado\" você conversa com o operador responsável pelo seu pedido. Se precisar de ajuda com outra coisa, use a aba \"Suporte\". Assim que você pedir, um atendente assume a conversa.",
  },
  {
    icon: CreditCard,
    titulo: "4. Pague pelo Pix",
    texto:
      "Na tela de pagamento aparece o QR code e o código Pix copia e cola com o valor do pedido. Toque em \"Copiar\", cole no app do seu banco e conclua. A liberação é automática quando o pagamento confirma.",
  },
  {
    icon: Download,
    titulo: "5. Receba e baixe o PDF",
    texto:
      "Depois do pagamento, o atestado assinado digitalmente entra no seu histórico. Em \"Minha conta\" → aba \"Histórico de atestados\", toque em \"Ver / baixar atestado\" para baixar o PDF válido.",
  },
  {
    icon: Wallet,
    titulo: "6. Indique e ganhe (opcional)",
    texto:
      "Na aba \"Área do afiliado\" copie seu link e envie para amigos. Cada indicação que fechar um pedido credita R$ 5,00 no seu saldo. Quando atingir R$ 15,00, você pode pedir o saque via Pix em \"Saques\".",
  },
];

const duvidasRapidas = [
  {
    p: "Preciso criar conta com e-mail e senha?",
    r: "Não. A conta é criada com o Google, em um toque, e serve tanto para pedir atestados quanto para acompanhar o histórico e o saldo de indicações.",
  },
  {
    p: "Onde vejo os atestados que já pedi?",
    r: "Em \"Minha conta\", na aba \"Histórico de atestados\". Ali você acompanha o status de cada pedido e baixa o PDF dos que já estão pagos.",
  },
  {
    p: "E se eu tiver uma dúvida durante o pedido?",
    r: "Use o chat. A aba \"Solicitar atestado\" é para conversar sobre o pedido em andamento; a aba \"Suporte\" é para qualquer outra questão. Um atendente assume quando você pede.",
  },
  {
    p: "Quanto custa?",
    r: "O valor depende do número de dias do atestado e aparece antes do pagamento. O preço final é único: cobre a teleconsulta, a emissão e a entrega do documento.",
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
            Do primeiro acesso até o PDF assinado no seu celular. Siga as etapas abaixo — o caminho inteiro
            leva poucos minutos.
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
              <li>• Guarde seu histórico: todo atestado pago fica salvo na sua conta, sempre disponível para baixar.</li>
              <li>• O documento é emitido por médico com CRM ativo e tem validade em todo o Brasil.</li>
              <li>• Se algo der errado no pagamento, fale pelo chat na aba "Suporte" — o pedido não se perde.</li>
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
