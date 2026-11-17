import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { capturarRef } from "@/lib/conta-cliente";
import { BrandLogo } from "@/components/site/BrandLogo";

const links = [
  { label: "Como funciona", href: "/#como-funciona" },
  { label: "Guia de uso", href: "/guia", rota: true },
  { label: "Saúde & bem-estar", href: "/blog", rota: true },
  { label: "Diferenciais", href: "/#diferenciais" },
  { label: "Opiniões", href: "/#opinioes" },
  { label: "Dúvidas", href: "/#duvidas" },
  { label: "Sobre", href: "/#sobre" },
];

/** Menu + CTAs só na home; demais páginas ficam só com a marca. */
export function Header() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const home = pathname === "/";
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    capturarRef();
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const solid = scrolled || open || !home;

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${
        solid
          ? "border-b border-border bg-background/95 backdrop-blur"
          : "border-b border-transparent bg-transparent"
      }`}
    >
      <div className="mx-auto flex h-[86px] max-w-[1200px] items-center justify-between px-6">
        <Link to="/" aria-label="ValidDoc Saúde — início" className="min-w-0 shrink">
          <BrandLogo variante="compacto" claro={!solid} />
        </Link>

        {home && (
          <>
            <nav className="hidden items-center gap-8 lg:flex">
              {links.map((l) =>
                l.rota ? (
                  <Link
                    key={l.href}
                    to={l.href}
                    className={`text-[15px] transition-opacity hover:opacity-70 ${
                      solid ? "text-foreground" : "text-deep-foreground"
                    }`}
                  >
                    {l.label}
                  </Link>
                ) : (
                  <a
                    key={l.href}
                    href={l.href}
                    className={`text-[15px] transition-opacity hover:opacity-70 ${
                      solid ? "text-foreground" : "text-deep-foreground"
                    }`}
                  >
                    {l.label}
                  </a>
                ),
              )}
            </nav>

            <div className="flex items-center gap-3">
              <Link
                to="/minha-conta"
                className={`text-[15px] font-semibold ${solid ? "text-foreground" : "text-deep-foreground"}`}
              >
                Minha conta
              </Link>
              <Link
                to="/solicitar-atestado"
                className="hidden rounded-lg bg-primary px-5 py-2.5 text-[15px] font-semibold text-primary-foreground transition-opacity hover:opacity-90 sm:inline-flex"
              >
                Iniciar atendimento
              </Link>
              <button
                onClick={() => setOpen((v) => !v)}
                aria-label="Abrir menu"
                className={`rounded-md p-2 lg:hidden ${solid ? "text-foreground" : "text-deep-foreground"}`}
              >
                {open ? <X className="size-5" /> : <Menu className="size-5" />}
              </button>
            </div>
          </>
        )}
      </div>

      {home && open && (
        <div className="border-t border-border bg-background px-6 py-4 lg:hidden">
          <nav className="flex flex-col gap-3">
            {links.map((l) =>
              l.rota ? (
                <Link
                  key={l.href}
                  to={l.href}
                  onClick={() => setOpen(false)}
                  className="text-[15px] text-foreground"
                >
                  {l.label}
                </Link>
              ) : (
                <a
                  key={l.href}
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className="text-[15px] text-foreground"
                >
                  {l.label}
                </a>
              ),
            )}
            <Link
              to="/solicitar-atestado"
              onClick={() => setOpen(false)}
              className="mt-2 rounded-lg bg-primary px-5 py-2.5 text-center text-[15px] font-semibold text-primary-foreground sm:hidden"
            >
              Iniciar atendimento
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
