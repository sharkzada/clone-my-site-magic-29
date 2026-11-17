import { createFileRoute } from "@tanstack/react-router";
import {
  HeartPulse,
  Stethoscope,
  ShieldCheck,
  Brain,
  Moon,
  Apple,
  AlertTriangle,
  UserRoundCheck,
  Leaf,
} from "lucide-react";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { MARCA } from "@/components/site/BrandLogo";
import { useSiteConfig } from "@/lib/site-config";
import doctorMain from "@/assets/doctor-main.jpg";
import doctorSmall1 from "@/assets/doctor-small-1.jpg";
import doctorSmall2 from "@/assets/doctor-small-2.jpg";
import ilustracao from "@/assets/sem-burocracia-ilustracao.png";

const TITULO = `Saúde, bem-estar e cuidado profissional | ${MARCA.nome}`;
const DESCRICAO =
  "Conteúdo sobre saúde e bem-estar, a importância de procurar um profissional e como a telemedicina da ValidDoc Saúde cuida de cada caso com critério clínico.";

export const Route = createFileRoute("/blog")({
  head: () => ({
    meta: [
      { title: TITULO },
      { name: "description", content: DESCRICAO },
      { property: "og:title", content: TITULO },
      { property: "og:description", content: DESCRICAO },
      { property: "og:type", content: "article" },
      { property: "og:url", content: "https://validqrcode.online/blog" },
      { property: "og:image", content: "https://validqrcode.online/icon-512.png" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://validqrcode.online/icon-512.png" },
    ],
    links: [{ rel: "canonical", href: "https://validqrcode.online/blog" }],
  }),
  component: BlogSaude,
});

const pilares = [
  {
    icon: Moon,
    titulo: "Descanso de verdade",
    texto:
      "Sono irregular, cansaço constante e irritabilidade são sinais de que o corpo pede atenção. Avaliar o quadro com um profissional evita “empurrar com a barriga” sintomas que merecem cuidado.",
  },
  {
    icon: Brain,
    titulo: "Mente e rotina",
    texto:
      "Ansiedade, estresse e queda de produtividade afetam a saúde física. Conversar com quem entende de clínica ajuda a separar o que é passageiro do que precisa de acompanhamento.",
  },
  {
    icon: Apple,
    titulo: "Corpo em equilíbrio",
    texto:
      "Dor, febre, gripe, desconforto gastrointestinal ou mal-estar geral não devem ser ignorados. Orientação médica precoce reduz risco de complicações e dá segurança para o dia a dia.",
  },
  {
    icon: Leaf,
    titulo: "Prevenção contínua",
    texto:
      "Bem-estar não é só tratar crise: é hábitos, escuta e acompanhamento. Um profissional ajuda a organizar o próximo passo — seja repouso, investigação ou retorno presencial.",
  },
];

function BlogSaude() {
  const config = useSiteConfig();

  return (
    <div className="min-h-screen bg-background">
      <Header />

      {/* HERO com foto — mesmo idioma visual da home */}
      <section className="relative overflow-hidden bg-deep pt-[86px] text-deep-foreground">
        <div className="absolute inset-0">
          <img
            src={doctorMain}
            alt=""
            className="h-full w-full object-cover opacity-35"
            aria-hidden
          />
          <div className="absolute inset-0 bg-gradient-to-r from-deep via-deep/92 to-deep/70" />
        </div>

        <div className="relative mx-auto grid max-w-[1200px] items-end gap-10 px-6 pb-16 pt-16 lg:grid-cols-[1.1fr_0.9fr] lg:pb-20 lg:pt-20">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-deep-foreground/8 px-4 py-2 text-[13px] ring-1 ring-deep-foreground/12">
              <HeartPulse className="size-3.5 text-gold" />
              Blog de saúde e bem-estar
            </p>
            <h1 className="mt-7 text-[38px] font-bold leading-[1.12] tracking-tight sm:text-[48px]">
              Cuidar da saúde
              <br />
              <span className="text-gold">é procurar quem entende.</span>
            </h1>
            <p className="mt-6 max-w-[540px] text-[17px] leading-relaxed text-deep-foreground/75">
              Na {MARCA.nome}, falamos de bem-estar com seriedade: telemedicina com médicos de CRM
              ativo, escuta individual e orientação clínica — porque saúde não se resolve com
              achismo.
            </p>
          </div>

          <div className="relative hidden lg:block">
            <img
              src={doctorMain}
              alt="Profissional de saúde em atendimento"
              width={520}
              height={420}
              className="w-full rounded-2xl object-cover shadow-2xl ring-1 ring-deep-foreground/10"
            />
            <img
              src={doctorSmall1}
              alt=""
              width={72}
              height={72}
              className="absolute -left-4 bottom-10 size-16 rounded-full object-cover ring-2 ring-primary"
            />
            <div className="absolute -bottom-3 right-4 flex items-center gap-2 rounded-xl bg-deep px-4 py-2.5 text-[13px] shadow-lg ring-1 ring-deep-foreground/12">
              <ShieldCheck className="size-4 text-gold" />
              CFM 2.314/2022
            </div>
          </div>
        </div>
      </section>

      {/* Por que bem-estar importa */}
      <section className="bg-surface py-20">
        <div className="mx-auto max-w-[1200px] px-6">
          <div className="max-w-[720px]">
            <h2 className="text-[32px] font-bold tracking-tight sm:text-[36px]">
              Bem-estar começa com atenção
            </h2>
            <p className="mt-4 text-[16px] leading-relaxed text-muted-foreground">
              Sentir-se bem não é luxo: é base para trabalhar, estudar, cuidar da família e viver
              com mais leveza. Quando o corpo ou a mente dão sinal, adiar a busca por um
              profissional pode transformar um quadro simples em algo mais difícil de manejar.
            </p>
          </div>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {pilares.map((p) => (
              <div key={p.titulo} className="rounded-2xl border border-border bg-card p-6">
                <span className="flex size-11 items-center justify-center rounded-xl bg-mint">
                  <p.icon className="size-5 text-primary" />
                </span>
                <h3 className="mt-4 text-[17px] font-semibold">{p.titulo}</h3>
                <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">{p.texto}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Importância do profissional — com foto */}
      <section className="bg-background py-20">
        <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-6 lg:grid-cols-2">
          <div className="relative">
            <img
              src={doctorSmall2}
              alt="Médica em consulta — escuta e avaliação clínica"
              width={560}
              height={480}
              className="w-full rounded-2xl object-cover shadow-lg"
            />
            <div className="absolute bottom-4 left-4 right-4 rounded-xl bg-deep/90 px-4 py-3 text-[13px] text-deep-foreground backdrop-blur">
              <div className="flex items-center gap-2 font-semibold">
                <UserRoundCheck className="size-4 text-primary" />
                Avaliação por médico com CRM ativo
              </div>
              <p className="mt-1 text-deep-foreground/70">
                Cada caso é único. A conduta segue o que a clínica indicar.
              </p>
            </div>
          </div>

          <div>
            <h2 className="text-[32px] font-bold tracking-tight sm:text-[36px]">
              Por que procurar um profissional
            </h2>
            <p className="mt-4 text-[16px] leading-relaxed text-muted-foreground">
              Internet e “dicas de conhecido” não substituem anamnese, exame clínico à distância e
              julgamento médico. Um profissional de saúde:
            </p>
            <ul className="mt-6 space-y-4 text-[15px] leading-relaxed text-foreground/90">
              <li className="flex gap-3">
                <Stethoscope className="mt-0.5 size-5 shrink-0 text-primary" />
                <span>
                  <strong className="font-semibold">Traduz sintomas em conduta.</strong> Febre,
                  dor, cansaço ou mal-estar podem ter causas diferentes — a avaliação organiza o
                  próximo passo.
                </span>
              </li>
              <li className="flex gap-3">
                <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" />
                <span>
                  <strong className="font-semibold">Reduz risco de automedicação.</strong> Remédio
                  sem critério pode mascarar o problema ou gerar efeitos indesejados.
                </span>
              </li>
              <li className="flex gap-3">
                <HeartPulse className="mt-0.5 size-5 shrink-0 text-primary" />
                <span>
                  <strong className="font-semibold">Cuida do bem-estar de verdade.</strong> Orientação
                  clara traz alívio emocional: você sabe o que fazer e quando reavaliar.
                </span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Telemedicina no site */}
      <section className="bg-surface py-20">
        <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-6 lg:grid-cols-[0.95fr_1.05fr]">
          <div>
            <h2 className="text-[32px] font-bold tracking-tight sm:text-[36px]">
              Telemedicina com critério no nosso site
            </h2>
            <p className="mt-4 text-[16px] leading-relaxed text-muted-foreground">
              A {MARCA.nome} existe para aproximar você de um atendimento médico online sério,
              alinhado à Resolução CFM nº 2.314/2022 e à Lei 13.989/2020. O foco é o cuidado: você
              conta como está se sentindo; um médico analisa; a conduta segue o quadro clínico.
            </p>
            <p className="mt-4 text-[16px] leading-relaxed text-muted-foreground">
              Conforme a avaliação, o retorno pode ser orientação, acompanhamento ou — somente
              quando houver indicação — documentação médica adequada ao caso. Não vendemos
              atestado como produto: somos profissionais da saúde.
            </p>
            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              {[
                "Anamnese estruturada e sigilo",
                "Médicos com CRM verificável",
                "Transparência no valor da consulta",
                "Privacidade conforme a LGPD",
              ].map((item) => (
                <div
                  key={item}
                  className="rounded-xl border border-border bg-card px-4 py-3 text-[14px] font-medium text-foreground/90"
                >
                  {item}
                </div>
              ))}
            </div>
          </div>

          <div className="relative">
            <img
              src={ilustracao}
              alt="Ilustração de atendimento de saúde sem burocracia"
              width={560}
              height={420}
              className="mx-auto w-full max-w-[520px] object-contain"
            />
          </div>
        </div>
      </section>

      {/* Quando NÃO é telemedicina */}
      <section className="bg-background py-20">
        <div className="mx-auto max-w-[860px] px-6">
          <div className="rounded-2xl border border-border bg-card p-8 sm:p-10">
            <div className="flex items-start gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-amber-500/15">
                <AlertTriangle className="size-6 text-amber-600" />
              </span>
              <div>
                <h2 className="text-[24px] font-bold tracking-tight sm:text-[28px]">
                  Quando procurar pronto-socorro
                </h2>
                <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                  Telemedicina é para condições de baixa complexidade. Em urgência ou emergência,
                  o caminho certo é atendimento presencial imediato ou SAMU 192:
                </p>
                <ul className="mt-4 grid gap-2 text-[15px] text-foreground/85 sm:grid-cols-2">
                  <li>• Dor intensa no peito</li>
                  <li>• Falta de ar importante</li>
                  <li>• Sangramento intenso</li>
                  <li>• Suspeita de AVC (fala, força, visão)</li>
                  <li>• Trauma grave</li>
                  <li>• Risco imediato à vida</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quem somos — institucional curto */}
      <section className="bg-deep py-20 text-deep-foreground">
        <div className="mx-auto max-w-[860px] px-6 text-center">
          <h2 className="text-[32px] font-bold tracking-tight sm:text-[36px]">Quem somos</h2>
          <p className="mx-auto mt-5 max-w-[640px] text-[16px] leading-relaxed text-deep-foreground/75">
            A {MARCA.nome} é uma plataforma de telemedicina que conecta pacientes a médicos com CRM
            ativo. Priorizamos bem-estar, ética e privacidade. Atuamos no Brasil para quem precisa
            de orientação clínica à distância — com o mesmo respeito que se espera de um
            consultório.
          </p>
          <div className="mx-auto mt-10 flex max-w-md flex-col gap-3 text-left text-[15px] text-deep-foreground/80 sm:mx-auto">
            <div className="rounded-xl bg-deep-foreground/5 px-5 py-3 ring-1 ring-deep-foreground/10">
              <span className="text-[12px] uppercase tracking-wide text-deep-foreground/50">
                Telefone
              </span>
              <p className="mt-0.5 font-medium">{config.telefone}</p>
            </div>
            <div className="rounded-xl bg-deep-foreground/5 px-5 py-3 ring-1 ring-deep-foreground/10">
              <span className="text-[12px] uppercase tracking-wide text-deep-foreground/50">
                E-mail
              </span>
              <p className="mt-0.5 font-medium">{config.email}</p>
            </div>
            <div className="rounded-xl bg-deep-foreground/5 px-5 py-3 ring-1 ring-deep-foreground/10">
              <span className="text-[12px] uppercase tracking-wide text-deep-foreground/50">
                Endereço
              </span>
              <p className="mt-0.5 font-medium">{config.endereco}</p>
            </div>
          </div>
          <p className="mx-auto mt-10 max-w-[520px] text-[13px] leading-relaxed text-deep-foreground/45">
            Conteúdo informativo. Não substitui consulta presencial quando o quadro exigir
            avaliação ao vivo. {MARCA.nome} — validqrcode.online
          </p>
        </div>
      </section>

      <Footer />
    </div>
  );
}
