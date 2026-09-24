import { useState } from "react";
import { Bell, ArrowDown } from "lucide-react";
import { CONFIG_PADRAO, type SiteConfig } from "@/lib/site-config";

type Props = {
  config?: SiteConfig;
  /** Renderiza só o cartão, sem overlay nem estado (usado na prévia do admin). */
  estatico?: boolean;
};

export function ComunicadoModal({ config = CONFIG_PADRAO, estatico }: Props) {
  const [open, setOpen] = useState(true);
  if (!estatico && (!open || !config.comunicado_ativo)) return null;

  const cartao = (
    <div className="relative w-full max-w-md">
      <div className="absolute inset-0 translate-x-2 translate-y-2 rounded-2xl bg-gold" />
      <div className="relative rounded-2xl bg-deep p-8 text-center text-deep-foreground ring-1 ring-deep-foreground/10">
        <Bell className="mx-auto size-8 text-gold" />
        <h2 className="mt-4 text-3xl font-extrabold tracking-tight">
          {config.comunicado_titulo}
        </h2>
        <p className="mt-3 whitespace-pre-line text-[15px] text-deep-foreground/80">
          {config.comunicado_texto}
        </p>
        <ArrowDown className="mx-auto mt-5 size-6 text-gold" />
        <p className="mt-3 text-lg font-bold">{config.comunicado_dominio}</p>
        <button
          onClick={() => setOpen(false)}
          className="mt-6 w-full rounded-lg bg-background px-5 py-3.5 text-[15px] font-semibold text-foreground transition-opacity hover:opacity-90"
        >
          {config.comunicado_botao}
        </button>
      </div>
    </div>
  );

  if (estatico) return <div className="p-2 pb-4 pr-4">{cartao}</div>;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-deep/80 px-5 backdrop-blur-sm">
      {cartao}
    </div>
  );
}
