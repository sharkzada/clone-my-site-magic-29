import { useEffect, useMemo, useState } from "react";
import { FileSignature, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { criarAtestado, definirStatus } from "@/lib/atestados.functions";
import { PreviaAtestado } from "@/components/atestado/PreviaAtestado";
import { formatarCpf, formatarTelefone } from "@/lib/formato";
import { buscarCep, formatarCep } from "@/lib/viacep";

import { CampoUf, CampoCidade } from "@/components/CampoBusca";
import { CampoCid } from "@/components/CampoCid";
import { normalizarModelo, type ModeloAtestado } from "@/lib/modelos";

const PREFIXO_RJ = "RJ — ";

type Form = {
  paciente_nome: string;
  cpf: string;
  nascimento: string;
  endereco: string;
  cep: string;
  telefone: string;
  cidade: string;
  estado: string;
  dias: number;
  inicio: string;
  emitidoEm: string;
  cid: string;
  validar: boolean;
};

function agoraInput(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const VAZIO: Form = {
  paciente_nome: "",
  cpf: "",
  nascimento: "",
  endereco: "",
  cep: "",
  telefone: "",
  cidade: "",
  estado: "RJ",
  dias: 3,
  inicio: new Date().toISOString().slice(0, 10),
  emitidoEm: agoraInput(),
  cid: "",
  validar: true,
};

export function AtestadoRjPainel() {
  const [modelos, setModelos] = useState<ModeloAtestado[]>([]);
  const [modeloId, setModeloId] = useState("");
  const [form, setForm] = useState<Form>(VAZIO);
  const [criando, setCriando] = useState(false);
  const [msg, setMsg] = useState("");
  const [gerado, setGerado] = useState<{ codigo: string; validado: boolean; dados: Form } | null>(
    null,
  );
  const [buscandoCep, setBuscandoCep] = useState(false);
  const [cepMsg, setCepMsg] = useState("");

  async function aoDigitarCep(valor: string) {
    const formatado = formatarCep(valor);
    setForm((f) => ({ ...f, cep: formatado }));
    const digitos = formatado.replace(/\D/g, "");
    if (digitos.length !== 8) {
      setCepMsg("");
      return;
    }
    setBuscandoCep(true);
    const dados = await buscarCep(digitos);
    setBuscandoCep(false);
    if (!dados) {
      setCepMsg("CEP não encontrado");
      return;
    }
    setCepMsg(`${dados.cidade} - ${dados.uf}`);
    setForm((f) => ({
      ...f,
      endereco: dados.endereco || f.endereco,
      cidade: dados.cidade || f.cidade,
      estado: dados.uf || f.estado,
    }));
  }


  useEffect(() => {
    void supabase
      .from("modelos_atestado")
      .select("*")
      .like("nome", `${PREFIXO_RJ}%`)
      .order("ordem", { ascending: true })
      .then(({ data }) => {
        const lista = (data ?? []).map((m) =>
          normalizarModelo(m as unknown as Partial<ModeloAtestado>),
        );
        setModelos(lista);
        setModeloId((atual) => atual || (lista[0]?.id ?? ""));
      });
  }, []);

  const modelo = useMemo(() => modelos.find((m) => m.id === modeloId), [modelos, modeloId]);

  function aviso(texto: string) {
    setMsg(texto);
    setTimeout(() => setMsg(""), 4000);
  }

  function alterar<K extends keyof Form>(chave: K, valor: Form[K]) {
    setForm((f) => ({ ...f, [chave]: valor }));
  }

  async function gerar() {
    if (!modelo) return aviso("Selecione o hospital da matriz RJ.");
    if (!form.paciente_nome.trim() || !form.telefone.trim()) {
      return aviso("Informe pelo menos nome e telefone do paciente.");
    }
    setCriando(true);
    try {
      const { codigo } = await criarAtestado({
        data: {
          paciente_nome: form.paciente_nome,
          cpf: form.cpf.replace(/\D/g, ""),
          nascimento: form.nascimento,
          endereco: form.endereco,
          cep: form.cep,
          telefone: form.telefone,
          cidade: form.cidade,
          estado: form.estado,
          hospital: modelo.hospital_nome,
          dias: form.dias,
          inicio_sintomas: form.inicio,
          emitido_em: form.emitidoEm,
          cid: form.cid,
          modelo_id: modelo.id,
        },
      });
      let validado = false;
      let codigoFinal = codigo;
      if (form.validar) {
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
      setGerado({ codigo: codigoFinal, validado, dados: form });
      aviso(`Atestado RJ ${codigoFinal} criado.`);
    } catch (e) {
      aviso((e as Error).message || "Não foi possível criar o atestado.");
    } finally {
      setCriando(false);
    }
  }

  return (
    <div className="mt-6 space-y-6">
      <div className="rounded-2xl bg-background p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <FileSignature className="size-5 text-primary" />
          <h2 className="mr-auto text-lg font-bold">Atestado RJ</h2>
          <span className="rounded-full bg-surface px-3 py-1 text-xs font-semibold text-muted-foreground">
            Dra. Karine Mendes · CRM RJ 1161148
          </span>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          Mesmas matrizes dos hospitais, porém com a assinatura e o CRM do médico do Rio de Janeiro.
          O fluxo normal do site continua com o modelo padrão.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-sm font-semibold">Matriz do hospital</span>
            <select
              value={modeloId}
              onChange={(e) => setModeloId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
            >
              {modelos.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nome.replace(PREFIXO_RJ, "")}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-sm font-semibold">Nome do paciente</span>
            <input
              value={form.paciente_nome}
              onChange={(e) => alterar("paciente_nome", e.target.value)}
              className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
            />
          </label>

          <label className="block">
            <span className="text-sm font-semibold">CPF</span>
            <input
              value={form.cpf}
              onChange={(e) => alterar("cpf", formatarCpf(e.target.value))}
              placeholder="000.000.000-00"
              className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
            />
          </label>

          <label className="block">
            <span className="text-sm font-semibold">Telefone</span>
            <input
              value={form.telefone}
              onChange={(e) => alterar("telefone", formatarTelefone(e.target.value))}
              placeholder="(00) 00000-0000"
              className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
            />
          </label>

          <label className="block">
            <span className="text-sm font-semibold">Data de nascimento</span>
            <input
              type="date"
              value={form.nascimento}
              onChange={(e) => alterar("nascimento", e.target.value)}
              className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
            />
          </label>

          <label className="block">
            <span className="text-sm font-semibold">Emissão (data e horário)</span>
            <input
              type="datetime-local"
              value={form.emitidoEm}
              onChange={(e) => alterar("emitidoEm", e.target.value)}
              className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
            />
          </label>

          <label className="block">
            <span className="text-sm font-semibold">Endereço</span>
            <input
              value={form.endereco}
              onChange={(e) => alterar("endereco", e.target.value)}
              placeholder="Rua, número, bairro"
              className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
            />
          </label>

          <label className="block">
            <span className="text-sm font-semibold">
              CEP {buscandoCep ? <span className="text-xs font-normal opacity-70">buscando…</span> : null}
            </span>
            <input
              value={form.cep}
              onChange={(e) => void aoDigitarCep(e.target.value)}
              placeholder="00000-000"
              inputMode="numeric"
              className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
            />
            {cepMsg ? <span className="mt-1 block text-xs opacity-70">{cepMsg}</span> : null}
          </label>


          <label className="block">
            <span className="text-sm font-semibold">Estado</span>
            <CampoUf
              value={form.estado}
              onChange={(uf) => {
                alterar("estado", uf);
                alterar("cidade", "");
              }}
            />
          </label>

          <label className="block">
            <span className="text-sm font-semibold">Cidade</span>
            <CampoCidade
              uf={form.estado}
              value={form.cidade}
              onChange={(cidade) => alterar("cidade", cidade)}
            />
          </label>

          <label className="block">
            <span className="text-sm font-semibold">Dias de afastamento</span>
            <input
              type="number"
              min={1}
              max={30}
              value={form.dias}
              onChange={(e) => alterar("dias", Number(e.target.value) || 1)}
              className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
            />
          </label>

          <label className="block">
            <span className="text-sm font-semibold">Início do atestado</span>
            <input
              type="date"
              value={form.inicio}
              onChange={(e) => alterar("inicio", e.target.value)}
              className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
            />
          </label>

          <label className="block sm:col-span-2">
            <span className="text-sm font-semibold">CID</span>
            <CampoCid value={form.cid} onChange={(cid) => alterar("cid", cid)} />
          </label>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              checked={form.validar}
              onChange={(e) => alterar("validar", e.target.checked)}
            />
            Já criar validado
          </label>
          <button
            onClick={() => void gerar()}
            disabled={criando}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          >
            {criando ? <Loader2 className="size-4 animate-spin" /> : <FileSignature className="size-4" />}
            Gerar atestado RJ
          </button>
          {msg && <span className="text-sm text-primary">{msg}</span>}
        </div>
      </div>

      {gerado && modelo && (
        <div className="rounded-2xl bg-background p-5 shadow-sm">
          <h3 className="mb-4 text-base font-bold">
            Documento {gerado.codigo} {gerado.validado ? "· validado" : "· pendente"}
          </h3>
          <PreviaAtestado
            dados={{
              codigo: gerado.codigo,
              pacienteNome: gerado.dados.paciente_nome,
              nascimento: gerado.dados.nascimento,
              endereco: gerado.dados.endereco,
              cep: gerado.dados.cep,
              cpf: gerado.dados.cpf.replace(/\D/g, ""),
              cidade: gerado.dados.cidade,
              estado: gerado.dados.estado,
              hospital: modelo.hospital_nome,
              dias: gerado.dados.dias,
              inicio: gerado.dados.inicio,
              emitidoEm: gerado.dados.emitidoEm
                ? new Date(gerado.dados.emitidoEm).toISOString()
                : null,
              cid: gerado.dados.cid,
              medicoNome: modelo.medico_nome,
              medicoCrm: modelo.medico_crm,
              medicoUf: modelo.medico_uf,
            }}
            previa={!gerado.validado}
            validado={gerado.validado}
            modelo={modelo}
          />
        </div>
      )}
    </div>
  );
}
