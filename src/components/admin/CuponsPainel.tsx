import { useEffect, useState } from "react";
import { Bell, Copy, Loader2, Percent, Ticket, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  atualizarCupom,
  criarCupom,
  listarCuponsAdmin,
  type Cupom,
} from "@/lib/cupons.functions";
import { criarAvisoCrm } from "@/lib/avisos-crm.functions";

/** Admin: gera cupons %, copia código e publica nos avisos (datas comemorativas). */
export function CuponsPainel() {
  const [lista, setLista] = useState<Cupom[]>([]);
  const [codigo, setCodigo] = useState("");
  const [percentual, setPercentual] = useState("15");
  const [maxUsos, setMaxUsos] = useState("");
  const [validoAte, setValidoAte] = useState("");
  const [titulo, setTitulo] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [carregando, setCarregando] = useState(true);

  function carregar() {
    setCarregando(true);
    void listarCuponsAdmin()
      .then(setLista)
      .catch((e: Error) => toast.error(e.message))
      .finally(() => setCarregando(false));
  }

  useEffect(carregar, []);

  async function gerar() {
    setSalvando(true);
    try {
      const c = await criarCupom({
        data: {
          codigo: codigo.trim() || undefined,
          percentual: Number(percentual),
          maxUsos: maxUsos.trim() ? Number(maxUsos) : null,
          validoAte: validoAte ? new Date(validoAte).toISOString() : null,
          titulo,
        },
      });
      toast.success(`Cupom ${c.codigo} criado (${c.percentual}% off).`);
      setCodigo("");
      setTitulo("");
      setMaxUsos("");
      setValidoAte("");
      carregar();
      void navigator.clipboard.writeText(c.codigo).then(
        () => toast.message("Código copiado — pode mandar pro usuário."),
        () => {},
      );
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  function copiar(c: string) {
    void navigator.clipboard.writeText(c).then(
      () => toast.success(`Copiado: ${c}`),
      () => toast.error("Não deu pra copiar."),
    );
  }

  async function publicarAviso(c: Cupom) {
    const validade = c.valido_ate
      ? `\nVálido até ${new Date(c.valido_ate).toLocaleDateString("pt-BR")}.`
      : "";
    try {
      await criarAvisoCrm({
        data: {
          titulo: c.titulo || `🎉 Cupom ${c.percentual}% OFF`,
          descricao:
            `Use o código ${c.codigo} em Minha conta → Cupons. O ${c.percentual}% entra na sua conta e soma com outros cupons — vale em qualquer compra.` +
            validade +
            `\n\nCódigo: ${c.codigo}`,
        },
      });
      toast.success("Aviso publicado — pacientes veem na aba Avisos (com sininho).");
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <div className="mt-4 space-y-4">
      <div className="rounded-2xl border border-teal-900/5 bg-white p-5 shadow-sm">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <Ticket className="size-5 text-teal-700" /> Cupons de desconto
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Gere um código com % de desconto, copie pra mandar no WhatsApp ou publique nos avisos em
          datas comemorativas.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-semibold sm:col-span-2">
            Título (opcional)
            <input
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Ex.: Black Friday · Dia das Mães"
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-teal-600"
            />
          </label>
          <label className="block text-xs font-semibold">
            Código (vazio = gera sozinho)
            <input
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.toUpperCase())}
              placeholder="Ex.: NATAL20"
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm uppercase outline-none focus:border-teal-600"
            />
          </label>
          <label className="block text-xs font-semibold">
            Desconto %
            <div className="relative mt-1">
              <input
                type="number"
                min={1}
                max={100}
                value={percentual}
                onChange={(e) => setPercentual(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 pr-9 text-sm outline-none focus:border-teal-600"
              />
              <Percent className="pointer-events-none absolute right-3 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
            </div>
          </label>
          <label className="block text-xs font-semibold">
            Limite de usos (vazio = ilimitado)
            <input
              type="number"
              min={1}
              value={maxUsos}
              onChange={(e) => setMaxUsos(e.target.value)}
              placeholder="Ex.: 100"
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-teal-600"
            />
          </label>
          <label className="block text-xs font-semibold">
            Válido até (opcional)
            <input
              type="datetime-local"
              value={validoAte}
              onChange={(e) => setValidoAte(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-teal-600"
            />
          </label>
        </div>

        <button
          type="button"
          disabled={salvando || !Number(percentual)}
          onClick={() => void gerar()}
          className="mt-4 inline-flex items-center gap-2 rounded-full bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
        >
          {salvando ? <Loader2 className="size-4 animate-spin" /> : <Ticket className="size-4" />}
          Gerar cupom
        </button>
      </div>

      <div className="rounded-2xl border border-teal-900/5 bg-white p-5 shadow-sm">
        <h3 className="font-bold text-slate-900">Cupons gerados</h3>
        {carregando ? (
          <p className="mt-3 text-sm text-muted-foreground">Carregando…</p>
        ) : lista.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">Nenhum cupom ainda.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {lista.map((c) => (
              <li key={c.id} className="flex flex-wrap items-start gap-3 py-3">
                <div className="grid size-14 place-items-center rounded-lg bg-teal-50 text-teal-800">
                  <span className="text-sm font-extrabold">{c.percentual}%</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold tracking-wide">{c.codigo}</p>
                  {c.titulo && <p className="text-xs text-muted-foreground">{c.titulo}</p>}
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {c.usos}
                    {c.max_usos != null ? `/${c.max_usos}` : ""} usos ·{" "}
                    {c.ativo ? "Ativo" : "Desativado"}
                    {c.valido_ate
                      ? ` · até ${new Date(c.valido_ate).toLocaleString("pt-BR")}`
                      : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    title="Copiar código"
                    onClick={() => copiar(c.codigo)}
                    className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-xs font-semibold"
                  >
                    <Copy className="size-3.5" /> Copiar
                  </button>
                  <button
                    type="button"
                    title="Publicar nos avisos do app"
                    onClick={() => void publicarAviso(c)}
                    className="inline-flex items-center gap-1 rounded-full border border-teal-600/40 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800"
                  >
                    <Bell className="size-3.5" /> Avisos
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void atualizarCupom({ data: { id: c.id, ativo: !c.ativo } })
                        .then(carregar)
                        .catch((e: Error) => toast.error(e.message))
                    }
                    className="rounded-full border border-border px-3 py-1 text-xs font-semibold"
                  >
                    {c.ativo ? "Desativar" : "Ativar"}
                  </button>
                  <button
                    type="button"
                    aria-label="Apagar"
                    onClick={() =>
                      void atualizarCupom({ data: { id: c.id, apagar: true } })
                        .then(() => {
                          toast.success("Cupom removido.");
                          carregar();
                        })
                        .catch((e: Error) => toast.error(e.message))
                    }
                    className="rounded-full border border-destructive/40 px-2 py-1 text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
