import { Link } from "@tanstack/react-router";
import { Phone, Mail, MapPin } from "lucide-react";
import { useSiteConfig } from "@/lib/site-config";
import { abrirPreferenciasCookies } from "@/lib/consentimento";

export function Footer() {
  const config = useSiteConfig();

  return (
    <footer id="sobre" className="bg-deep text-deep-foreground">
      <div className="mx-auto max-w-[1200px] px-6 py-16">
        <div className="grid gap-12 md:grid-cols-2">
          <div>
            <span className="flex size-11 items-center justify-center rounded-full bg-primary/20 ring-1 ring-primary/30">
              <svg viewBox="0 0 24 24" className="size-6 text-primary" aria-hidden="true">
                <path fill="currentColor" d="M9 2h6v5h5v6h-5v5H9v-5H4V7h5V2Z" opacity=".9" />
                <circle cx="15.5" cy="15.5" r="5" fill="var(--deep)" />
                <circle cx="15" cy="15" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.6" />
                <path d="m17.4 17.4 2.4 2.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </span>
            <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-deep-foreground/70">
              Plataforma de telemedicina para emissão de atestados médicos online com validade
              nacional.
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

        <div className="mt-12 flex flex-wrap items-center gap-6 border-t border-deep-foreground/10 pt-6 text-sm text-deep-foreground/60">
          <Link to="/solicitar-atestado" className="hover:text-deep-foreground">
            Solicitar atestado
          </Link>
          <a href="/#duvidas" className="hover:text-deep-foreground">
            Dúvidas frequentes
          </a>
          <Link to="/guia" className="hover:text-deep-foreground">
            Como usar a plataforma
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
          <button onClick={abrirPreferenciasCookies} className="hover:text-deep-foreground">
            Gerenciar cookies
          </button>
        </div>

        <div className="mt-6 flex flex-col gap-3 border-t border-deep-foreground/10 pt-6 text-xs text-deep-foreground/50 md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} ValidDoc Atestados. Todos os direitos reservados.</p>
          <p className="italic md:text-right">
            Telemedicina para condições de baixa complexidade. Não substitui atendimento presencial
            de emergência.
          </p>
        </div>
      </div>
    </footer>
  );
}
