import { Link } from "@tanstack/react-router";
import { HelpCircle } from "lucide-react";

export function PrescricaoHeader() {
  return (
    <header className="bg-[#1b4d3e] text-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link to="/consulta-documento" className="flex items-center gap-2.5">
          <div className="flex size-9 items-center justify-center rounded-full bg-amber-400/90 text-sm font-black text-[#1b4d3e]">
            80
          </div>
          <div className="leading-tight">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-white/80">Portal</p>
            <p className="text-sm font-bold">PRESCRIÇÃO ELETRÔNICA</p>
          </div>
        </Link>
        <nav className="flex items-center gap-4 text-sm font-medium">
          <Link to="/" className="hover:underline">
            Início
          </Link>
          <Link to="/consulta-documento" className="hover:underline">
            Consulta documento
          </Link>
          <a
            href="mailto:contato@validqrcode.online"
            className="inline-flex items-center gap-1 hover:underline"
          >
            Ajuda <HelpCircle className="size-3.5 opacity-80" />
          </a>
        </nav>
      </div>
    </header>
  );
}
