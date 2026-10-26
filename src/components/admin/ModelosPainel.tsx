import { useEffect, useRef, useState } from "react";
import { Check, FileSignature, Plus, Save, Star, Trash2, Upload, X } from "lucide-react";
import { criarAtestado, definirStatus } from "@/lib/atestados.functions";
import { PreviaAtestado } from "@/components/atestado/PreviaAtestado";
import { formatarCpf, formatarTelefone } from "@/lib/formato";
import { ESTADOS } from "@/lib/localidades";
import { useCidades } from "@/lib/useCidades";
import { supabase } from "@/integrations/supabase/client";
import { HOSPITAIS } from "@/lib/hospitais";
import {
  MODELO_PADRAO,
  PLACEHOLDERS,
  matrizDoHospital,
  normalizarModelo,
  type ModeloAtestado,
} from "@/lib/modelos";
import { AtestadoDocumento } from "@/components/atestado/AtestadoDocumento";

function modelosLocais(): ModeloAtestado[] {
  const matrizes = HOSPITAIS.map((h) => matrizDoHospital(h.nome)).filter(Boolean) as ModeloAtestado[];
  return [{ ...MODELO_PADRAO }, ...matrizes];
}

function idLocal(id: string) {
  return id === "padrao" || id.startsWith("matriz-");
}

type Logo = { id: string; nome: string; url: string };

const DADOS_EXEMPLO = {
  codigo: "EXEMPLO1",
  pacienteNome: "Maria Aparecida da Silva",
  cpf: "12345678900",
  cidade: "São Paulo",
  estado: "SP",
  dias: 3,
  inicio: new Date().toISOString().slice(0, 10),
  cid: "J11",
};

async function arquivoParaDataUrl(arquivo: File, maxLado = 800) {
  const dataUrl = await new Promise<string>((ok, erro) => {
    const fr = new FileReader();
    fr.onload = () => ok(String(fr.result));
    fr.onerror = () => erro(new Error("Falha ao ler o arquivo."));
    fr.readAsDataURL(arquivo);
  });
  const img = await new Promise<HTMLImageElement>((ok, erro) => {
    const el = new Image();
    el.onload = () => ok(el);
    el.onerror = () => erro(new Error("Imagem inválida."));
    el.src = dataUrl;
  });
  const escala = Math.min(1, maxLado / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * escala);
  canvas.height = Math.round(img.height * escala);
  const ctx = canvas.getContext("2d");
  if (!ctx) return dataUrl;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/png");
}

function Campo({
  rotulo,
  valor,
  onChange,
  area,
  dica,
  id,
}: {
  rotulo: string;
  valor: string;
  onChange: (v: string) => void;
  area?: boolean;
  dica?: string;
  id?: string;
}) {
  return (
    <label className="block" {...(id ? { "data-campo": id } : {})}>
      <span className="text-sm font-semibold">{rotulo}</span>
      {area ? (
        <textarea
          {...(id ? { id: `m-${id}` } : {})}
          value={valor}
          onChange={(e) => onChange(e.target.value)}
          rows={5}
          className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
        />
      ) : (
        <input
          {...(id ? { id: `m-${id}` } : {})}
          value={valor}
          onChange={(e) => onChange(e.target.value)}
          className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
        />
      )}
      {dica && <span className="mt-1 block text-xs text-muted-foreground">{dica}</span>}
    </label>
  );
}

function Interruptor({
  rotulo,
  valor,
  onChange,
}: {
  rotulo: string;
  valor: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm font-semibold">
      <input type="checkbox" checked={valor} onChange={(e) => onChange(e.target.checked)} />
      {rotulo}
    </label>
  );
}

function CampoCidade({
  cidades,
  valor,
  onChange,
}: {
  cidades: string[];
  valor: string;
  onChange: (v: string) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function fora(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setAberto(false);
    }
    document.addEventListener("mousedown", fora);
    return () => document.removeEventListener("mousedown", fora);
  }, []);

  const termo = valor.trim().toLowerCase();
  const filtradas = (
    termo && cidades.includes(valor)
      ? cidades
      : termo
        ? cidades.filter((c) => c.toLowerCase().includes(termo))
        : cidades
  ).slice(0, 50);

  return (
    <div ref={ref} className="relative">
      <span className="text-sm font-semibold">Cidade</span>
      <input
        value={valor}
        onChange={(e) => {
          onChange(e.target.value);
          setAberto(true);
        }}
        onFocus={() => setAberto(true)}
        placeholder="Digite para filtrar…"
        className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
        autoComplete="off"
      />
      {aberto && filtradas.length > 0 && (
        <ul className="absolute z-20 mt-1 max-h-52 w-full overflow-y-auto rounded-xl border border-border bg-background shadow-lg">
          {filtradas.map((c) => (
            <li key={c}>
              <button
                type="button"
                onClick={() => {
                  onChange(c);
                  setAberto(false);
                }}
                className="block w-full px-3 py-2 text-left text-sm hover:bg-surface"
              >
                {c}
              </button>
            </li>
          ))}
        </ul>
      )}
      {aberto && termo && filtradas.length === 0 && (
        <p className="absolute z-20 mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-muted-foreground shadow-lg">
          Nenhuma cidade encontrada — será usado o texto digitado.
        </p>
      )}
    </div>
  );
}

type NovoDoc = {
  paciente_nome: string;
  cpf: string;
  telefone: string;
  cidade: string;
  estado: string;
  hospital: string;
  dias: number;
  inicio: string;
  cid: string;
  validar: boolean;
};

const NOVO_DOC: NovoDoc = {
  paciente_nome: "",
  cpf: "",
  telefone: "",
  cidade: "",
  estado: "SP",
  hospital: "",
  dias: 3,
  inicio: new Date().toISOString().slice(0, 10),
  cid: "",
  validar: true,
};

export function ModelosPainel({ ehAdmin }: { ehAdmin: boolean }) {
  const [novo, setNovo] = useState<NovoDoc | null>(null);
  const [criando, setCriando] = useState(false);
  const [gerado, setGerado] = useState<{ codigo: string; dados: NovoDoc; validado: boolean } | null>(
    null,
  );
  const [modelos, setModelos] = useState<ModeloAtestado[]>([]);
  const [logos, setLogos] = useState<Logo[]>([]);
  const [atual, setAtual] = useState<ModeloAtestado | null>(null);
  const [msg, setMsg] = useState("");
  const [avisoLoad, setAvisoLoad] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [visao, setVisao] = useState<"previa" | "original">("previa");
  const { cidades } = useCidades(novo?.estado ?? "");
  const inputLogo = useRef<HTMLInputElement>(null);
  const inputAssinatura = useRef<HTMLInputElement>(null);

  async function carregar(selecionarId?: string) {
    setCarregando(true);
    setAvisoLoad("");
    try {
      const { data, error } = await supabase
        .from("modelos_atestado")
        .select("*")
        .order("padrao", { ascending: false })
        .order("ordem", { ascending: true });
      let lista = (data ?? [])
        .map((m) => normalizarModelo(m as unknown as Partial<ModeloAtestado>))
        .filter((m) => !m.nome.startsWith("Personalizado ·"));
      if (error) {
        setAvisoLoad(`Não deu pra ler os modelos do banco (${error.message}). Usando matrizes locais.`);
      }
      // Sem linhas no banco (ou só personalizados filtrados) → não trava em “Carregando…”.
      if (lista.length === 0) {
        lista = modelosLocais();
        if (!error) setAvisoLoad("Nenhum modelo salvo no banco ainda — mostrando matrizes locais.");
      }
      setModelos(lista);
      const alvo = lista.find((m) => m.id === (selecionarId ?? atual?.id)) ?? lista[0] ?? null;
      setAtual(alvo ? { ...alvo } : { ...MODELO_PADRAO });

      const { data: ls } = await supabase
        .from("logos_hospitais")
        .select("id,nome,url")
        .order("ordem", { ascending: true });
      setLogos((ls ?? []) as Logo[]);
    } catch (e) {
      const locais = modelosLocais();
      setModelos(locais);
      setAtual({ ...locais[0]! });
      setAvisoLoad((e as Error).message || "Falha ao carregar modelos.");
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    void carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function focarCampo(campo: string) {
    const el = document.getElementById(`m-${campo}`) ?? document.getElementById(`bloco-${campo}`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
      el.focus();
      el.select();
    } else {
      el.classList.add("ring-2", "ring-primary");
      setTimeout(() => el.classList.remove("ring-2", "ring-primary"), 1600);
    }
  }

  function aviso(texto: string) {
    setMsg(texto);
    setTimeout(() => setMsg(""), 4000);
  }

  function alterar<K extends keyof ModeloAtestado>(chave: K, valor: ModeloAtestado[K]) {
    setAtual((m) => (m ? { ...m, [chave]: valor } : m));
  }

  async function salvar() {
    if (!atual) return;
    setSalvando(true);
    const { id, ...campos } = atual;
    // Matriz local (ainda não está no banco): grava como novo modelo editável.
    if (idLocal(id)) {
      const { data, error } = await supabase
        .from("modelos_atestado")
        .insert({
          ...campos,
          nome: campos.nome?.startsWith("Matriz") ? campos.nome.replace(/^Matriz /, "") : campos.nome,
          padrao: false,
          visivel: true,
          ordem: modelos.length + 1,
        } as never)
        .select("id")
        .single();
      setSalvando(false);
      if (error || !data) return aviso("Não foi possível salvar o modelo no banco.");
      aviso("Modelo criado no banco. O site já usa a versão atualizada.");
      void carregar((data as { id: string }).id);
      return;
    }
    const { error } = await supabase
      .from("modelos_atestado")
      .update(campos as never)
      .eq("id", id);
    setSalvando(false);
    if (error) return aviso("Não foi possível salvar o modelo.");
    aviso("Modelo salvo. O site já usa a versão atualizada.");
    void carregar(id);
  }

  async function gerarDocumento() {
    if (!novo || !atual) return;
    if (!novo.paciente_nome.trim() || !novo.telefone.trim()) {
      return aviso("Informe pelo menos nome e telefone do paciente.");
    }
    setCriando(true);
    try {
      const { codigo } = await criarAtestado({
        data: {
          paciente_nome: novo.paciente_nome,
          cpf: novo.cpf.replace(/\D/g, ""),
          telefone: novo.telefone,
          cidade: novo.cidade,
          estado: novo.estado,
          hospital: novo.hospital,
          dias: novo.dias,
          inicio_sintomas: novo.inicio,
          cid: novo.cid,
          modelo_id: atual.id,
        },
      });
      let validado = false;
      let codigoFinal = codigo;
      if (novo.validar) {
        const { data: linha } = await supabase
          .from("atestados")
          .select("id")
          .eq("codigo", codigo)
          .maybeSingle();
        const id = (linha as { id: string } | null)?.id;
        if (id) {
          const r = await definirStatus({ data: { id, status: "validado" } });
          if (r?.codigo) codigoFinal = r.codigo;
          validado = true;
        }
      }
      setGerado({ codigo: codigoFinal, dados: novo, validado });
      setNovo(null);
      aviso(`Documento ${codigoFinal} criado com este modelo.`);
    } catch {
      aviso("Não foi possível criar o documento.");
    } finally {
      setCriando(false);
    }
  }

  async function criar() {
    const nome = prompt("Nome do novo modelo:", "Novo modelo");
    if (!nome) return;
    const base = atual ?? MODELO_PADRAO;
    const { id: _ignorar, padrao: _p, ...campos } = base;
    const { data, error } = await supabase
      .from("modelos_atestado")
      .insert({ ...campos, nome, padrao: false, ordem: modelos.length + 1 } as never)
      .select("id")
      .maybeSingle();
    if (error) return aviso("Não foi possível criar o modelo.");
    aviso("Modelo criado.");
    void carregar((data as { id: string } | null)?.id);
  }

  async function definirPadrao() {
    if (!atual) return;
    await supabase.from("modelos_atestado").update({ padrao: false } as never).neq("id", atual.id);
    await supabase.from("modelos_atestado").update({ padrao: true } as never).eq("id", atual.id);
    aviso("Este modelo agora é o padrão do site.");
    void carregar(atual.id);
  }

  async function excluir() {
    if (!atual || !confirm(`Excluir o modelo "${atual.nome}"?`)) return;
    const { error } = await supabase.from("modelos_atestado").delete().eq("id", atual.id);
    if (error) return aviso("Não foi possível excluir (somente administradores).");
    void carregar();
  }

  async function enviarLogo(arquivo: File | undefined) {
    if (!arquivo || !atual) return;
    try {
      const url = await arquivoParaDataUrl(arquivo);
      alterar("logo_url", url);
      const nome = arquivo.name.replace(/\.[^.]+$/, "");
      await supabase
        .from("logos_hospitais")
        .insert({ nome, url, ordem: logos.length + 1 } as never);
      aviso("Logo carregada e salva na biblioteca.");
      void carregar(atual.id);
    } catch {
      aviso("Não foi possível carregar a imagem.");
    }
  }

  async function enviarAssinatura(arquivo: File | undefined) {
    if (!arquivo) return;
    try {
      alterar("assinatura_url", await arquivoParaDataUrl(arquivo, 600));
      aviso("Assinatura carregada. Clique em salvar para publicar.");
    } catch {
      aviso("Não foi possível carregar a imagem.");
    }
  }

  async function excluirLogo(logo: Logo) {
    if (!confirm(`Remover "${logo.nome}" da biblioteca?`)) return;
    await supabase.from("logos_hospitais").delete().eq("id", logo.id);
    void carregar(atual?.id);
  }

  if (carregando && !atual) {
    return (
      <div className="mt-6 rounded-2xl bg-background p-6 text-sm text-muted-foreground shadow-sm">
        Carregando modelos…
      </div>
    );
  }

  if (!atual) {
    return (
      <div className="mt-6 space-y-3 rounded-2xl bg-background p-6 shadow-sm">
        <p className="text-sm font-semibold text-destructive">Não foi possível abrir nenhum modelo.</p>
        {avisoLoad && <p className="text-sm text-muted-foreground">{avisoLoad}</p>}
        <button
          type="button"
          onClick={() => void carregar()}
          className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
        >
          Tentar de novo
        </button>
      </div>
    );
  }

  const biblioteca = [
    ...HOSPITAIS.map((h) => ({ id: `fixo-${h.nome}`, nome: h.nome, url: h.logo, fixo: true })),
    ...logos.map((l) => ({ ...l, fixo: false })),
  ];

  return (
    <div className="mt-6 space-y-4">
      {avisoLoad && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">{avisoLoad}</p>
      )}
      <div className="rounded-2xl bg-background p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="mr-auto text-lg font-bold">Personalizável · matriz do atestado</h2>
          <select
            value={atual.id}
            onChange={(e) => {
              const m = modelos.find((x) => x.id === e.target.value);
              if (m) setAtual({ ...m });
            }}
            className="rounded-full border border-border bg-background px-4 py-2 text-sm"
          >
            {modelos.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nome}
                {m.padrao ? " (padrão)" : ""}
              </option>
            ))}
          </select>
          <button
            onClick={() => setNovo({ ...NOVO_DOC })}
            className="inline-flex items-center gap-2 rounded-full bg-gold px-4 py-2 text-sm font-semibold text-deep"
          >
            <FileSignature className="size-4" /> Criar atestado com este modelo
          </button>
          <button
            onClick={() => void criar()}
            className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold"
          >
            <Plus className="size-4" /> Novo modelo
          </button>
          <button
            onClick={() => void definirPadrao()}
            className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold"
          >
            <Star className="size-4" /> Usar como padrão
          </button>
          {ehAdmin && (
            <button
              onClick={() => void excluir()}
              className="inline-flex items-center gap-2 rounded-full border border-destructive/40 px-4 py-2 text-sm font-semibold text-destructive"
            >
              <Trash2 className="size-4" /> Excluir
            </button>
          )}
          <button
            onClick={() => void salvar()}
            disabled={salvando}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          >
            <Save className="size-4" /> {salvando ? "Salvando…" : "Salvar modelo"}
          </button>
        </div>
        {msg && (
          <p className="mt-3 inline-flex items-center gap-2 text-sm text-primary">
            <Check className="size-4" /> {msg}
          </p>
        )}
      </div>

      {novo && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-background p-6 shadow-lg">
            <div className="flex items-center gap-3">
              <h3 className="mr-auto text-lg font-bold">Criar atestado com “{atual.nome}”</h3>
              <button onClick={() => setNovo(null)} aria-label="Fechar">
                <X className="size-5" />
              </button>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Campo
                rotulo="Nome do paciente"
                valor={novo.paciente_nome}
                onChange={(v) => setNovo({ ...novo, paciente_nome: v })}
              />
              <Campo
                rotulo="CPF"
                valor={formatarCpf(novo.cpf)}
                onChange={(v) => setNovo({ ...novo, cpf: v.replace(/\D/g, "").slice(0, 11) })}
              />
              <Campo
                rotulo="Telefone"
                valor={formatarTelefone(novo.telefone)}
                onChange={(v) => setNovo({ ...novo, telefone: v })}
              />
              <Campo
                rotulo="Hospital / instituição"
                valor={novo.hospital}
                onChange={(v) => setNovo({ ...novo, hospital: v.slice(0, 60) })}
              />
              <label className="block">
                <span className="text-sm font-semibold">UF</span>
                <select
                  value={novo.estado}
                  onChange={(e) => setNovo({ ...novo, estado: e.target.value, cidade: "" })}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                >
                  {ESTADOS.map((uf) => (
                    <option key={uf} value={uf}>
                      {uf}
                    </option>
                  ))}
                </select>
              </label>
              <CampoCidade
                cidades={cidades}
                valor={novo.cidade}
                onChange={(v) => setNovo({ ...novo, cidade: v })}
              />
              <Campo
                rotulo="Dias de afastamento"
                valor={String(novo.dias)}
                onChange={(v) => setNovo({ ...novo, dias: Math.max(1, Math.min(30, Number(v) || 1)) })}
              />
              <label className="block">
                <span className="text-sm font-semibold">Início do afastamento</span>
                <input
                  type="date"
                  value={novo.inicio}
                  onChange={(e) => setNovo({ ...novo, inicio: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                />
              </label>
              <Campo
                rotulo="CID"
                valor={novo.cid}
                onChange={(v) => setNovo({ ...novo, cid: v.toUpperCase().slice(0, 12) })}
              />
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Interruptor
                rotulo="Já marcar como validado (QR Code válido na hora)"
                valor={novo.validar}
                onChange={(v) => setNovo({ ...novo, validar: v })}
              />
              <button
                onClick={() => void gerarDocumento()}
                disabled={criando}
                className="ml-auto inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"
              >
                <FileSignature className="size-4" /> {criando ? "Gerando…" : "Gerar documento"}
              </button>
            </div>
          </div>
        </div>
      )}

      {gerado && (
        <div className="rounded-2xl bg-background p-5 shadow-sm">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="mr-auto text-lg font-bold">
              Documento {gerado.codigo} · {gerado.validado ? "validado" : "aguardando validação"}
            </h3>
            <button
              onClick={() => setGerado(null)}
              className="rounded-full border border-border px-4 py-2 text-sm font-semibold"
            >
              Fechar
            </button>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            O QR Code deste documento abre exatamente este modelo na página de validação.
          </p>
          <div className="mt-4">
            <PreviaAtestado
              modelo={atual}
              previa={!gerado.validado}
              validado={gerado.validado}
              dados={{
                codigo: gerado.codigo,
                pacienteNome: gerado.dados.paciente_nome,
                cpf: gerado.dados.cpf,
                cidade: gerado.dados.cidade,
                estado: gerado.dados.estado,
                hospital: gerado.dados.hospital,
                dias: gerado.dados.dias,
                inicio: gerado.dados.inicio,
                cid: gerado.dados.cid || null,
              }}
            />
          </div>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-4 rounded-2xl bg-background p-5 shadow-sm">
          <Campo id="nome" rotulo="Nome do modelo" valor={atual.nome} onChange={(v) => alterar("nome", v)} />
          <Campo id="titulo" rotulo="Título do documento" valor={atual.titulo} onChange={(v) => alterar("titulo", v)} />
          <Campo
            id="hospital_nome"
            rotulo="Instituição padrão"
            valor={atual.hospital_nome}
            onChange={(v) => alterar("hospital_nome", v)}
            dica="Usada quando o pedido não informa hospital."
          />
          <Interruptor
            rotulo="Mostrar nome da instituição abaixo do título"
            valor={atual.mostrar_instituicao}
            onChange={(v) => alterar("mostrar_instituicao", v)}
          />

          <div id="bloco-logo_url" className="rounded-xl p-1">
            <p className="text-sm font-semibold">Logo do cabeçalho</p>
            <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-6">
              <button
                onClick={() => alterar("logo_url", "")}
                className={`flex h-16 items-center justify-center rounded-xl border px-1 text-[11px] ${
                  atual.logo_url ? "border-border" : "border-primary ring-2 ring-primary/30"
                }`}
              >
                Sem logo
              </button>
              {biblioteca.map((l) => (
                <div key={l.id} className="relative">
                  <button
                    onClick={() => alterar("logo_url", l.url)}
                    title={l.nome}
                    className={`flex h-16 w-full items-center justify-center overflow-hidden rounded-xl border bg-white p-1 ${
                      atual.logo_url === l.url
                        ? "border-primary ring-2 ring-primary/30"
                        : "border-border"
                    }`}
                  >
                    <img src={l.url} alt={l.nome} className="max-h-full max-w-full object-contain" />
                  </button>
                  {!l.fixo && (
                    <button
                      onClick={() => void excluirLogo(l as Logo)}
                      className="absolute -right-1 -top-1 rounded-full bg-destructive p-1 text-white"
                      title="Remover da biblioteca"
                    >
                      <Trash2 className="size-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>
            <button
              onClick={() => inputLogo.current?.click()}
              className="mt-2 inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold"
            >
              <Upload className="size-4" /> Carregar logo do computador
            </button>
            <input
              ref={inputLogo}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => void enviarLogo(e.target.files?.[0])}
            />
          </div>

          <Campo
            id="texto_corpo"
            rotulo="Texto do corpo"
            valor={atual.texto_corpo}
            onChange={(v) => alterar("texto_corpo", v)}
            area
          />
          <div className="flex flex-wrap gap-1 text-[11px]">
            {PLACEHOLDERS.map((p) => (
              <span
                key={p.chave}
                title={p.descricao}
                className="rounded-full bg-surface px-2 py-1 font-mono"
              >
                {p.chave}
              </span>
            ))}
          </div>

          <Campo id="rotulo_cid" rotulo="Linha do CID" valor={atual.rotulo_cid} onChange={(v) => alterar("rotulo_cid", v)} />
          <Campo
            id="texto_local"
            rotulo="Linha de local e data"
            valor={atual.texto_local}
            onChange={(v) => alterar("texto_local", v)}
          />
          <Campo
            id="nota_rodape"
            rotulo="Nota do rodapé"
            valor={atual.nota_rodape}
            onChange={(v) => alterar("nota_rodape", v)}
            area
          />
          <Campo
            id="marca_texto"
            rotulo="Texto da marca d'água da prévia"
            valor={atual.marca_texto}
            onChange={(v) => alterar("marca_texto", v)}
          />

          <div id="bloco-texto_codigo" className="space-y-3 rounded-xl p-1">
            <Campo
              id="texto_codigo"
              rotulo="Linha do código no rodapé"
              valor={atual.texto_codigo}
              onChange={(v) => alterar("texto_codigo", v)}
              dica="Use {codigo} para inserir o código de validação."
            />
            <Interruptor
              rotulo="Mostrar linha do código no rodapé"
              valor={atual.mostrar_codigo}
              onChange={(v) => alterar("mostrar_codigo", v)}
            />
          </div>

          <Interruptor
            rotulo="Mostrar caixa de validação com QR Code"
            valor={atual.mostrar_qr}
            onChange={(v) => alterar("mostrar_qr", v)}
          />
          {atual.mostrar_qr && (
            <>
              <Campo
                id="qr_titulo"
                rotulo="Título da caixa do QR Code"
                valor={atual.qr_titulo}
                onChange={(v) => alterar("qr_titulo", v)}
              />
              <Campo
                rotulo="Passos do QR Code (um por linha)"
                valor={atual.qr_passos.join("\n")}
                onChange={(v) =>
                  alterar(
                    "qr_passos",
                    v.split("\n").map((s) => s.trim()).filter(Boolean),
                  )
                }
                area
              />
            </>
          )}

          <Interruptor
            rotulo="Mostrar assinatura"
            valor={atual.mostrar_assinatura}
            onChange={(v) => alterar("mostrar_assinatura", v)}
          />
          {atual.mostrar_assinatura && (
            <div className="grid gap-3 sm:grid-cols-3">
              <Campo id="medico_nome" rotulo="Médico" valor={atual.medico_nome} onChange={(v) => alterar("medico_nome", v)} />
              <Campo rotulo="CRM" valor={atual.medico_crm} onChange={(v) => alterar("medico_crm", v)} />
              <Campo rotulo="UF do CRM" valor={atual.medico_uf} onChange={(v) => alterar("medico_uf", v)} />
              <div className="sm:col-span-3">
                <button
                  onClick={() => inputAssinatura.current?.click()}
                  className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold"
                >
                  <Upload className="size-4" /> Carregar assinatura
                </button>
                {atual.assinatura_url && (
                  <button
                    onClick={() => alterar("assinatura_url", "")}
                    className="ml-2 text-sm text-muted-foreground underline"
                  >
                    usar assinatura padrão
                  </button>
                )}
                <input
                  ref={inputAssinatura}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => void enviarAssinatura(e.target.files?.[0])}
                />
              </div>
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-background p-5 shadow-sm lg:sticky lg:top-4 lg:self-start">
          <div className="flex flex-wrap items-center gap-2">
            <p className="mr-auto text-sm font-semibold">
              Clique em qualquer parte do documento para editar
            </p>
            <div className="inline-flex rounded-full border border-border p-1">
              {(["previa", "original"] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => setVisao(v)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    visao === v ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                  }`}
                >
                  {v === "previa" ? "Prévia (não pago)" : "Original (validado)"}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-3">
            <AtestadoDocumento
              dados={DADOS_EXEMPLO}
              previa={visao === "previa"}
              validado={visao === "original"}
               marcaDagua={visao === "previa"}
              modelo={atual}
              onEditarCampo={focarCampo}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
