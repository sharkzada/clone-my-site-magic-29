import { createFileRoute } from "@tanstack/react-router";
import { Check, FileCheck2, ShieldAlert, Stethoscope } from "lucide-react";
import { consultarAtestado } from "@/lib/atestados.functions";

export const Route = createFileRoute("/validar/$codigo")({
  loader: ({ params }) => consultarAtestado({ data: { codigo: params.codigo } }),
  head: ({ params }) => ({
    meta: [
      { title: `Validar documento ${params.codigo}` },
      {
        name: "description",
        content:
          "Consulta pública de autenticidade: informe o código impresso no documento ou escaneie o QR Code para verificar o registro.",
      },
      { property: "og:title", content: `Validar documento ${params.codigo}` },
      {
        property: "og:description",
        content: "Consulta pública de autenticidade de documentos.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  errorComponent: () => (
    <Invalido titulo="Não foi possível consultar" texto="Tente novamente em alguns instantes." />
  ),
  notFoundComponent: () => (
    <Invalido titulo="Documento não encontrado" texto="Confira o código informado." />
  ),
  component: Validacao,
});

const MESES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

function porExtenso(iso: string | null | undefined) {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-");
  if (!y || !m || !d) return "—";
  return `${Number(d)} de ${MESES[Number(m) - 1]} de ${y}`;
}

function Casca({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-surface px-3 py-5 font-clinical sm:px-6 sm:py-10">
      <div className="mx-auto w-full max-w-lg">{children}</div>
    </main>
  );
}

function IdentidadeClinica() {
  return (
    <div className="flex items-center gap-3">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary">
        <Stethoscope className="size-6 text-primary-foreground" aria-hidden="true" />
      </div>
      <div>
        <p className="font-clinical-title text-base font-bold text-deep-foreground">Portal de Validação</p>
        <p className="mt-0.5 text-[0.68rem] font-medium uppercase tracking-[0.14em] text-deep-foreground/65">
          Registro clínico digital
        </p>
      </div>
    </div>
  );
}

function Invalido({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <Casca>
      <section className="overflow-hidden rounded-lg border border-border bg-background shadow-lg">
        <div className="bg-deep px-5 py-4 sm:px-6">
          <IdentidadeClinica />
        </div>
        <div className="p-8 text-center sm:p-10">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-destructive/10">
            <ShieldAlert className="size-8 text-destructive" />
          </div>
          <h1 className="mt-5 font-clinical-title text-2xl font-bold text-destructive">{titulo}</h1>
          <p className="mt-3 text-base text-muted-foreground">{texto}</p>
        </div>
      </section>
    </Casca>
  );
}

function Linha({ rotulo, valor, destaque = false }: { rotulo: string; valor: string; destaque?: boolean }) {
  return (
    <div className={destaque ? "rounded-md border border-border bg-surface-2 px-4 py-3.5" : "border-b border-border py-3.5 last:border-b-0"}>
      <dt className="text-[0.66rem] font-bold uppercase tracking-[0.14em] text-muted-foreground">
        {rotulo}
      </dt>
      <dd className={`mt-1 break-words leading-relaxed ${destaque ? "text-lg font-bold text-primary" : "text-[0.95rem] font-semibold text-foreground sm:text-base"}`}>
        {valor}
      </dd>
    </div>
  );
}

function Validacao() {
  const dados = Route.useLoaderData();
  const { codigo } = Route.useParams();

  if (!dados || !dados.valido) {
    return (
      <Invalido
        titulo="Documento inválido"
        texto={`Nenhum registro válido encontrado com o código ${codigo}.`}
      />
    );
  }

  return (
    <Casca>
      <article className="overflow-hidden rounded-lg border border-border bg-background shadow-lg">
        <header className="bg-deep px-5 py-4 sm:px-6">
          <IdentidadeClinica />
        </header>

        <section className="border-b border-border bg-mint px-5 py-5 text-center sm:px-6">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full border border-primary/20 bg-background">
            <Check className="size-6 text-primary" strokeWidth={3} aria-hidden="true" />
          </div>
          <h1 className="mt-3 font-clinical-title text-xl font-bold text-deep sm:text-2xl">Documento autêntico</h1>
          <p className="mx-auto mt-1.5 max-w-sm text-xs font-medium leading-relaxed text-primary sm:text-sm">
            Atestado conferido no registro clínico digital
          </p>
        </section>

        <section aria-labelledby="dados-clinicos" className="px-5 py-6 sm:px-7 sm:py-7">
          <div className="mb-5 flex items-center gap-2 border-b border-border pb-2.5">
            <FileCheck2 className="size-4 text-primary" aria-hidden="true" />
            <h2 id="dados-clinicos" className="text-xs font-bold uppercase tracking-[0.14em] text-deep">
              Identificação do documento
            </h2>
          </div>

          <dl className="grid grid-cols-2 gap-x-5">
            <Linha rotulo="Código de validação" valor={dados.codigo} destaque />
            <div className="rounded-md border border-border bg-surface-2 px-4 py-3.5">
              <dt className="text-[0.66rem] font-bold uppercase tracking-[0.14em] text-muted-foreground">Status</dt>
              <dd className="mt-1 flex items-center gap-1.5 text-[0.95rem] font-bold text-primary">
                <Check className="size-4" strokeWidth={3} aria-hidden="true" /> Válido
              </dd>
            </div>
          </dl>

          <div className="mb-1 mt-7 flex items-center gap-2 border-b border-border pb-2.5">
            <Stethoscope className="size-4 text-primary" aria-hidden="true" />
            <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-deep">
              Informações clínicas
            </h2>
          </div>

          <dl>
            <Linha rotulo="Paciente" valor={dados.paciente_nome} />
            <Linha rotulo="Hospital" valor={dados.hospital || "Não informado"} />
            <div className="grid grid-cols-2 gap-x-5 border-b border-border">
              <Linha rotulo="Data de emissão" valor={porExtenso(dados.data_emissao)} />
              <Linha rotulo="Afastamento" valor={`${dados.dias} ${dados.dias === 1 ? "dia" : "dias"}`} />
            </div>
            <Linha rotulo="Motivo / quadro clínico" valor={dados.problema || "Não informado"} />
            <Linha rotulo="CID-10" valor={dados.cid || "Não informado"} />
          </dl>
        </section>
      </article>
    </Casca>
  );
}
