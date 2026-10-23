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
      { title: "Atestado Médico Online com CRM Ativo em Minutos | ValidDoc" },
      {
        name: "description",
        content:
          "Atestado médico online válido em todo o Brasil, emitido por médico com CRM ativo. Pague via Pix e receba o PDF assinado por e-mail em minutos.",
      },
      {
        property: "og:title",
        content: "Atestado Médico Online com CRM Ativo em Minutos | ValidDoc",
      },
      {
        property: "og:description",
        content:
          "Atestado médico online válido em todo o Brasil, emitido por médico com CRM ativo. Pague via Pix e receba o PDF assinado por e-mail em minutos.",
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
    title: "Validade legal completa",
    text: "Atestado emitido por médico com CRM ativo, em conformidade com a Resolução CFM nº 2.314/2022. Válido para trabalho, escola, piscina e comparecimento em todo o Brasil.",
  },
  {
    icon: Lock,
    title: "Privacidade garantida",
    text: "Seus dados de saúde são tratados com criptografia e sigilo médico, conforme exigido pela LGPD (Lei 13.709/2018).",
  },
  {
    icon: Handshake,
    title: "Sem custos ocultos",
    text: "Valor único e transparente: cobre teleconsulta, emissão e entrega do documento. O preço final aparece antes do pagamento.",
  },
  {
    icon: RotateCcw,
    title: "Validação após a entrega",
    text: "Cada atestado passa por validação antes do envio. Suporte 24h disponível para qualquer questionamento posterior.",
  },
];

const etapas = [
  {
    icon: FileText,
    title: "Preencha o formulário",
    text: "Informe seus dados pessoais e responda à anamnese digital. Todas as informações são protegidas por criptografia.",
  },
  {
    icon: CreditCard,
    title: "Pague via Pix",
    text: "Pagamento seguro, instantâneo e sem cobranças adicionais.",
  },
  {
    icon: MailOpen,
    title: "Receba por e-mail",
    text: "O atestado é assinado digitalmente por médico com CRM ativo e enviado em PDF para o e-mail informado.",
  },
];

const diferenciais = [
  { icon: Globe, title: "100% digital", text: "O processo inteiro acontece pelo computador ou celular, sem deslocamento." },
  { icon: UserRoundCheck, title: "Médicos com CRM", text: "Profissionais registrados nos conselhos regionais de medicina, verificáveis publicamente." },
  { icon: Mail, title: "Entrega por e-mail", text: "Documento em PDF enviado automaticamente após confirmação do pagamento." },
  { icon: ShieldHalf, title: "Dados protegidos", text: "Informações tratadas com criptografia e sigilo médico, conforme exigido pela LGPD." },
  { icon: CheckCircle2, title: "Validade nacional", text: "Aceito por empresas, escolas e instituições em todo o território brasileiro." },
  { icon: Clock, title: "Processo objetivo", text: "Anamnese estruturada e fluxo simplificado. Sem burocracia desnecessária." },
];

const avaliacoesPadrao = [
  { nome: "Fernanda Oliveira", tempo: "2 semanas atrás", texto: "Excelente serviço. Recebi meu atestado rapidamente por e-mail. Tudo muito profissional e organizado. Recomendo." },
  { nome: "Carlos Eduardo Santos", tempo: "1 semana atrás", texto: "Muito prático. Estava doente e não conseguia sair de casa. Fiz tudo pelo celular e o documento chegou rápido." },
  { nome: "Juliana Mendes", tempo: "3 semanas atrás", texto: "Precisava de um atestado urgente. Processo simples, pagamento por Pix e recebi no e-mail em minutos." },
  { nome: "Rafael Almeida", tempo: "1 mês atrás", texto: "Estava desconfiado no início, mas funcionou perfeitamente. O RH da empresa aceitou sem nenhum problema." },
  { nome: "Patrícia Souza", tempo: "2 meses atrás", texto: "Melhor plataforma de telemedicina que já usei. Atendimento rápido e o atestado veio com CRM do médico." },
  { nome: "Bruno Carvalho", tempo: "3 semanas atrás", texto: "Gostei bastante. Único ponto: poderia ter mais opções de pagamento, mas o Pix resolveu rápido." },
  { nome: "Aline Ferreira", tempo: "1 semana atrás", texto: "Estava com meu filho doente e não podia faltar ao trabalho presencialmente. O atestado chegou rapidinho." },
  { nome: "Marcos Vinícius", tempo: "1 mês atrás", texto: "Serviço 5 estrelas. Preenchi o formulário, paguei via Pix e logo recebi o atestado no meu e-mail." },
];

const faq = [
  { q: "Esse tipo de atestado tem validade jurídica?", a: "Sim. O documento é emitido por médico com CRM ativo e assinado digitalmente, conforme a Resolução CFM nº 2.314/2022 e a Lei 13.989/2020, com validade em todo o território nacional." },
  { q: "O atestado para trabalho é aceito pelo empregador?", a: "Sim. Atestados emitidos por telemedicina possuem a mesma validade dos presenciais e devem ser aceitos por empresas, desde que emitidos por profissional habilitado." },
  { q: "Quanto tempo leva para receber o documento?", a: "O tempo médio de entrega é de 3 a 5 minutos após a confirmação do pagamento, podendo variar conforme o volume de atendimentos." },
  { q: "Qual o valor do atestado?", a: "O valor é único e transparente, cobrindo teleconsulta, emissão e entrega do documento. O preço final é exibido antes do pagamento." },
  { q: "Que dados são necessários para o pedido?", a: "Nome completo, CPF, data de nascimento, e-mail, telefone e as respostas da anamnese digital sobre os sintomas." },
  { q: "Como funciona a avaliação médica à distância?", a: "Você responde a uma anamnese estruturada. Um médico analisa as informações e, se o caso for compatível, emite o atestado. Casos que exigem exame presencial são orientados a buscar atendimento." },
  { q: "Qual o período máximo de afastamento coberto?", a: "O período é definido pelo médico conforme o quadro relatado, normalmente de 1 a 3 dias para condições de baixa complexidade." },
  { q: "O atestado escolar é aceito pela faculdade?", a: "Sim. O documento serve para justificar faltas em escolas, faculdades e cursos, conforme regulamento de cada instituição." },
  { q: "Como solicitar atestado de piscina online?", a: "Basta selecionar a finalidade “piscina” no formulário e responder à anamnese. O documento é emitido com a indicação de aptidão." },
  { q: "Como funciona o atestado de comparecimento?", a: "O atestado de comparecimento comprova o horário do atendimento realizado por telemedicina e é enviado junto com o documento em PDF." },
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
                Atestado
                <br />
                médico online,
                <br />
                <span className="text-gold">receba em</span>
                <br />
                <span className="text-gold">até 5 minutos.</span>
              </h1>

              <p className="mt-7 max-w-[500px] text-[17px] leading-relaxed text-deep-foreground/75">
                Você preenche a anamnese e um médico com CRM ativo emite o documento com assinatura
                digital. Validade nacional, conforme a Resolução CFM nº 2.314/2022.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-8">
                <div>
                  <Link
                    to="/solicitar-atestado"
                    className="inline-flex items-center gap-2 rounded-lg bg-primary px-7 py-4 text-[16px] font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                  >
                    Solicitar atestado <ArrowRight className="size-4" />
                  </Link>
                  <p className="mt-3 text-[13px] text-deep-foreground/60">
                    Entrega por e-mail ou WhatsApp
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

          <p className="mx-auto mt-24 max-w-[640px] text-center text-[13px] leading-relaxed text-deep-foreground/45">
            Serviço de telemedicina para condições de baixa complexidade, conforme Resolução CFM nº
            2.314/2022 e Lei 13.989/2020. Não substitui atendimento presencial de emergência.
          </p>
        </div>
      </section>

      {/* COMPROMISSOS */}
      <section className="bg-surface py-24">
        <div className="mx-auto max-w-[1200px] px-6">
          <h2 className="text-[40px] font-bold tracking-tight">Compromissos com você</h2>
          <p className="mt-3 max-w-xl text-[16px] text-muted-foreground">
            Quatro garantias regulatórias e operacionais que estruturam o serviço.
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
            <Link
              to="/solicitar-atestado"
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-7 py-4 text-[16px] font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              Solicitar atestado <ArrowRight className="size-4" />
            </Link>
            <p className="mx-auto mt-4 max-w-[320px] text-[14px] text-muted-foreground">
              Documento assinado digitalmente por médico com CRM ativo.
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
            alt="Médica entregando atestado digital pelo celular — atendimento 100% digital"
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
          <h2 className="text-[40px] font-bold tracking-tight">Como funciona o serviço</h2>
          <p className="mt-3 text-[16px] text-muted-foreground">
            Três etapas para solicitar seu atestado médico online sem sair de casa.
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
            <Link
              to="/solicitar-atestado"
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-7 py-4 text-[16px] font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              Começar <ArrowRight className="size-4" />
            </Link>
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
            Seis pontos que estruturam nossa operação de telemedicina, alinhados à regulamentação e à
            expectativa de quem precisa de um atestado válido.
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
            <Stat target={7625} suffix="+" label="Atestados emitidos" sub="em 2026" />
            <Stat target={config.avaliacoes_nota} decimals={1} suffix="/5" label="Nota dos pacientes" sub="no Google" />
            <Stat target={3} suffix=" min" label="Tempo médio" sub="de entrega" />
            <Stat target={627} suffix="+" label="Avaliações" sub="verificadas" />
          </div>

          <p className="mt-8 max-w-xl text-[13px] leading-relaxed text-deep-foreground/45">
            Dados atualizados em tempo real a partir do sistema de emissão e do painel público de
            avaliações no Google.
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
            <p className="text-[17px] font-medium text-mint-foreground">Pronto para solicitar?</p>
            <Link
              to="/solicitar-atestado"
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3.5 text-[16px] font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              Solicitar atestado <ArrowRight className="size-4" />
            </Link>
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

