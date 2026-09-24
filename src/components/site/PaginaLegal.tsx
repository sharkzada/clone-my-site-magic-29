import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";

export function PaginaLegal({
  titulo,
  atualizado,
  resumo,
  children,
}: {
  titulo: string;
  atualizado: string;
  resumo: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="mx-auto max-w-[860px] px-6 pb-20 pt-32">
        <Link to="/" className="text-sm font-semibold text-primary hover:underline">
          ← Voltar ao início
        </Link>
        <h1 className="mt-6 text-3xl font-bold leading-tight md:text-4xl">{titulo}</h1>
        <p className="mt-2 text-xs uppercase tracking-wide text-muted-foreground">
          Última atualização: {atualizado}
        </p>
        <p className="mt-5 rounded-2xl bg-surface p-5 text-[15px] leading-relaxed text-muted-foreground">
          {resumo}
        </p>
        <div className="prose-legal mt-8 space-y-7 text-[15px] leading-relaxed text-foreground/90">
          {children}
        </div>
      </main>
      <Footer />
    </div>
  );
}

export function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-lg font-bold text-foreground">{titulo}</h2>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

export function Lista({ itens }: { itens: string[] }) {
  return (
    <ul className="list-disc space-y-2 pl-5 text-foreground/85">
      {itens.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}
