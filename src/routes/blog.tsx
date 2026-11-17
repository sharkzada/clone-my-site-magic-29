import { createFileRoute } from "@tanstack/react-router";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { MARCA } from "@/components/site/BrandLogo";
import { useSiteConfig } from "@/lib/site-config";

const TITULO = `Quem somos | ${MARCA.nome}`;
const DESCRICAO =
  "Conheça a ValidDoc Saúde: telemedicina com médicos de CRM ativo, cuidado individual e orientação clínica para o bem-estar do paciente.";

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
  component: BlogInstitucional,
});

function BlogInstitucional() {
  const config = useSiteConfig();

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <article>
        <header className="border-b border-border bg-surface pb-14 pt-[86px]">
          <div className="mx-auto max-w-[720px] px-6 pt-14">
            <p className="text-[13px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
              Institucional
            </p>
            <h1 className="mt-4 text-[34px] font-bold leading-tight tracking-tight text-foreground sm:text-[42px]">
              Quem somos e o que fazemos
            </h1>
            <p className="mt-5 text-[17px] leading-relaxed text-muted-foreground">
              Página de apresentação da {MARCA.nome}: nossa missão, o modelo de atendimento e o
              compromisso com o bem-estar de cada paciente.
            </p>
          </div>
        </header>

        <div className="mx-auto max-w-[720px] space-y-12 px-6 py-14 text-[16px] leading-relaxed text-foreground/90">
          <section>
            <h2 className="text-[22px] font-semibold tracking-tight text-foreground">Quem somos</h2>
            <p className="mt-4">
              A {MARCA.nome} é uma plataforma de telemedicina que conecta pacientes a médicos com
              CRM ativo. Nosso propósito é oferecer atendimento clínico à distância, com escuta,
              critério profissional e respeito à privacidade, para quem precisa de orientação de
              saúde sem sair de casa.
            </p>
            <p className="mt-4">
              Atuamos no Brasil com foco em condições compatíveis com avaliação remota. Não somos um
              marketplace de documentos: somos um serviço de saúde digital, pautado pela ética
              médica e pelo cuidado individual de cada caso.
            </p>
          </section>

          <section>
            <h2 className="text-[22px] font-semibold tracking-tight text-foreground">O que fazemos</h2>
            <p className="mt-4">
              Realizamos consultas de telemedicina. O paciente informa como está se sentindo por
              meio de uma anamnese estruturada; um médico analisa o quadro e define a conduta
              adequada naquele momento.
            </p>
            <p className="mt-4">Conforme a avaliação clínica, o retorno pode incluir:</p>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-foreground/85">
              <li>orientação sobre o quadro e cuidados recomendados;</li>
              <li>acompanhamento do caso pela equipe;</li>
              <li>
                quando houver indicação médica, documentação clínica compatível com o atendimento
                (por exemplo, justificativa de afastamento, receita ou pedido de exame).
              </li>
            </ul>
            <p className="mt-4">
              A documentação nunca é o ponto de partida: ela só ocorre se o critério clínico do
              profissional responsável indicar essa necessidade.
            </p>
          </section>

          <section>
            <h2 className="text-[22px] font-semibold tracking-tight text-foreground">
              Como o atendimento funciona
            </h2>
            <ol className="mt-4 list-decimal space-y-3 pl-5 text-foreground/85">
              <li>
                O paciente descreve sintomas, histórico relevante e dados necessários à identificação.
              </li>
              <li>O valor da consulta é apresentado com transparência antes da confirmação.</li>
              <li>Após a confirmação, a equipe médica analisa as informações com sigilo.</li>
              <li>
                O paciente recebe o retorno do atendimento, com a conduta alinhada ao seu caso.
              </li>
            </ol>
          </section>

          <section>
            <h2 className="text-[22px] font-semibold tracking-tight text-foreground">
              Respaldo profissional
            </h2>
            <p className="mt-4">
              O atendimento segue a Resolução CFM nº 2.314/2022 e a Lei 13.989/2020, que tratam da
              telemedicina no Brasil. Os profissionais envolvidos possuem registro ativo nos
              conselhos regionais de medicina.
            </p>
            <p className="mt-4">
              A telemedicina é indicada para situações de baixa complexidade. Em urgência ou
              emergência — dor intensa, falta de ar, sangramento ou risco imediato — o caminho
              correto é o pronto-socorro ou o SAMU 192.
            </p>
          </section>

          <section>
            <h2 className="text-[22px] font-semibold tracking-tight text-foreground">
              Privacidade e dados
            </h2>
            <p className="mt-4">
              Informações de saúde são tratadas com sigilo médico e em conformidade com a LGPD (Lei
              13.709/2018). Utilizamos a plataforma para organizar o atendimento, o histórico do
              paciente e a comunicação com a equipe — sempre com o mínimo necessário ao cuidado
              clínico.
            </p>
          </section>

          <section>
            <h2 className="text-[22px] font-semibold tracking-tight text-foreground">
              Nossos princípios
            </h2>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-foreground/85">
              <li>Cuidado clínico antes de qualquer formalidade.</li>
              <li>Transparência sobre o valor e o escopo da consulta.</li>
              <li>Avaliação individual: cada paciente é um caso.</li>
              <li>Clareza sobre os limites do atendimento à distância.</li>
              <li>Compromisso contínuo com bem-estar e segurança da informação.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-[22px] font-semibold tracking-tight text-foreground">Contato</h2>
            <p className="mt-4">
              Para dúvidas institucionais ou informações sobre o serviço, utilize os canais abaixo.
            </p>
            <dl className="mt-5 space-y-3 text-foreground/85">
              <div>
                <dt className="text-[13px] font-medium uppercase tracking-wide text-muted-foreground">
                  Telefone
                </dt>
                <dd className="mt-1">{config.telefone}</dd>
              </div>
              <div>
                <dt className="text-[13px] font-medium uppercase tracking-wide text-muted-foreground">
                  E-mail
                </dt>
                <dd className="mt-1">{config.email}</dd>
              </div>
              <div>
                <dt className="text-[13px] font-medium uppercase tracking-wide text-muted-foreground">
                  Endereço
                </dt>
                <dd className="mt-1">{config.endereco}</dd>
              </div>
              <div>
                <dt className="text-[13px] font-medium uppercase tracking-wide text-muted-foreground">
                  Site
                </dt>
                <dd className="mt-1">validqrcode.online</dd>
              </div>
            </dl>
          </section>

          <p className="border-t border-border pt-8 text-[14px] text-muted-foreground">
            {MARCA.nome} — telemedicina com foco no bem-estar. Esta página é informativa e não
            substitui consulta médica presencial quando o quadro exigir avaliação ao vivo.
          </p>
        </div>
      </article>

      <Footer />
    </div>
  );
}
