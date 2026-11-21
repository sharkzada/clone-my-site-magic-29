import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  ShieldCheck,
  Lock,
  Handshake,
  RotateCcw,
  Globe,
  UserRoundCheck,
  Mail,
  ShieldHalf,
  CheckCircle2,
  Clock,
  FileText,
  CreditCard,
  MailOpen,
  ArrowRight,
  Star,
  ChevronDown,
  ArrowUp,
  Clock3,
} from "lucide-react";

import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { ComunicadoModal } from "@/components/site/ComunicadoModal";
import doctorMain from "@/assets/doctor-main.jpg";
import doctorSmall1 from "@/assets/doctor-small-1.jpg";
import doctorSmall2 from "@/assets/doctor-small-2.jpg";
import ilustracao from "@/assets/sem-burocracia-ilustracao.png";
import wppIcon from "@/assets/wpp-icon.png.asset.json";
import {
  formatarTotal,
  linkWhatsapp,
  useAvaliacoes,
  useSiteConfig,
} from "@/lib/site-config";
import { abrirMenuAtendimentoWpp } from "@/lib/menu-atendimento-wpp";


export const Route = createFileRoute("/")({
  validateSearch: (s: Record<string, unknown>): { ref?: string | undefined } => {
    const r = s["ref"];
    return { ref: typeof r === "string" && /^[A-Za-z0-9]{4,12}$/.test(r) ? r.toUpperCase() : undefined };
  },
  // Quem chega por link de indicação cai direto na tela de convite dedicada.
  beforeLoad: ({ search }) => {
    if (search.ref) throw redirect({ to: "/convite", search: { ref: search.ref } });
  },
  head: () => ({
    meta: [
      { title: "Atendimento Médico Online | Cuidado e Bem-estar | Clicou Consulta" },
      {
        name: "description",
        content:
          "Telemedicina com profissionais de CRM ativo. Avaliamos cada caso com cuidado e orientamos o que for clinicamente indicado para o seu bem-estar.",
      },
      {
        property: "og:title",
        content: "Atendimento Médico Online | Cuidado e Bem-estar | Clicou Consulta",
      },
      {
        property: "og:description",
        content:
          "Telemedicina com profissionais de CRM ativo. Avaliamos cada caso com cuidado e orientamos o que for clinicamente indicado para o seu bem-estar.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://validqrcode.online/" },
      { property: "og:image", content: "https://validqrcode.online/icon-512.png" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://validqrcode.online/icon-512.png" },
    ],
    links: [{ rel: "canonical", href: "https://validqrcode.online/" }],
  }),
  component: Home,
});

/* ---------------- data ---------------- */

const compromissos = [
  {
    icon: ShieldCheck,
    title: "Cuidado com respaldo profissional",
    text: "Atendimento conduzido por médico com CRM ativo, alinhado à Resolução CFM nº 2.314/2022. Cada caso é avaliado de forma individual.",
  },
  {
    icon: Lock,
    title: "Privacidade garantida",
    text: "Seus dados de saúde são tratados com criptografia e sigilo médico, conforme a LGPD (Lei 13.709/2018).",
  },
  {
    icon: Handshake,
    title: "Transparência no atendimento",
    text: "Você vê o valor da consulta antes de confirmar. Sem surpresas: o foco é a avaliação clínica e o acompanhamento do seu caso.",
  },
  {
    icon: RotateCcw,
    title: "Suporte depois do atendimento",
    text: "Nossa equipe permanece disponível para esclarecimentos. O bem-estar do paciente continua sendo a prioridade após a consulta.",
  },
];

const etapas = [
  {
    icon: FileText,
    title: "Conte seu caso",
    text: "Informe seus dados e responda à anamnese digital. Tudo com criptografia e sigilo médico.",
  },
  {
    icon: CreditCard,
    title: "Confirme a consulta",
    text: "Pagamento seguro via Pix, referente ao atendimento clínico — sem cobranças escondidas.",
  },
  {
    icon: MailOpen,
    title: "Receba a orientação",
    text: "Um médico com CRM ativo analisa o seu quadro e retorna com a conduta adequada ao seu caso.",
  },
];

const diferenciais = [
  { icon: Globe, title: "100% digital", text: "Do primeiro contato ao retorno clínico, tudo pelo celular ou computador, sem deslocamento." },
  { icon: UserRoundCheck, title: "Médicos com CRM", text: "Profissionais registrados nos conselhos regionais de medicina, verificáveis publicamente." },
  { icon: Mail, title: "Retorno organizado", text: "Você recebe o retorno do atendimento de forma clara, no canal combinado com a equipe." },
  { icon: ShieldHalf, title: "Dados protegidos", text: "Informações tratadas com criptografia e sigilo médico, conforme a LGPD." },
  { icon: CheckCircle2, title: "Olhar individual", text: "Cada paciente é único: a conduta segue o que a avaliação indicar para aquele momento." },
  { icon: Clock, title: "Fluxo objetivo", text: "Anamnese estruturada e atendimento direto. Menos burocracia, mais cuidado." },
];

const avaliacoesPadrao = [
  { nome: "Fernanda Oliveira", tempo: "2 semanas atrás", texto: "Excelente atendimento. Fui ouvida com atenção e o retorno veio rápido. Tudo muito profissional." },
  { nome: "Carlos Eduardo Santos", tempo: "1 semana atrás", texto: "Estava mal e não conseguia sair de casa. Fiz a consulta pelo celular e me senti bem orientado." },
  { nome: "Juliana Mendes", tempo: "3 semanas atrás", texto: "Precisei de ajuda com urgência. Processo simples, Pix e retorno da equipe em pouco tempo." },
  { nome: "Rafael Almeida", tempo: "1 mês atrás", texto: "No começo fiquei na dúvida, mas o atendimento foi sério e o acompanhamento resolveu." },
  { nome: "Patrícia Souza", tempo: "2 meses atrás", texto: "Melhor experiência de telemedicina que já tive. Médico com CRM e cuidado de verdade." },
  { nome: "Bruno Carvalho", tempo: "3 semanas atrás", texto: "Gostei bastante. Poderia ter mais formas de pagamento, mas o Pix foi rápido." },
  { nome: "Aline Ferreira", tempo: "1 semana atrás", texto: "Meu filho não estava bem e eu precisava de orientação. O atendimento foi ágil e humano." },
  { nome: "Marcos Vinícius", tempo: "1 mês atrás", texto: "Atendimento nota 10. Contei meu caso, confirmei a consulta e recebi a orientação completa." },
];

const faq = [
  { q: "O atendimento online tem respaldo profissional?", a: "Sim. A consulta é feita por médico com CRM ativo, conforme a Resolução CFM nº 2.314/2022 e a Lei 13.989/2020, para condições compatíveis com telemedicina." },
  { q: "Toda consulta gera o mesmo tipo de retorno?", a: "Não. Cada paciente é avaliado individualmente. Conforme o quadro, a conduta pode incluir orientação, acompanhamento ou, quando clinicamente indicado, documentação médica (como justificativa de afastamento, receita ou pedido de exame)." },
  { q: "Em quanto tempo recebo o retorno?", a: "Na maioria dos casos, o retorno chega em poucos minutos após a confirmação do atendimento, podendo variar conforme a demanda da equipe." },
  { q: "O que está incluso no valor?", a: "O valor cobre a consulta de telemedicina e o acompanhamento do seu caso. O preço final aparece antes da confirmação." },
  { q: "Quais dados preciso informar?", a: "Nome completo, CPF, data de nascimento, e-mail, telefone e as respostas da anamnese sobre como você está se sentindo." },
  { q: "Como funciona a avaliação à distância?", a: "Você responde a uma anamnese estruturada. Um médico analisa as informações e define a melhor conduta. Se o caso exigir avaliação presencial, orientamos esse caminho." },
  { q: "Posso usar o serviço só para “comprar documento”?", a: "Não. Somos profissionais da saúde: o foco é o atendimento e o bem-estar. Qualquer documentação só ocorre quando o quadro clínico do paciente indica essa necessidade." },
  { q: "E se eu precisar de receita ou exame?", a: "Quando a avaliação apontar essa necessidade, a equipe orienta e facilita a emissão do que for adequado ao seu caso — sempre com critério médico." },
  { q: "Serve para justificar falta no trabalho ou na escola?", a: "Quando houver indicação clínica de afastamento ou comparecimento, o retorno do atendimento pode incluir a documentação correspondente, conforme a avaliação." },
  { q: "Substitui emergência presencial?", a: "Não. Em dor intensa, falta de ar, sangramento ou risco imediato, procure pronto-socorro ou SAMU 192." },
];



function Stars({ className = "size-3.5" }: { className?: string }) {
  return (
    <span className="flex gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star key={i} className={`${className} fill-gold text-gold`} />
      ))}
    </span>
  );
}

function Avatar({ name, className = "" }: { name: string; className?: string }) {
  const initials = name
    .split(" ")
    .slice(0, 2)
    .map((n) => n[0])
    .join("");
  return (
    <span
      className={`flex items-center justify-center rounded-full bg-primary/15 text-[11px] font-bold text-primary ring-2 ring-background ${className}`}
    >
      {initials}
    </span>
  );
}

function useCountUp(target: number, decimals = 0) {
  const ref = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        io.disconnect();
        const start = performance.now();
        const dur = 1600;
        const tick = (now: number) => {
          const p = Math.min(1, (now - start) / dur);
          setValue(target * (1 - Math.pow(1 - p, 3)));
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [target]);
  const formatted =
    decimals > 0
      ? value.toFixed(decimals)
      : Math.round(value).toLocaleString("en-US");
  return { ref, formatted };
}

function Stat({
  target,
  decimals = 0,
  suffix = "",
  label,
  sub,
}: {
  target: number;
  decimals?: number;
  suffix?: string;
  label: string;
  sub: string;
}) {
  const { ref, formatted } = useCountUp(target, decimals);
  return (
    <div ref={ref} className="px-2 py-2 md:px-8">
      <div className="text-[42px] font-bold leading-none tracking-tight">
        {formatted}
        {suffix}
      </div>
      <div className="mt-4 text-[15px] font-medium">{label}</div>
      <div className="mt-1 text-sm text-deep-foreground/55">{sub}</div>
    </div>
  );
}

/* ---------------- page ---------------- */

function Home() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [showTop, setShowTop] = useState(false);
  const config = useSiteConfig();
  const avaliacoes = useAvaliacoes(avaliacoesPadrao);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 700);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <ComunicadoModal config={config} />
      <Header />

      {/* HERO */}
      <section className="bg-deep pb-24 pt-[86px] text-deep-foreground">
        <div className="mx-auto max-w-[1200px] px-6 pt-24">
          <div className="grid items-center gap-14 lg:grid-cols-[1fr_460px]">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-deep-foreground/8 px-4 py-2 text-[13px] ring-1 ring-deep-foreground/12">
                <Clock3 className="size-3.5 text-gold" />
                Atendimento 24h, todos os dias
              </span>

              <h1 className="mt-8 text-[46px] font-bold leading-[1.12] tracking-tight sm:text-[56px]">
                Atendimento
                <br />
                médico online
                <br />
                <span className="text-gold">que cuida</span>
                <br />
                <span className="text-gold">do seu bem-estar.</span>
              </h1>

              <p className="mt-7 max-w-[520px] text-[17px] leading-relaxed text-deep-foreground/75">
                Nós, profissionais da área da saúde, priorizamos seu bem-estar e facilitamos a
                orientação clínica de cada caso — com retorno ágil após a avaliação, conforme a
                Resolução CFM nº 2.314/2022.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-8">
                <div>
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => abrirMenuAtendimentoWpp()}
                      className="inline-flex items-center gap-2 rounded-lg bg-primary px-7 py-4 text-[16px] font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                    >
                      Iniciar atendimento <ArrowRight className="size-4" />
                    </button>
                    <Link
                      to="/auth"
                      className="inline-flex items-center gap-2 rounded-lg border border-deep-foreground/30 bg-deep-foreground/5 px-7 py-4 text-[16px] font-semibold text-deep-foreground transition-opacity hover:opacity-90"
                    >
                      Criar conta grátis
                    </Link>
                  </div>
                  <p className="mt-3 text-[13px] text-deep-foreground/60">
                    Consulta online · CRM ativo ·{" "}
                    <Link to="/afiliados" className="underline decoration-gold/60 underline-offset-2">
                      indique e ganhe
                    </Link>
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex -space-x-2">
                    {["Ana Lima", "Bruno Reis", "Caio Melo", "Duda Sá"].map((n) => (
                      <Avatar key={n} name={n} className="size-8 ring-deep" />
                    ))}
                  </div>
                  <div>
                    <Stars />
                    <p className="mt-1 text-[13px] text-deep-foreground/70">
                      {formatarTotal(config.avaliacoes_total)}+ avaliações no Google
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="relative">
              <img
                src={doctorMain}
                alt="Médica profissional com estetoscópio em atendimento por telemedicina"
                width={460}
                height={380}
                className="w-full rounded-2xl object-cover shadow-2xl"
              />
              <div className="absolute -right-3 -top-4 flex items-center gap-2 rounded-xl bg-deep px-3 py-2 text-[13px] shadow-lg ring-1 ring-deep-foreground/12">
                <UserRoundCheck className="size-4 text-primary" />
                CRM ativo
                <img
                  src={doctorSmall1}
                  alt=""
                  loading="lazy"
                  width={56}
                  height={56}
                  className="ml-1 size-11 rounded-full object-cover ring-2 ring-primary"
                />
              </div>
              <img
                src={doctorSmall2}
                alt=""
                loading="lazy"
                width={72}
                height={72}
                className="absolute -left-5 bottom-14 size-16 rounded-full object-cover ring-2 ring-primary"
              />
              <div className="absolute -bottom-4 right-6 flex items-center gap-2 rounded-xl bg-deep px-4 py-2.5 text-[13px] shadow-lg ring-1 ring-deep-foreground/12">
                <ShieldCheck className="size-4 text-gold" />
                CFM 2.314/2022
              </div>
            </div>
          </div>

          <p className="mx-auto mt-24 max-w-[680px] text-center text-[13px] leading-relaxed text-deep-foreground/45">
            Telemedicina para condições de baixa complexidade (CFM nº 2.314/2022 e Lei 13.989/2020).
            Cada caso é único: a conduta — orientação, acompanhamento ou documentação quando
            indicada — depende da avaliação clínica. Não substitui emergência presencial.
          </p>
        </div>
      </section>

      {/* COMPROMISSOS */}
      <section className="bg-surface py-24">
        <div className="mx-auto max-w-[1200px] px-6">
          <h2 className="text-[40px] font-bold tracking-tight">Compromissos com você</h2>
          <p className="mt-3 max-w-xl text-[16px] text-muted-foreground">
            Quatro pilares do nosso cuidado: ética, privacidade, transparência e acompanhamento.
          </p>

          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {compromissos.map((c) => (
              <div key={c.title} className="rounded-xl border border-border bg-card p-7">
                <div className="flex gap-5">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-mint">
                    <c.icon className="size-5 text-primary" />
                  </span>
                  <div>
                    <h3 className="text-[17px] font-semibold">{c.title}</h3>
                    <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{c.text}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-14 text-center">
            <button
              type="button"
              onClick={() => abrirMenuAtendimentoWpp()}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-7 py-4 text-[16px] font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              Iniciar atendimento <ArrowRight className="size-4" />
            </button>
            <p className="mx-auto mt-4 max-w-[360px] text-[14px] text-muted-foreground">
              Avaliação por médico com CRM ativo, com foco no seu bem-estar.
            </p>
          </div>
        </div>
      </section>

      {/* SEM BUROCRACIA */}
      <section className="relative overflow-hidden bg-mint py-16">
        <svg className="absolute left-1/3 top-0 h-8 w-64 text-primary" viewBox="0 0 200 20" fill="none" aria-hidden="true">
          <path d="M0 4c8 0 8 12 16 12s8-12 16-12 8 12 16 12 8-12 16-12 8 12 16 12 8-12 16-12 8 12 16 12 8-12 16-12 8 12 16 12 8-12 16-12 8 12 16 12" stroke="currentColor" strokeWidth="8" />
        </svg>
        <div className="mx-auto grid max-w-[1200px] items-center gap-8 px-6 md:grid-cols-2">
          <img
            src={ilustracao}
            alt="Médica em atendimento digital pelo celular — cuidado 100% online"
            loading="lazy"
            width={1024}
            height={768}
            className="mx-auto w-full max-w-[460px]"
          />
          <div className="text-mint-foreground md:text-right">
            <h2 className="text-[52px] font-extrabold leading-none tracking-tight sm:text-[64px]">
              Sem Burocracia
            </h2>
            <p className="mt-3 text-[30px] font-medium leading-tight sm:text-[38px]">
              Atendimento 100% Digital
            </p>
          </div>
        </div>
        <svg className="absolute -bottom-1 right-1/4 h-8 w-96 text-primary" viewBox="0 0 400 20" fill="none" aria-hidden="true">
          <path d="M0 16c10 0 10-12 20-12s10 12 20 12 10-12 20-12 10 12 20 12 10-12 20-12 10 12 20 12 10-12 20-12 10 12 20 12 10-12 20-12 10 12 20 12 10-12 20-12 10 12 20 12 10-12 20-12 10 12 20 12 10-12 20-12 10 12 20 12 10-12 20-12 10 12 20 12 10-12 20-12 10 12 20 12" stroke="currentColor" strokeWidth="8" />
        </svg>
      </section>

      {/* COMO FUNCIONA */}
      <section id="como-funciona" className="bg-surface py-24">
        <div className="mx-auto max-w-[1200px] px-6">
          <h2 className="text-[40px] font-bold tracking-tight">Como funciona o atendimento</h2>
          <p className="mt-3 text-[16px] text-muted-foreground">
            Três etapas para ser atendido com cuidado, sem sair de casa.
          </p>

          <div className="mt-16 grid gap-6 md:grid-cols-3">
            {etapas.map((e, i) => (
              <div key={e.title} className="relative rounded-xl border border-border bg-card p-7 pt-10">
                <span className="absolute -top-5 left-1/2 flex size-10 -translate-x-1/2 items-center justify-center rounded-full bg-deep text-[15px] font-semibold text-deep-foreground">
                  {i + 1}
                </span>
                <div className="flex items-center gap-3">
                  <span className="flex size-9 items-center justify-center rounded-lg bg-mint">
                    <e.icon className="size-4.5 text-primary" />
                  </span>
                  <h3 className="text-[17px] font-semibold">{e.title}</h3>
                </div>
                <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">{e.text}</p>
              </div>
            ))}
          </div>

          <div className="mt-12 text-center">
            <button
              type="button"
              onClick={() => abrirMenuAtendimentoWpp()}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-7 py-4 text-[16px] font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              Começar <ArrowRight className="size-4" />
            </button>
          </div>
        </div>
      </section>

      {/* EQUIPE STRIP */}
      <section className="bg-mint py-8">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-6 px-6 text-mint-foreground">
          <div className="flex items-center gap-4">
            <div className="flex -space-x-2">
              {["Marina Reis", "João Paulo", "Sofia Nunes", "Lucas Dias", "Elisa Prado"].map((n) => (
                <Avatar key={n} name={n} className="size-9 bg-primary/20 ring-mint" />
              ))}
              <span className="flex size-9 items-center justify-center rounded-full bg-deep text-[11px] font-semibold text-deep-foreground ring-2 ring-mint">
                +12
              </span>
            </div>
            <div>
              <p className="text-[15px] font-semibold">Equipe médica com CRM ativo e verificável</p>
              <p className="text-[14px] text-mint-foreground/70">
                Profissionais registrados nos conselhos regionais de medicina de todo o Brasil.
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            <span className="inline-flex items-center gap-2 rounded-md bg-background px-3 py-2 text-[13px]">
              <ShieldCheck className="size-3.5 text-primary" /> CFM 2.314/2022
            </span>
            <span className="inline-flex items-center gap-2 rounded-md bg-background px-3 py-2 text-[13px]">
              <Lock className="size-3.5 text-primary" /> LGPD
            </span>
          </div>
        </div>
      </section>

      {/* DIFERENCIAIS */}
      <section id="diferenciais" className="bg-surface py-24">
        <div className="mx-auto max-w-[1200px] px-6">
          <h2 className="text-[40px] font-bold tracking-tight">Por que nos escolher</h2>
          <p className="mt-3 max-w-xl text-[16px] text-muted-foreground">
            Seis pontos da nossa telemedicina: cuidado clínico, ética profissional e atenção ao que
            cada paciente realmente precisa.
          </p>

          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {diferenciais.map((d) => (
              <div key={d.title} className="rounded-xl border border-border bg-card p-7">
                <div className="flex items-center gap-3">
                  <span className="flex size-9 items-center justify-center rounded-lg bg-mint">
                    <d.icon className="size-4.5 text-primary" />
                  </span>
                  <h3 className="text-[17px] font-semibold">{d.title}</h3>
                </div>
                <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">{d.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* NÚMEROS */}
      <section className="bg-deep py-24 text-deep-foreground">
        <div className="mx-auto max-w-[1200px] px-6">
          <p className="text-[14px] font-medium text-gold">Operação 2026</p>
          <h2 className="mt-3 text-[38px] font-bold tracking-tight">
            Números consolidados da plataforma
          </h2>

          <div className="mt-12 grid divide-y divide-deep-foreground/12 border-y border-deep-foreground/12 md:grid-cols-4 md:divide-x md:divide-y-0">
            <Stat target={7625} suffix="+" label="Atendimentos" sub="em 2026" />
            <Stat target={config.avaliacoes_nota} decimals={1} suffix="/5" label="Nota dos pacientes" sub="no Google" />
            <Stat target={3} suffix=" min" label="Tempo médio" sub="de retorno" />
            <Stat target={627} suffix="+" label="Avaliações" sub="verificadas" />
          </div>

          <p className="mt-8 max-w-xl text-[13px] leading-relaxed text-deep-foreground/45">
            Dados atualizados a partir da operação de atendimento e do painel público de avaliações
            no Google.
          </p>
        </div>
      </section>

      {/* AVALIAÇÕES */}
      <section id="opinioes" className="overflow-hidden bg-surface py-24">
        <div className="mx-auto max-w-[1200px] px-6">
          <div className="flex items-center gap-3">
            <span className="text-[22px] font-bold text-primary">G</span>
            <h2 className="text-[26px] font-semibold tracking-tight">Avaliações</h2>
          </div>
          <div className="mt-3 flex items-center gap-3">
            <span className="text-[22px] font-bold">
              {config.avaliacoes_nota.toFixed(1)}
            </span>
            <Stars className="size-4" />
            <span className="text-[15px] text-muted-foreground">
              {formatarTotal(config.avaliacoes_total)} avaliações verificadas no Google
            </span>
          </div>
        </div>

        <div className="mt-12 flex w-max marquee-track gap-6 px-6">
          {[...avaliacoes, ...avaliacoes].map((a, i) => (
            <article
              key={i}
              className="flex w-[330px] shrink-0 flex-col rounded-xl border border-border bg-card p-6"
            >
              <div className="flex items-center gap-3">
                <Avatar name={a.nome} className="size-9" />
                <div>
                  <p className="text-[15px] font-semibold">{a.nome}</p>
                  <div className="mt-0.5 flex items-center gap-2">
                    <Stars className="size-3" />
                    <span className="text-[12px] text-muted-foreground">{a.tempo}</span>
                  </div>
                </div>
              </div>
              <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">{a.texto}</p>
              <span className="mt-5 self-end text-[13px] font-bold text-muted-foreground/60">G</span>
            </article>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="duvidas" className="bg-surface pb-24">
        <div className="mx-auto max-w-[820px] px-6">
          <h2 className="text-[40px] font-bold tracking-tight">Dúvidas frequentes</h2>

          <div className="mt-10 divide-y divide-border border-y border-border">
            {faq.map((f, i) => (
              <div key={f.q}>
                <button
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="flex w-full items-center justify-between gap-4 py-5 text-left"
                  aria-expanded={openFaq === i}
                >
                  <span className="text-[16px]">{f.q}</span>
                  <ChevronDown
                    className={`size-4 shrink-0 text-muted-foreground transition-transform ${
                      openFaq === i ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {openFaq === i && (
                  <p className="-mt-1 pb-5 pr-8 text-[15px] leading-relaxed text-muted-foreground">
                    {f.a}
                  </p>
                )}
              </div>
            ))}
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-between gap-6 rounded-xl bg-mint px-8 py-8">
            <p className="text-[17px] font-medium text-mint-foreground">
              Pronto para cuidar da sua saúde?
            </p>
            <button
              type="button"
              onClick={() => abrirMenuAtendimentoWpp()}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3.5 text-[16px] font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              Iniciar atendimento <ArrowRight className="size-4" />
            </button>
          </div>
        </div>
      </section>

      <Footer />

      {showTop && (
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Voltar ao topo"
          className="fixed bottom-6 left-6 z-40 flex size-11 items-center justify-center rounded-full bg-deep text-deep-foreground shadow-lg"
        >
          <ArrowUp className="size-5" />
        </button>
      )}
    </div>
  );
}

