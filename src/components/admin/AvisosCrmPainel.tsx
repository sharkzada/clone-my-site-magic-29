import { useEffect, useState } from "react";
import { Bell, ImagePlus, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  atualizarAvisoCrm,
  criarAvisoCrm,
  listarAvisosAdmin,
  type AvisoCrm,
} from "@/lib/avisos-crm.functions";

/** Admin: publica avisos (imagem + título + descrição) para a área do paciente. */
export function AvisosCrmPainel() {
  const [lista, setLista] = useState<AvisoCrm[]>([]);
  const [titulo, setTitulo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [imagem, setImagem] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [carregando, setCarregando] = useState(true);

  function carregar() {
    setCarregando(true);
    void listarAvisosAdmin()
      .then(setLista)
      .catch((e: Error) => toast.error(e.message))
      .finally(() => setCarregando(false));
  }

  useEffect(carregar, []);

  function onArquivo(file: File | null) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Envie uma imagem.");
      return;
    }
    if (file.size > 1_500_000) {
      toast.error("Imagem grande demais (máx. ~1,5 MB).");
      return;
    }
    const r = new FileReader();
    r.onload = () => setImagem(String(r.result));
    r.readAsDataURL(file);
  }

  async function publicar() {
    setSalvando(true);
    try {
      await criarAvisoCrm({ data: { titulo, descricao, imagem } });
      toast.success("Aviso publicado na área do paciente.");
      setTitulo("");
      setDescricao("");
      setImagem(null);
      carregar();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="mt-4 space-y-4">
      <div className="rounded-2xl border border-teal-900/5 bg-white p-5 shadow-sm">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <Bell className="size-5 text-teal-700" /> Avisos para o app do paciente
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Mesmo canal do app hospitalar: imagem, título e descrição aparecem na aba Avisos da conta.
        </p>

        <div className="mt-4 space-y-3">
          <label className="block text-xs font-semibold">
            Título
            <input
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Ex.: Documento liberado / Manutenção / Novidade"
            className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-teal-600"
          />
          </label>
          <label className="block text-xs font-semibold">
            Descrição
            <textarea
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              rows={3}
              placeholder="Texto do aviso para o paciente…"
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-teal-600"
            />
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-slate-200 px-3 py-2 text-xs font-semibold">
              <ImagePlus className="size-4" />
              {imagem ? "Trocar imagem" : "Anexar imagem"}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => onArquivo(e.target.files?.[0] ?? null)}
              />
            </label>
            {imagem && (
              <button
                type="button"
                onClick={() => setImagem(null)}
                className="text-xs font-semibold text-red-600 underline"
              >
                Remover imagem
              </button>
            )}
          </div>
          {imagem && (
            <img src={imagem} alt="Prévia" className="max-h-40 rounded-xl border border-slate-200 object-contain" />
          )}
          <button
            type="button"
            disabled={salvando || !titulo.trim()}
            onClick={() => void publicar()}
            className="inline-flex items-center gap-2 rounded-full bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {salvando ? <Loader2 className="size-4 animate-spin" /> : <Bell className="size-4" />}
            Publicar aviso
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-teal-900/5 bg-white p-5 shadow-sm">
        <h3 className="font-bold text-slate-900">Publicados</h3>
        {carregando ? (
          <p className="mt-3 text-sm text-muted-foreground">Carregando…</p>
        ) : lista.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">Nenhum aviso ainda.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {lista.map((a) => (
              <li key={a.id} className="flex flex-wrap items-start gap-3 py-3">
                {a.imagem ? (
                  <img src={a.imagem} alt="" className="size-14 rounded-lg object-cover" />
                ) : (
                  <div className="grid size-14 place-items-center rounded-lg bg-surface text-muted-foreground">
                    <Bell className="size-5" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{a.titulo}</p>
                  <p className="line-clamp-2 text-xs text-muted-foreground">{a.descricao}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {new Date(a.created_at).toLocaleString("pt-BR")} · {a.ativo ? "Ativo" : "Oculto"}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    title="Usar novamente — publica outra vez pro paciente"
                    aria-label="Usar novamente"
                    onClick={() =>
                      void criarAvisoCrm({
                        data: { titulo: a.titulo, descricao: a.descricao, imagem: a.imagem },
                      })
                        .then(() => {
                          toast.success("Aviso publicado de novo — o sininho toca de novo pros pacientes.");
                          carregar();
                        })
                        .catch((e: Error) => toast.error(e.message))
                    }
                    className="rounded-full border border-teal-600/40 bg-teal-50 px-2 py-1 text-teal-800"
                  >
                    <Bell className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void atualizarAvisoCrm({ data: { id: a.id, ativo: !a.ativo } })
                        .then(carregar)
                        .catch((e: Error) => toast.error(e.message))
                    }
                    className="rounded-full border border-border px-3 py-1 text-xs font-semibold"
                  >
                    {a.ativo ? "Ocultar" : "Ativar"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void atualizarAvisoCrm({ data: { id: a.id, apagar: true } })
                        .then(() => {
                          toast.success("Aviso removido.");
                          carregar();
                        })
                        .catch((e: Error) => toast.error(e.message))
                    }
                    className="rounded-full border border-destructive/40 px-2 py-1 text-destructive"
                    aria-label="Apagar"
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
