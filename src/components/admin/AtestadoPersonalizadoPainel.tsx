import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Search, Send, Trash2, Upload, Wand2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PreviaAtestado } from "@/components/atestado/PreviaAtestado";
import { CampoCid } from "@/components/CampoCid";
import { formatarCpf, formatarTelefone } from "@/lib/formato";
import { HOSPITAIS } from "@/lib/hospitais";
import { MODELO_PADRAO, matrizDoHospital, normalizarModelo, type ModeloAtestado } from "@/lib/modelos";
import { buscarPacientes, enviarPersonalizado, type PacienteEncontrado } from "@/lib/personalizado.functions";

const hoje = () => new Date().toISOString().slice(0, 10);
function agora() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

const input = "mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm";

export function AtestadoPersonalizadoPainel() {
  const [bases, setBases] = useState<ModeloAtestado[]>([]);
  const [baseId, setBaseId] = useState("");
  const [modelo, setModelo] = useState<ModeloAtestado>(MODELO_PADRAO);
  const [termo, setTermo] = useState("");
  const [buscando, setBuscando] = useState(false);
  const [resultados, setResultados] = useState<PacienteEncontrado[]>([]);
  const [cliente, setCliente] = useState<PacienteEncontrado | null>(null);
  const [p, setP] = useState({
    nome: "", cpf: "", nascimento: "", telefone: "", cidade: "", estado: "SP",
    dias: 1, inicio: hoje(), cid: "", emitidoEm: agora(),
  });
  const [valor, setValor] = useState("0");
  const [pago, setPago] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [msg, setMsg] = useState("");
  const [codigoCriado, setCodigoCriado] = useState("");
  const inputLogo = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void supabase
      .from("modelos_atestado")
      .select("*")
      .eq("visivel", true)
      .order("ordem", { ascending: true })
      .then(({ data }) => {
        const doBanco = (data ?? [])
          .map((m) => normalizarModelo(m as unknown as Partial<ModeloAtestado>))
          .filter((m) => !m.nome.startsWith("Personalizado ·"));
        const matrizes = HOSPITAIS.map((h) => matrizDoHospital(h.nome)).filter(Boolean) as ModeloAtestado[];
        const lista = [...matrizes, ...doBanco];
        setBases(lista);
        if (lista[0]) {
          setBaseId(lista[0].id);
          setModelo({ ...lista[0] });
        }
      });
  }, []);

  function escolherBase(id: string) {
    setBaseId(id);
    const b = bases.find((x) => x.id === id);
    if (b) setModelo({ ...b });
  }

  function m<K extends keyof ModeloAtestado>(k: K, v: ModeloAtestado[K]) {
    setModelo((x) => ({ ...x, [k]: v }));
  }

  async function buscar() {
    setBuscando(true);
    try {
      setResultados(await buscarPacientes({ data: { termo } }));
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBuscando(false);
    }
  }

  function selecionar(c: PacienteEncontrado) {
    setCliente(c);
    setResultados([]);
    setP((x) => ({ ...x, nome: x.nome || c.nome, cpf: x.cpf || (c.cpf ? formatarCpf(c.cpf) : "") }));
  }

  function carregarLogo(file: File | undefined) {
    if (!file) return;
    if (file.size > 500_000) return setMsg("Logo muito grande (máx. 500 KB).");
    const r = new FileReader();
    r.onload = () => m("logo_url", String(r.result));
    r.readAsDataURL(file);
  }

  async function enviar() {
    setMsg("");
    if (!cliente) return setMsg("Procure e selecione o paciente pelo CPF ou nome.");
    setEnviando(true);
    try {
      const { id: _id, nome: _n, padrao: _p, ordem: _o, visivel: _v, ...campos } = modelo;
      const { codigo } = await enviarPersonalizado({
        data: {
          clienteId: cliente.user_id,
          paciente: p,
          modelo: campos as unknown as Record<string, string | boolean | string[] | number | null>,
          valor: Number(valor.replace(",", ".")) || 0,
          pago,
        },
      });
      setCodigoCriado(codigo);
      setMsg(`Atestado ${codigo} enviado para a conta de ${cliente.nome || cliente.email}. O paciente foi avisado no chat.`);
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  const dados = useMemo(
    () => ({
      codigo: codigoCriado || "PREVIA00",
      pacienteNome: p.nome || "Nome do paciente",
      cpf: p.cpf || undefined,
      nascimento: p.nascimento || null,
      cidade: p.cidade || undefined,
      estado: p.estado || undefined,
      hospital: modelo.hospital_nome,
      dias: p.dias,
      inicio: p.inicio,
      cid: p.cid || null,
      medicoNome: modelo.medico_nome || null,
      medicoCrm: modelo.medico_crm || null,
      medicoUf: modelo.medico_uf || null,
      emitidoEm: p.emitidoEm ? new Date(p.emitidoEm).toISOString() : null,
    }),
    [p, modelo, codigoCriado],
  );

  const texto = (k: keyof ModeloAtestado, rotulo: string, area = false) => (
    <label className="block">
      <span className="text-sm font-semibold">{rotulo}</span>
      {area ? (
        <textarea rows={4} value={String(modelo[k] ?? "")} onChange={(e) => m(k, e.target.value as never)} className={input} />
      ) : (
        <input value={String(modelo[k] ?? "")} onChange={(e) => m(k, e.target.value as never)} className={input} />
      )}
    </label>
  );

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1fr]">
      <div className="space-y-5">
        <section className="rounded-2xl bg-background p-5 shadow-sm">
          <h2 className="flex items-center gap-2 text-lg font-bold"><Wand2 className="size-5 text-primary" /> Atestado personalizado</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Escolha uma matriz pronta, edite a logo e os textos, e envie direto para a conta do paciente.
          </p>

          <p className="mt-4 text-sm font-semibold">1. Paciente (busque pelo CPF — ou nome/e-mail)</p>
          <div className="mt-1 flex gap-2">
            <input
              value={termo}
              onChange={(e) => setTermo(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void buscar()}
              placeholder="CPF, nome ou e-mail"
              className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-sm"
            />
            <button onClick={() => void buscar()} className="flex items-center gap-1 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground">
              {buscando ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />} Buscar
            </button>
          </div>
          {resultados.length > 0 && (
            <ul className="mt-2 divide-y divide-border rounded-xl border border-border">
              {resultados.map((r) => (
                <li key={r.user_id}>
                  <button onClick={() => selecionar(r)} className="w-full px-3 py-2 text-left text-sm hover:bg-surface">
                    <span className="font-semibold">{r.nome || "(sem nome)"}</span>
                    <span className="ml-2 text-xs text-muted-foreground">{r.email}{r.cpf ? ` · CPF ${formatarCpf(r.cpf)}` : ""}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {cliente && (
            <p className="mt-2 rounded-xl bg-primary/10 px-3 py-2 text-sm">
              Enviando para: <b>{cliente.nome || cliente.email}</b> ({cliente.email})
              <button onClick={() => setCliente(null)} className="ml-2 text-xs underline">trocar</button>
            </p>
          )}
          <p className="mt-2 text-xs text-muted-foreground">O paciente precisa ter conta no site (entrar com Google).</p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="block sm:col-span-2"><span className="text-sm font-semibold">Nome no atestado</span>
              <input value={p.nome} onChange={(e) => setP({ ...p, nome: e.target.value })} className={input} /></label>
            <label className="block"><span className="text-sm font-semibold">CPF</span>
              <input value={p.cpf} onChange={(e) => setP({ ...p, cpf: formatarCpf(e.target.value) })} className={input} /></label>
            <label className="block"><span className="text-sm font-semibold">Telefone</span>
              <input value={p.telefone} onChange={(e) => setP({ ...p, telefone: formatarTelefone(e.target.value) })} className={input} /></label>
            <label className="block"><span className="text-sm font-semibold">Nascimento</span>
              <input type="date" value={p.nascimento} onChange={(e) => setP({ ...p, nascimento: e.target.value })} className={input} /></label>
            <label className="block"><span className="text-sm font-semibold">Emissão</span>
              <input type="datetime-local" value={p.emitidoEm} onChange={(e) => setP({ ...p, emitidoEm: e.target.value })} className={input} /></label>
            <label className="block"><span className="text-sm font-semibold">Cidade</span>
              <input value={p.cidade} onChange={(e) => setP({ ...p, cidade: e.target.value })} className={input} /></label>
            <label className="block"><span className="text-sm font-semibold">UF</span>
              <input value={p.estado} maxLength={2} onChange={(e) => setP({ ...p, estado: e.target.value.toUpperCase() })} className={input} /></label>
            <label className="block"><span className="text-sm font-semibold">Dias</span>
              <input type="number" min={1} max={30} value={p.dias} onChange={(e) => setP({ ...p, dias: Number(e.target.value) || 1 })} className={input} /></label>
            <label className="block"><span className="text-sm font-semibold">Início</span>
              <input type="date" value={p.inicio} onChange={(e) => setP({ ...p, inicio: e.target.value })} className={input} /></label>
            <label className="block sm:col-span-2"><span className="text-sm font-semibold">CID</span>
              <CampoCid value={p.cid} onChange={(cid) => setP({ ...p, cid })} /></label>
          </div>
        </section>

        <section className="rounded-2xl bg-background p-5 shadow-sm">
          <p className="text-sm font-semibold">2. Modelo e textos</p>
          <label className="mt-2 block">
            <span className="text-sm">Começar a partir de</span>
            <select value={baseId} onChange={(e) => escolherBase(e.target.value)} className={input}>
              {bases.map((b) => <option key={b.id} value={b.id}>{b.nome}</option>)}
            </select>
          </label>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            {modelo.logo_url ? (
              <img src={modelo.logo_url} alt="Logo" className="h-14 max-w-[160px] rounded border border-border object-contain p-1" />
            ) : (
              <span className="rounded border border-dashed border-border px-3 py-4 text-xs text-muted-foreground">Sem logo</span>
            )}
            <input ref={inputLogo} type="file" accept="image/*" hidden onChange={(e) => carregarLogo(e.target.files?.[0])} />
            <button onClick={() => inputLogo.current?.click()} className="flex items-center gap-1 rounded-full border border-border px-3 py-1.5 text-xs font-semibold">
              <Upload className="size-3.5" /> Trocar logo
            </button>
            {modelo.logo_url && (
              <button onClick={() => m("logo_url", "")} className="flex items-center gap-1 rounded-full border border-destructive/40 px-3 py-1.5 text-xs font-semibold text-destructive">
                <Trash2 className="size-3.5" /> Remover logo
              </button>
            )}
          </div>

          <div className="mt-4 grid gap-3">
            {texto("hospital_nome", "Instituição")}
            {texto("titulo", "Título")}
            {texto("texto_corpo", "Texto principal (use {paciente}, {dias}, {inicio}, {cid}…)", true)}
            {texto("rotulo_cid", "Rótulo do CID")}
            {texto("texto_local", "Texto de local/data")}
            {texto("nota_rodape", "Nota de rodapé", true)}
            <div className="grid gap-3 sm:grid-cols-3">
              {texto("medico_nome", "Médico")}
              {texto("medico_crm", "CRM")}
              {texto("medico_uf", "UF do CRM")}
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={modelo.mostrar_assinatura} onChange={(e) => m("mostrar_assinatura", e.target.checked)} />
              Mostrar assinatura
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={modelo.mostrar_instituicao} onChange={(e) => m("mostrar_instituicao", e.target.checked)} />
              Mostrar instituição
            </label>
          </div>
        </section>

        <section className="rounded-2xl bg-background p-5 shadow-sm">
          <p className="text-sm font-semibold">3. Enviar para o paciente</p>
          <div className="mt-2 flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={pago} onChange={(e) => setPago(e.target.checked)} />
              Paciente já pagou (libera na hora)
            </label>
            {!pago && (
              <label className="text-sm">Valor a cobrar (R$)
                <input value={valor} onChange={(e) => setValor(e.target.value)} inputMode="decimal" className="ml-2 w-24 rounded-xl border border-border px-2 py-1" />
              </label>
            )}
          </div>
          <button
            onClick={() => void enviar()}
            disabled={enviando}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {enviando ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
            Enviar para a conta do paciente
          </button>
          {msg && <p className="mt-2 text-sm font-semibold text-primary">{msg}</p>}
        </section>
      </div>

      <div className="lg:sticky lg:top-4 lg:self-start">
        <p className="mb-2 text-sm font-semibold">
          {codigoCriado
            ? `Atestado ${codigoCriado} criado — use "Baixar PDF válido" abaixo para salvar no computador`
            : "Prévia (após enviar, o PDF do atestado criado fica disponível para baixar aqui)"}
        </p>
        <PreviaAtestado dados={dados} previa={false} validado modelo={modelo} />
      </div>
    </div>
  );
}
