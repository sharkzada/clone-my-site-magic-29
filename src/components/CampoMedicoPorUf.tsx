import { medicosDaUf, rotuloSexo, UFS_MEDICOS, encontrarMedico } from "@/lib/medicos-por-uf";

const inputCls =
  "mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm font-normal outline-none focus:border-primary";

type Props = {
  medicoNome: string;
  medicoCrm: string;
  medicoUf: string;
  onChange: (v: { medico_nome: string; medico_crm: string; medico_uf: string }) => void;
  /** Permite digitar à mão se precisar de outro CRM. */
  permitirManual?: boolean;
};

/** UF → escolhe médico masculino ou feminino daquele estado (preenche nome + CRM). */
export function CampoMedicoPorUf({
  medicoNome,
  medicoCrm,
  medicoUf,
  onChange,
  permitirManual = true,
}: Props) {
  const uf = (medicoUf || "").trim().toUpperCase();
  const lista = medicosDaUf(uf);
  const atual = encontrarMedico(medicoNome, medicoCrm, uf);
  const chaveAtual = atual ? `${atual.sexo}:${atual.crm}` : "";

  function escolherUf(novaUf: string) {
    const u = novaUf.toUpperCase();
    const duo = medicosDaUf(u);
    const preferido = duo.find((m) => m.sexo === (atual?.sexo ?? "F")) ?? duo[0];
    if (preferido) {
      onChange({
        medico_nome: preferido.nome,
        medico_crm: preferido.crm,
        medico_uf: preferido.uf,
      });
    } else {
      onChange({ medico_nome: medicoNome, medico_crm: medicoCrm, medico_uf: u });
    }
  }

  function escolherMedico(chave: string) {
    const [sexo, crm] = chave.split(":");
    const m = lista.find((x) => x.sexo === sexo && x.crm === crm);
    if (!m) return;
    onChange({ medico_nome: m.nome, medico_crm: m.crm, medico_uf: m.uf });
  }

  return (
    <div className="col-span-full grid gap-3 sm:grid-cols-3">
      <label className="block text-xs font-semibold">
        UF do CRM
        <select
          value={UFS_MEDICOS.includes(uf) ? uf : ""}
          onChange={(e) => escolherUf(e.target.value)}
          className={inputCls}
        >
          <option value="">Selecione o estado</option>
          {UFS_MEDICOS.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </select>
      </label>

      <label className="block text-xs font-semibold sm:col-span-2">
        Médico ({uf ? "1 masculino · 1 feminino" : "escolha a UF"})
        <select
          value={chaveAtual}
          disabled={!lista.length}
          onChange={(e) => escolherMedico(e.target.value)}
          className={inputCls}
        >
          <option value="">{lista.length ? "Selecione o médico" : "Escolha a UF primeiro"}</option>
          {lista.map((m) => (
            <option key={`${m.sexo}-${m.crm}`} value={`${m.sexo}:${m.crm}`}>
              {rotuloSexo(m.sexo)} — {m.nome} · CRM {m.crm}
            </option>
          ))}
        </select>
      </label>

      {permitirManual && (
        <>
          <label className="block text-xs font-semibold sm:col-span-2">
            Nome (preenchido)
            <input
              value={medicoNome}
              onChange={(e) =>
                onChange({
                  medico_nome: e.target.value,
                  medico_crm: medicoCrm,
                  medico_uf: medicoUf,
                })
              }
              className={inputCls}
            />
          </label>
          <label className="block text-xs font-semibold">
            CRM
            <input
              value={medicoCrm}
              onChange={(e) =>
                onChange({
                  medico_nome: medicoNome,
                  medico_crm: e.target.value,
                  medico_uf: medicoUf,
                })
              }
              className={inputCls}
            />
          </label>
        </>
      )}
    </div>
  );
}
