import { Link, useRouterState } from "@tanstack/react-router";
import { Phone, Mail, MapPin } from "lucide-react";
import { useSiteConfig } from "@/lib/site-config";
import { abrirPreferenciasCookies } from "@/lib/consentimento";
import { BrandLogo, MARCA } from "@/components/site/BrandLogo";
import { ehPaginaInstitucional } from "@/lib/pagina-institucional";
import { abrirMenuAtendimentoWpp } from "@/lib/menu-atendimento-wpp";

/**
 * Home: rodapé completo (CTA + dúvidas + legais).
 * Páginas institucionais (/blog, /guia, legais): só links informativos —
 * sem "Iniciar atendimento" e sem "Dúvidas frequentes".
 */
export function Footer() {
  const config = useSiteConfig();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const home = pathname === "/" || pathname === "";
  const institucional = ehPaginaInstitucional(pathname);

  return (
    <footer id="sobre" className="bg-deep text-deep-foreground">
      <div className="mx-auto max-w-[1200px] px-6 py-16">
        <div className="grid gap-12 md:grid-cols-2">
          <div>
            <BrandLogo variante="completo" claro />
            <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-deep-foreground/70">
              {MARCA.tagline}: telemedicina com profissionais de CRM ativo, priorizando seu
              bem-estar e a orientação clínica de cada caso.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <span className="rounded-md border border-deep-foreground/20 px-3 py-1.5 text-xs text-deep-foreground/70">
                CFM 2.314/2022
              </span>
              <span className="rounded-md border border-deep-foreground/20 px-3 py-1.5 text-xs text-deep-foreground/70">
                LGPD
              </span>
            </div>
          </div>

          <div>
            <h3 className="text-[15px] font-semibold">Contato</h3>
            <ul className="mt-5 space-y-3 text-[15px] text-deep-foreground/75">
              <li className="flex items-start gap-3">
                <Phone className="mt-0.5 size-4 shrink-0 text-primary" />
                <span>{config.telefone}</span>
              </li>
              <li className="flex items-start gap-3">
                <Mail className="mt-0.5 size-4 shrink-0 text-primary" />
                <span>{config.email}</span>
              </li>
              <li className="flex items-start gap-3">
                <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
                <span>{config.endereco}</span>
              </li>
            </ul>
          </div>
        </div>

        {(home || institucional) && (
          <div className="mt-12 flex flex-wrap items-center gap-6 border-t border-deep-foreground/10 pt-6 text-sm text-deep-foreground/60">
            {home && (
              <>
                <button
                  type="button"
                  onClick={() => abrirMenuAtendimentoWpp()}
                  className="hover:text-deep-foreground"
                >
                  Iniciar atendimento
                </button>
                <a href="/#duvidas" className="hover:text-deep-foreground">
                  Dúvidas frequentes
                </a>
              </>
            )}
            <Link to="/guia" className="hover:text-deep-foreground">
              Como usar a plataforma
            </Link>
            <Link to="/afiliados" className="hover:text-deep-foreground">
              Programa de afiliados
            </Link>
            <Link to="/blog" className="hover:text-deep-foreground">
              Saúde & bem-estar
            </Link>
            <Link to="/privacidade" className="hover:text-deep-foreground">
              Política de Privacidade
            </Link>
            <Link to="/termos" className="hover:text-deep-foreground">
              Termos de Uso
            </Link>
            <Link to="/cookies" className="hover:text-deep-foreground">
              Política de Cookies
            </Link>
            <button type="button" onClick={abrirPreferenciasCookies} className="hover:text-deep-foreground">
              Gerenciar cookies
            </button>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-3 border-t border-deep-foreground/10 pt-6 text-xs text-deep-foreground/50 md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} Clicou Consulta. Todos os direitos reservados.</p>
          <p className="italic md:text-right">
            Telemedicina para condições de baixa complexidade. Não substitui atendimento presencial
            de emergência.
          </p>
        </div>
      </div>
    </footer>
  );
}
