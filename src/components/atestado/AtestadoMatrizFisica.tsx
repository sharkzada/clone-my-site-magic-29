import { formatarData, porExtenso } from "@/lib/atestado-tipos";
import {
  diaBrasilIso,
  formatarEmissaoBrasil,
  parseDataHoraBrasil,
} from "@/lib/data-brasil";
import { formatarCpf } from "@/lib/formato";
import {
  logoMatrizFisica,
  MEDICO_ASSINATURA_FISICA,
  rotuloMatrizFisica,
} from "@/lib/assinatura-fisica";
import { logoHospital } from "@/lib/hospitais";
import {
  preencher,
  TEXTO_CORPO_ATESTADO,
  useModeloAtestado,
  type ModeloAtestado,
} from "@/lib/modelos";
import icpBrasil from "@/assets/icp-brasil.png.asset.json";
import type { DadosAtestado } from "./AtestadoDocumento";
import { CarimboAssinaturaFisica } from "./CarimboAssinaturaFisica";

/**
 * Matriz clássica (logo + carimbo) usada nos PDFs Celso por instituição.
 * Sem caixa QR — validação fica só no código do rodapé.
 * Prévia: sem carimbo/assinatura. Validado: carimbo com nome/CRM do médico.
 */
export function AtestadoMatrizFisica({
  dados,
  previa = false,
  validado = false,
  marcaDagua = false,
  modelo: modeloProp,
}: {
  dados: DadosAtestado;
  previa?: boolean;
  validado?: boolean;
  marcaDagua?: boolean;
  modelo?: ModeloAtestado;
}) {
  const modelo = useModeloAtestado(modeloProp, dados.hospital);

  const hospitalNome =
    rotuloMatrizFisica(dados.hospital) ||
    rotuloMatrizFisica(modelo.hospital_nome) ||
    modelo.hospital_nome.trim() ||
    dados.hospital?.trim() ||
    "";
  // Preferir logos coloridas da matriz digital (HOSPITAIS); evita P&B dos PDFs antigos.
  const logo =
    logoHospital(dados.hospital) ||
    logoHospital(modelo.hospital_nome) ||
    logoMatrizFisica(dados.hospital) ||
    logoMatrizFisica(modelo.hospital_nome) ||
    (!/matrizes-celso\/logo-/i.test(modelo.logo_url || "") ? modelo.logo_url?.trim() : null) ||
    null;

  const medico =
    (dados.medicoNome || "").trim() ||
    modelo.medico_nome?.trim() ||
    MEDICO_ASSINATURA_FISICA.medico_nome;
  const crm =
    (dados.medicoCrm || "").trim() ||
    modelo.medico_crm?.trim() ||
    MEDICO_ASSINATURA_FISICA.medico_crm;
  const uf =
    (dados.medicoUf || "").trim() ||
    modelo.medico_uf?.trim() ||
    MEDICO_ASSINATURA_FISICA.medico_uf;
  const emitido =
    parseDataHoraBrasil(dados.emitidoEm) ||
    parseDataHoraBrasil(
      dados.dataEmissao ? `${String(dados.dataEmissao).slice(0, 10)}T12:00` : null,
    ) ||
    new Date();
  const emissaoIso = diaBrasilIso(emitido);
  const inicio = dados.inicio || emissaoIso;
  const nascimento = dados.nascimento ? formatarData(dados.nascimento) : "—";
  const endereco =
    dados.endereco?.trim() ||
    [dados.cidade?.trim(), dados.estado?.trim()].filter(Boolean).join(" - ") ||
    "—";
  const cpfFmt = dados.cpf ? formatarCpf(dados.cpf) : "—";
  const valores: Record<string, string> = {
    paciente: dados.pacienteNome || "—",
    cpf: cpfFmt,
    dias: String(dados.dias),
    dias_extenso: porExtenso(dados.dias).toUpperCase(),
    inicio: formatarData(inicio),
    cidade: dados.cidade || "—",
    estado: dados.estado ? ` - ${dados.estado}` : "",
    hospital: hospitalNome || "—",
    medico,
    crm,
    cid: dados.cid ?? "",
    codigo: dados.codigo,
  };

  const titulo = (dados.tituloDocumento || modelo.titulo || "ATESTADO MÉDICO").trim();
  const templateCorpo =
    dados.textoCorpo?.trim() ||
    modelo.texto_corpo?.trim() ||
    TEXTO_CORPO_ATESTADO;
  const corpoTexto = preencher(templateCorpo, valores);
  // Igual aos PDFs: PREVIA sem carimbo; PRONTO/validado com carimbo do médico.
  const mostrarAssinatura = !previa && validado;
  const marcaTexto = (modelo.marca_texto?.trim() || "PRÉVIA DO SEU ATESTADO").toUpperCase();

  return (
    <div
      className="atestado-documento relative flex w-full flex-col overflow-hidden bg-white text-black shadow-sm ring-1 ring-black/10"
      style={{
        containerType: "inline-size",
        aspectRatio: "210 / 297",
        fontFamily: "Arial, Helvetica, sans-serif",
        boxSizing: "border-box",
        padding: "5%",
        color: "#000",
      }}
    >
      {marcaDagua ? (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center overflow-hidden"
        >
          <div
            className="absolute flex flex-col items-center justify-center"
            style={{ inset: "-45%", transform: "rotate(-32deg)", gap: "4cqw" }}
          >
            {Array.from({ length: 9 }).map((_, i) => (
              <span
                key={i}
                className="select-none whitespace-nowrap font-bold uppercase leading-none"
                style={{
                  fontSize: "8cqw",
                  color: "rgba(220, 38, 38, 0.35)",
                }}
              >
                {marcaTexto}&nbsp;&nbsp;&nbsp;&nbsp;•&nbsp;&nbsp;&nbsp;&nbsp;{marcaTexto}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      <div className="relative z-10 flex h-full flex-col">
        {/* Cabeçalho: só logo da instituição (sem caixa QR na matriz física). */}
        <div className="flex h-[16cqw] w-[48%] items-center justify-start overflow-hidden">
          {logo ? (
            <img
              src={logo}
              alt={hospitalNome || "Instituição"}
              className="max-h-full max-w-full object-contain object-left"
            />
          ) : (
            <span className="line-clamp-3 break-words text-left text-[2.6cqw] font-bold leading-tight">
              {hospitalNome || "Instituição"}
            </span>
          )}
        </div>

        {/* Margens (não gap): na captura PDF o html-to-image zera gap/cqw e as linhas colidem. */}
        <div className="mt-[3.4cqw] text-[2cqw]" style={{ lineHeight: 1.45 }}>
          <p className="m-0 font-bold" style={{ lineHeight: 1.45 }}>
            Paciente:
          </p>
          <p className="m-0 break-words" style={{ lineHeight: 1.45 }}>
            {dados.pacienteNome || "—"}
          </p>
          <p className="m-0 font-bold" style={{ marginTop: "0.7cqw", lineHeight: 1.45 }}>
            CPF do Paciente:
          </p>
          <p className="m-0" style={{ lineHeight: 1.45 }}>
            <span className="whitespace-nowrap tabular-nums">{cpfFmt}</span>
            <span className="inline-block w-[4cqw]" aria-hidden />
            <span className="whitespace-nowrap">Nascimento: {nascimento}</span>
            <span className="inline-block w-[4cqw]" aria-hidden />
            <span className="whitespace-nowrap">Emissão: {formatarEmissaoBrasil(emitido)}</span>
          </p>
          <p className="m-0 font-bold" style={{ marginTop: "0.7cqw", lineHeight: 1.45 }}>
            Endereço:
          </p>
          <p className="m-0 break-words" style={{ lineHeight: 1.45 }}>
            {endereco}
          </p>
        </div>

        <div className="mt-[2.4cqw] border-t border-black" />

        <h3 className="mt-[5cqw] text-center text-[3.2cqw] font-bold">{titulo}</h3>

        <p className="mt-[4.5cqw] whitespace-pre-line text-justify text-[2cqw] leading-[2]">
          {corpoTexto}
        </p>

        {dados.cid ? (
          <div className="mt-[5cqw]">
            <p className="m-0 text-[2cqw]">
              CID 10- <span className="font-bold">{dados.cid}</span>
            </p>
            <p className="m-0 text-[2cqw] text-[#666]">Código da Doença</p>
          </div>
        ) : null}

        {mostrarAssinatura ? (
          <div className="ml-auto mr-[6%] mt-[8cqw] w-[42%]">
            <CarimboAssinaturaFisica nome={medico} crm={crm} uf={uf} />
          </div>
        ) : (
          <div className="mt-[8cqw]" aria-hidden />
        )}

        <div className="mt-auto">
          <div className="flex items-center justify-center gap-[2cqw]">
            <img
              src={icpBrasil.url}
              alt="ICP Brasil"
              className="h-[5cqw] object-contain"
            />
            <div className="text-center text-[1.5cqw] leading-snug text-[#555]">
              <p className="m-0">
                ESTE DOCUMENTO FOI ASSINADO DIGITALMENTE COM CERTIFICADO DIGITAL PADRÃO
              </p>
              <p className="m-0">ICP-BRASIL AMPARADO PELA MEDIDA PROVISÓRIA 2200-2/2001</p>
              <p className="m-0 font-bold text-black">
                Dr(a). {medico.replace(/^Dr[a]?\.\s*/i, "").toUpperCase()}
                {" | "}CRM {uf ? `${uf} ` : ""}
                {crm}
              </p>
            </div>
          </div>
          <p className="mt-[1.2cqw] text-center text-[1.4cqw] text-[#555]">
            A exibição do CID no atestado médico foi solicitada pelo paciente (ou representante
            legal), conforme Art. 5º CFM 1658/02.
          </p>
          <p className="mt-[0.8cqw] text-right text-[1.4cqw] text-[#555]">
            Código: {dados.codigo}
            {validado ? " • Documento validado" : previa ? " • Prévia" : ""}
          </p>
        </div>
      </div>
    </div>
  );
}
