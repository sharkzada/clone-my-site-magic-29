import { useEffect, useMemo, useState } from "react";
import { Check, Copy, ExternalLink, Loader2, Megaphone, MessageCircle, Ticket } from "lucide-react";
import { toast } from "sonner";
import { criarCupom, listarCuponsAdmin, type Cupom } from "@/lib/cupons.functions";
import { linkCampanhaCupom } from "@/lib/conta-cliente";

const CODIGO_PADRAO = "WPP5";
const PCT_PADRAO = 5;

const TEXTO_BASE = `Olá, {{1}}! 🎉 Você recebeu um cupom especial de 5% OFF para o seu próximo atendimento.

Crie sua conta em poucos minutos para resgatar o benefício e conferir as opções disponíveis para agendamento e emissão de atestado.

Clique no botão abaixo para resgatar:

{{link}}`;

/** Admin: dispara campanha WhatsApp com link que aplica cupom + confete no cadastro. */
export function MarketingPainel() {
  const [lista, setLista] = useState<Cupom[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [garantindo, setGarantindo] = useState(false);
  const [nome, setNome] = useState("Maria");
  const [codigo, setCodigo] = useState(CODIGO_PADRAO);
  const [copiado, setCopiado] = useState<"msg" | "link" | null>(null);

  const cupomAtivo = useMemo(
    () => lista.find((c) => c.codigo === codigo.trim().toUpperCase() && c.ativo) ?? null,
    [lista, codigo],
  );

  const link = useMemo(() => {
    if (typeof window === "undefined") return "";
    return linkCampanhaCupom(codigo.trim() || CODIGO_PADRAO);
  }, [codigo]);

  const mensagem = useMemo(() => {
    const n = nome.trim() || "você";
    return TEXTO_BASE.replaceAll("{{1}}", n).replaceAll("{{link}}", link);
  }, [nome, link]);

  function carregar() {
    setCarregando(true);
    void listarCuponsAdmin()
      .then(setLista)
      .catch((e: Error) => toast.error(e.message))
      .finally(() => setCarregando(false));
  }

  useEffect(carregar, []);

  async function garantirCupom() {
    const cod = codigo.trim().toUpperCase() || CODIGO_PADRAO;
    setCodigo(cod);
    if (lista.some((c) => c.codigo === cod && c.ativo)) {
      toast.success(`Cupom ${cod} já existe e está ativo.`);
      return;
    }
    setGarantindo(true);
    try {
      const c = await criarCupom({
        data: {
          codigo: cod,
          percentual: PCT_PADRAO,
          maxUsos: null,
          validoAte: null,
          titulo: `Campanha WhatsApp ${PCT_PADRAO}% OFF`,
        },
      });
      toast.success(`Cupom ${c.codigo} criado (${c.percentual}% OFF).`);
      carregar();
    } catch (e) {
      const msg = (e as Error).message || "";
      if (/já existe/i.test(msg)) {
        toast.message("Cupom já existe — pode usar o link.");
        carregar();
      } else {
        toast.error(msg);
      }
    } finally {
      setGarantindo(false);
    }
  }

  async function copiar(texto: string, tipo: "msg" | "link") {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(tipo);
      toast.success(tipo === "link" ? "Link copiado." : "Mensagem copiada.");
      window.setTimeout(() => setCopiado(null), 2000);
    } catch {
      toast.error("Não deu pra copiar.");
    }
  }

  function abrirWhatsApp() {
    const url = `https://wa.me/?text=${encodeURIComponent(mensagem)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="mt-4 space-y-4">
      <div className="rounded-2xl border border-teal-900/5 bg-white p-5 shadow-sm">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <Megaphone className="size-5 text-teal-700" /> Marketing · WhatsApp
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Link personalizado: a pessoa cria a conta, o cupom de {PCT_PADRAO}% entra sozinho e aparece
          confete de boas-vindas.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-slate-700">
            Código do cupom
            <input
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 24))}
              placeholder={CODIGO_PADRAO}
              className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm font-mono"
            />
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            Nome na prévia (troca o {"{{1}}"})
            <input
              value={nome}
              onChange={(e) => setNome(e.target.value.slice(0, 40))}
              placeholder="Maria"
              className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
            />
          </label>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void garantirCupom()}
            disabled={garantindo}
            className="inline-flex items-center gap-2 rounded-full bg-teal-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {garantindo ? <Loader2 className="size-4 animate-spin" /> : <Ticket className="size-4" />}
            Garantir cupom {PCT_PADRAO}% ({codigo.trim() || CODIGO_PADRAO})
          </button>
          {carregando ? (
            <span className="text-xs text-slate-400">Carregando cupons…</span>
          ) : cupomAtivo ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
              <Check className="size-3.5" /> Ativo · {cupomAtivo.percentual}% · {cupomAtivo.usos} usos
            </span>
          ) : (
            <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">
              Cupom ainda não criado — clique em Garantir
            </span>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-teal-900/5 bg-white p-5 shadow-sm">
        <h3 className="text-sm font-bold text-slate-900">Link da campanha</h3>
        <p className="mt-1 break-all rounded-xl bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700">
          {link || "…"}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void copiar(link, "link")}
            className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold"
          >
            {copiado === "link" ? <Check className="size-4 text-teal-700" /> : <Copy className="size-4" />}
            Copiar link
          </button>
          <a
            href={link}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold"
          >
            <ExternalLink className="size-4" /> Abrir landing
          </a>
        </div>
      </div>

      <div className="rounded-2xl border border-teal-900/5 bg-white p-5 shadow-sm">
        <h3 className="text-sm font-bold text-slate-900">Mensagem WhatsApp</h3>
        <p className="mt-1 text-xs text-slate-500">
          No disparo em massa (API), deixe {"{{1}}"} como variável do nome. Na prévia abaixo já
          substitui pelo nome do campo.
        </p>
        <pre className="mt-3 whitespace-pre-wrap rounded-xl bg-slate-50 px-4 py-3 text-sm leading-relaxed text-slate-800">
          {mensagem}
        </pre>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void copiar(mensagem, "msg")}
            className="inline-flex items-center gap-2 rounded-full bg-teal-700 px-4 py-2 text-sm font-semibold text-white"
          >
            {copiado === "msg" ? <Check className="size-4" /> : <Copy className="size-4" />}
            Copiar mensagem
          </button>
          <button
            type="button"
            onClick={abrirWhatsApp}
            className="inline-flex items-center gap-2 rounded-full border border-[#25D366]/40 bg-[#25D366]/10 px-4 py-2 text-sm font-semibold text-[#128C7E]"
          >
            <MessageCircle className="size-4" /> Abrir WhatsApp
          </button>
          <button
            type="button"
            onClick={() =>
              void copiar(TEXTO_BASE.replaceAll("{{link}}", link), "msg")
            }
            className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold"
          >
            Copiar com {"{{1}}"} (API)
          </button>
        </div>
      </div>
    </div>
  );
}
