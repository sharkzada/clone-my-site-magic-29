import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { bip, pedirPermissao, permissaoNotificacao } from "@/lib/notificar";

/** Faixa pedindo para ativar as notificações do navegador. Some quando já estão ativas. */
export function AvisoNotificacoes({ texto }: { texto?: string }) {
  const [estado, setEstado] = useState<string>("granted");
  useEffect(() => setEstado(permissaoNotificacao()), []);
  if (estado === "granted" || estado === "indisponivel") return null;

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-gold/40 bg-gold/10 p-3 text-sm">
      <Bell className="size-5 shrink-0 text-primary" />
      <p className="mr-auto min-w-0 flex-1">
        {texto ??
          "Ative as notificações para ser avisado assim que o atendente responder ou seu atestado ficar disponível."}
        {estado === "denied" && (
          <span className="mt-1 block text-xs text-muted-foreground">
            As notificações estão bloqueadas. Toque no cadeado ao lado do endereço do site e permita "Notificações".
          </span>
        )}
      </p>
      {estado !== "denied" && (
        <button
          onClick={() => void pedirPermissao().then((p) => { setEstado(p); if (p === "granted") bip(); })}
          className="rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"
        >
          Ativar notificações
        </button>
      )}
    </div>
  );
}
