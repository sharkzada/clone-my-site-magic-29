import { useEffect, useState } from "react";
import { formatarData, porExtenso } from "@/lib/atestado-tipos";
import {
  diaBrasilIso,
  formatarEmissaoBrasil,
  parseDataHoraBrasil,
} from "@/lib/data-brasil";
import { formatarCpf } from "@/lib/formato";
import { MEDICO_PADRAO } from "@/lib/encaminhamento-tipos";
import { logoHospital } from "@/lib/hospitais";
import {
  preencher,
  TEXTO_CORPO_ATESTADO,
  textoCorpoPorTitulo,
  useModeloAtestado,
  type ModeloAtestado,
} from "@/lib/modelos";
import { SeloIcpQualificada } from "@/components/documento/SeloIcpQualificada";
import { textoLegalDocumento } from "@/lib/texto-legal-documento";

export type DadosAtestado = {
  codigo: string;
  pacienteNome: string;
  cpf?: string | undefined;
  /** Quem foi acompanhado (só declaração de acompanhamento). */
  acompanhadoNome?: string | null;
  acompanhadoCpf?: string | null;
  nascimento?: string | null;
  endereco?: string | null;
  cep?: string | null;
  cidade?: string | undefined;
  estado?: string | undefined;
  hospital?: string | undefined;
  dias: number;
  inicio: string;
  cid?: string | null;
  medicoNome?: string | null;
  medicoCrm?: string | null;
  medicoUf?: string | null;
  dataEmissao?: string | null;
  emitidoEm?: string | null;
  textoCorpo?: string | null;
  /** Título / tipo (PEDIDO DE EXAME, RECEITA…) — usado no nome do PDF. */
  tituloDocumento?: string | null;
  /** digital = selo ICP; fisica = imagem manuscrita (sem ICP). */
  tipoAssinatura?: "digital" | "fisica" | null;
};

const MESES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

function dataExtenso(iso: string | null | undefined) {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-");
  if (!y || !m || !d) return "—";
  return `${Number(d)} de ${MESES[Number(m) - 1]} de ${y}`;
}

/** Dia da emissão (YYYY-MM-DD) no calendário de Brasília. */
function diaEmissaoIso(dados: DadosAtestado): string {
  const emitido = parseDataHoraBrasil(dados.emitidoEm);
  if (emitido) return diaBrasilIso(emitido);
  const deData = String(dados.dataEmissao ?? "").match(/^(\d{4}-\d{2}-\d{2})/);
  if (deData?.[1]) return deData[1];
  return diaBrasilIso(new Date());
}

function emissaoCompleta(dados: DadosAtestado) {
  const emitido =
    parseDataHoraBrasil(dados.emitidoEm) ||
    parseDataHoraBrasil(
      dados.dataEmissao ? `${String(dados.dataEmissao).slice(0, 10)}T12:00` : null,
    ) ||
    new Date();
  return formatarEmissaoBrasil(emitido);
}

/**
 * Atestado com a mesma matriz visual do encaminhamento (relatório CFM),
 * mantendo os textos/campos do atestado (paciente, dias, CID, corpo etc.).
 */
export function AtestadoDocumento({
  dados,
  previa = false,
  validado = false,
  marcaDagua = false,
  modelo: modeloProp,
  onEditarCampo,
}: {
  dados: DadosAtestado;
  previa?: boolean;
  validado?: boolean;
  marcaDagua?: boolean;
  modelo?: ModeloAtestado;
  onEditarCampo?: (campo: string) => void;
}) {
  const modelo = useModeloAtestado(modeloProp, dados.hospital);
  const [qr, setQr] = useState("");
  const origem = typeof window === "undefined" ? "" : window.location.origin;
  const urlConsulta = `${origem}/validar/${dados.codigo}`;

  function Zona({
    campo,
    children,
    className = "",
  }: {
    campo: string;
    children: React.ReactNode;
    className?: string;
  }) {
    if (!onEditarCampo) return <span className={className}>{children}</span>;
    return (
      <span
        role="button"
        tabIndex={0}
        title="Clique para editar"
        onClick={(e) => {
          e.stopPropagation();
          onEditarCampo(campo);
        }}
        onKeyDown={(e) => e.key === "Enter" && onEditarCampo(campo)}
        className={`cursor-pointer rounded-sm outline-dashed outline-1 outline-transparent hover:bg-emerald-50/80 hover:outline-emerald-600/40 ${className}`}
      >
        {children}
      </span>
    );
  }

  useEffect(() => {
    // Sempre desenha o QR na prévia (layout). PREVIA00 continua inválido em /validar.
    import("qrcode")
      .then(({ default: QRCode }) =>
        QRCode.toDataURL(urlConsulta, {
          margin: 0,
          width: 320,
          errorCorrectionLevel: "M",
          color: { dark: "#000000", light: "#ffffff" },
        }),
      )
      .then(setQr)
      .catch(() => setQr(""));
  }, [urlConsulta]);

  const emissao = diaEmissaoIso(dados);
  // Usa o médico gravado no pedido (ex.: operador Esther → Abdalla); senão o padrão.
  const medico = (dados.medicoNome || "").trim() || MEDICO_PADRAO.medico_nome;
  const crm = (dados.medicoCrm || "").trim() || MEDICO_PADRAO.medico_crm;
  const uf = (dados.medicoUf || "").trim() || MEDICO_PADRAO.medico_uf;
  const inicio = dados.inicio || emissao;
  const nascimento = dados.nascimento ? formatarData(dados.nascimento) : "";
  // Endereço do hospital (quando o operador informou) tem prioridade; senão cidade/UF do paciente.
  const enderecoLinha =
    dados.endereco?.trim() ||
    [dados.cidade?.trim(), dados.estado?.trim()].filter(Boolean).join(" ");
  const logoUrl =
    modelo.logo_url?.trim() ||
    logoHospital(dados.hospital) ||
    logoHospital(modelo.hospital_nome) ||
    null;
  const logoExterna = /^https?:\/\//i.test(logoUrl ?? "");
  const marcaTexto = (modelo.marca_texto?.trim() || "PRÉVIA DO SEU ATESTADO").toUpperCase();

  const cpfFmt = dados.cpf ? formatarCpf(dados.cpf) : "—";
  const acompanhadoCpfFmt = dados.acompanhadoCpf
    ? formatarCpf(dados.acompanhadoCpf)
    : "—";
  const valores: Record<string, string> = {
    paciente: dados.pacienteNome || "—",
    cpf: cpfFmt,
    // Aliases: no acompanhamento, o "paciente" do formulário é o acompanhante.
    acompanhante: dados.pacienteNome || "—",
    acompanhante_cpf: cpfFmt,
    acompanhado: dados.acompanhadoNome?.trim() || "—",
    acompanhado_cpf: acompanhadoCpfFmt,
    dias: String(dados.dias),
    dias_extenso: porExtenso(dados.dias).toUpperCase(),
    inicio: formatarData(inicio),
    cidade: dados.cidade || "—",
    estado: dados.estado ? ` - ${dados.estado}` : "",
    uf: dados.estado?.trim() || "",
    data_extenso: dataExtenso(emissao),
    hospital: modelo.hospital_nome.trim() || dados.hospital?.trim() || "Clínica Médica Parceira",
    medico,
    crm,
    cid: dados.cid ?? "",
    codigo: dados.codigo,
  };

  const titulo = (dados.tituloDocumento || modelo.titulo || "ATESTADO MÉDICO").trim();
  const ehFisica = dados.tipoAssinatura === "fisica";
  const legal = textoLegalDocumento(titulo, ehFisica ? "fisica" : "digital");
  const urlAssinaturaFisica =
    (modelo.assinatura_url || "").trim() || (ehFisica ? "/assinatura-celso-fisica.png" : "");
  // Prévia: sem imagem (matriz PREVIA). Validado/pronto: mostra a assinatura manuscrita.
  const mostrarAssinaturaFisica =
    ehFisica && modelo.mostrar_assinatura !== false && !!urlAssinaturaFisica && validado && !previa;
  // Tudo que estiver no formulário (texto/anotações) vai direto pro documento.
  // Cidade/data nunca ficam no meio do corpo — vão no rodapé via texto_local (igual ao atestado).
  const templateCorpoBruto =
    dados.textoCorpo?.trim() ||
    modelo.texto_corpo?.trim() ||
    textoCorpoPorTitulo(titulo) ||
    TEXTO_CORPO_ATESTADO;
  const templateCorpo = templateCorpoBruto
    .replace(/\n*\{cidade\}(?:\{estado\}|\/\{estado\}|\/\{uf\}),?\s*\{data_extenso\}\.?\s*$/i, "")
    .trimEnd();
  const corpoTexto = preencher(templateCorpo, valores);
  // String vazia = rodapé removido de propósito (não força cidade/data de novo).
  const notaRodape = (modelo.nota_rodape || "").trim();
  const textoLocal = (modelo.texto_local || "").trim();
  const rotuloCid = preencher(
    (modelo.rotulo_cid || "CID 10 - {cid}").trim() || "CID 10 - {cid}",
    valores,
  );
  const dataHoraAssinatura = emissaoCompleta(dados);
  const linha = { margin: 0, padding: 0 } as const;
  const instituicao =
    modelo.hospital_nome.trim() || dados.hospital?.trim() || "";

  return (
    <div
      className="atestado-documento relative w-full overflow-hidden bg-white text-black"
      style={{
        containerType: "inline-size",
        aspectRatio: "210 / 297",
        fontFamily: "Arial, Helvetica, sans-serif",
        boxSizing: "border-box",
        // Padding inferior grande: reserva o bloco ICP + QR (evita corte no PDF).
        padding: "5.5% 6.5% 26%",
        color: "#000",
      }}
    >
      {/* Logo do hospital de fundo (apagada) — final, prévia e PDF */}
      {logoUrl && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center overflow-hidden"
          style={{ paddingTop: "22%", paddingBottom: "18%" }}
        >
          <img
            src={logoUrl}
            alt=""
            data-logo-hospital="1"
            // crossOrigin só em URL externa — em asset local quebra o html-to-image/PDF.
            {...(logoExterna ? { crossOrigin: "anonymous" as const } : {})}
            style={{
              width: "58%",
              maxHeight: "100%",
              objectFit: "contain",
              opacity: 0.26,
            }}
          />
        </div>
      )}

      {/* Marca d'água da prévia — cobre quase todo o documento (igual ao atestado antigo) */}
      {marcaDagua && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center overflow-hidden"
        >
          <div
            className="absolute flex flex-col items-center justify-center"
            style={{
              inset: "-45%",
              transform: "rotate(-32deg)",
              gap: "4cqw",
            }}
          >
            {Array.from({ length: 10 }).map((_, i) => (
              <span
                key={i}
                className="select-none whitespace-nowrap font-bold uppercase leading-none"
                style={{
                  fontSize: "7.5cqw",
                  color: "rgba(220, 38, 38, 0.32)",
                  letterSpacing: "0.04em",
                }}
              >
                {marcaTexto}&nbsp;&nbsp;&nbsp;•&nbsp;&nbsp;&nbsp;{marcaTexto}
              </span>
            ))}
          </div>
        </div>
      )}

      <div
        className="relative z-10"
        style={{
          display: "flex",
          flexDirection: "column",
          // Preenche até a área do rodapé (selo/QR) — empurra local/data pra baixo.
          minHeight: "calc(100% - 2cqw)",
        }}
      >
      {/* Título — mesma matriz do encaminhamento */}
      <div style={{ display: "flex", justifyContent: "center", marginBottom: "3.5cqw" }}>
        <div
          style={{
            border: "2px solid #000",
            padding: "1cqw 4.5cqw",
            fontSize: "3.5cqw",
            fontWeight: 700,
            letterSpacing: "0.06em",
            lineHeight: 1.15,
            textAlign: "center",
            boxSizing: "border-box",
          }}
        >
          <Zona campo="titulo">{titulo}</Zona>
        </div>
      </div>

      {/* Consultório + data numa linha; endereço sempre na linha de baixo (sem sobrepor). */}
      <div style={{ fontSize: "2.4cqw", lineHeight: 1.4 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: "2cqw",
          }}
        >
          <p style={{ ...linha, flex: "1 1 0", minWidth: 0 }}>
            <b>Consultório:</b>{" "}
            <Zona campo="hospital">{instituicao || "\u00a0"}</Zona>
          </p>
          <p style={{ ...linha, flex: "0 0 auto", whiteSpace: "nowrap" }}>
            <b>Data de emissão:</b>{" "}
            <Zona campo="dataEmissao">{formatarData(emissao)}</Zona>
          </p>
        </div>
        <p style={{ ...linha, marginTop: "0.55cqw" }}>
          <b>Endereço:</b>{" "}
          <Zona campo="endereco">{enderecoLinha || "—"}</Zona>
        </p>
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          gap: "2cqw",
          marginTop: "2.2cqw",
        }}
      >
        <p
          style={{
            ...linha,
            fontWeight: 700,
            color: "#1f8a3a",
            fontSize: "2.55cqw",
            lineHeight: 1.3,
          }}
        >
          <Zona campo="medicoNome">Dr(a). {medico}</Zona>
        </p>
        <p style={{ ...linha, flexShrink: 0, fontSize: "2.4cqw", whiteSpace: "nowrap" }}>
          <b>CRM:</b> <Zona campo="medicoCrm">{crm}</Zona>
          {" - "}
          <Zona campo="medicoUf">{uf}</Zona>
        </p>
      </div>

      <hr style={{ border: "none", borderTop: "1.5px solid #000", margin: "2.6cqw 0 1.6cqw" }} />

      <div style={{ fontSize: "2.5cqw", lineHeight: 1.4 }}>
        <p style={linha}>
          <b>Paciente:</b> <Zona campo="pacienteNome">{dados.pacienteNome || "—"}</Zona>
        </p>
        <p style={{ ...linha, marginTop: "0.55cqw" }}>
          <b>CPF:</b> <Zona campo="cpf">{valores["cpf"]}</Zona>
          {nascimento ? (
            <>
              {" · "}
              <b>Nascimento:</b> <Zona campo="nascimento">{nascimento}</Zona>
            </>
          ) : null}
        </p>
        <p style={{ ...linha, marginTop: "0.55cqw" }}>
          <b>Emissão:</b> {dataHoraAssinatura}
          {previa && !validado ? " · Prévia" : ""}
        </p>
      </div>

      <hr style={{ border: "none", borderTop: "1.5px solid #000", margin: "1.6cqw 0 2.4cqw" }} />

      <div
        role={onEditarCampo ? "button" : undefined}
        tabIndex={onEditarCampo ? 0 : undefined}
        onClick={onEditarCampo ? () => onEditarCampo("texto_corpo") : undefined}
        onKeyDown={
          onEditarCampo ? (e) => e.key === "Enter" && onEditarCampo("texto_corpo") : undefined
        }
        style={{
          fontSize: "2.65cqw",
          lineHeight: 1.48,
          textAlign: "justify",
          whiteSpace: "pre-wrap",
          minHeight: "18cqw",
          cursor: onEditarCampo ? "pointer" : undefined,
        }}
      >
        {corpoTexto}
      </div>

      {dados.cid ? (
        <div style={{ marginTop: "2.5cqw", fontSize: "2.5cqw", lineHeight: 1.35 }}>
          <p style={linha}>
            <Zona campo="cid">
              <b>{rotuloCid.includes(dados.cid) ? rotuloCid : `${rotuloCid} ${dados.cid}`}</b>
            </Zona>
          </p>
          <p style={{ ...linha, marginTop: "0.3cqw", fontSize: "2.2cqw", color: "#444" }}>
            Código da Doença
          </p>
        </div>
      ) : null}

      {/* Empurra local/data + nota para perto do rodapé (como nos documentos antigos). */}
      <div style={{ flex: 1, minHeight: "8cqw" }} aria-hidden />

      {mostrarAssinaturaFisica ? (
        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            marginTop: "1cqw",
            marginBottom: "0.6cqw",
            paddingRight: "4%",
          }}
        >
          <div style={{ width: "38%", textAlign: "center" }}>
            <img
              src={urlAssinaturaFisica}
              alt={`Assinatura de ${medico}`}
              style={{
                width: "100%",
                maxHeight: "14cqw",
                objectFit: "contain",
                display: "block",
                margin: "0 auto",
                filter: "contrast(1.25)",
              }}
            />
            <p
              style={{
                ...linha,
                marginTop: "0.4cqw",
                fontSize: "2cqw",
                fontWeight: 600,
                lineHeight: 1.25,
              }}
            >
              ({medico})
            </p>
          </div>
        </div>
      ) : null}

      {textoLocal ? (
        <p
          style={{
            ...linha,
            marginTop: "1cqw",
            marginBottom: "1.2cqw",
            fontSize: "2.4cqw",
            lineHeight: 1.35,
            whiteSpace: "pre-wrap",
          }}
        >
          {preencher(textoLocal, valores)}
        </p>
      ) : null}

      {notaRodape ? (
        <p
          style={{
            ...linha,
            marginTop: textoLocal ? "0.4cqw" : "1cqw",
            marginBottom: "1cqw",
            fontSize: "2.2cqw",
            lineHeight: 1.35,
            whiteSpace: "pre-wrap",
            textAlign: "justify",
          }}
        >
          {preencher(notaRodape, valores)}
        </p>
      ) : null}
      </div>

      {/* Rodapé ancorado na página A4 (fora do z-10 — senão sobe pro meio do texto). */}
      <div
        style={{
          position: "absolute",
          left: "6.5%",
          right: "6.5%",
          bottom: "3.2%",
          zIndex: 10,
          display: "flex",
          alignItems: "flex-end",
          gap: "1.8cqw",
        }}
      >
        {ehFisica ? (
          <div
            style={{
              width: "28%",
              flexShrink: 0,
              fontSize: "2cqw",
              lineHeight: 1.3,
              color: "#000",
              paddingBottom: "0.2cqw",
            }}
          >
            <p style={{ ...linha, fontWeight: 700 }}>
              Dr(a). {medico}
            </p>
            <p style={{ ...linha, marginTop: "0.35cqw" }}>
              CRM {crm}
              {uf ? ` / ${uf}` : ""}
            </p>
          </div>
        ) : (
          <SeloIcpQualificada
            estilo={{
              width: "28%",
              flexShrink: 0,
              fontSize: "2.35cqw",
            }}
          />
        )}

        <div
          style={{
            flex: 1,
            minWidth: 0,
            fontSize: "1.5cqw",
            lineHeight: 1.32,
            color: "#000",
            paddingBottom: "0.2cqw",
          }}
        >
          <p style={linha}>{legal.assinatura(medico, dataHoraAssinatura)}</p>
          <p style={{ ...linha, marginTop: "0.65cqw" }}>{legal.complemento}</p>
          <p style={{ ...linha, marginTop: "0.5cqw" }}>Acesse o documento em:</p>
          <p
            style={{
              ...linha,
              marginTop: "0.15cqw",
              color: "#0645ad",
              wordBreak: "break-all",
              fontSize: "1.35cqw",
            }}
          >
            {urlConsulta}
          </p>
        </div>

        <div
          style={{
            width: "21%",
            flexShrink: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          {qr ? (
            <img
              src={qr}
              alt={`QR ${dados.codigo}`}
              style={{ width: "100%", aspectRatio: "1", display: "block", objectFit: "contain" }}
            />
          ) : (
            <div style={{ width: "100%", aspectRatio: "1", background: "#f0f0f0" }} />
          )}
          <p
            style={{
              ...linha,
              marginTop: "0.65cqw",
              fontSize: dados.codigo.length > 12 ? "1.35cqw" : "1.85cqw",
              fontWeight: 700,
              letterSpacing: "0.02em",
              textAlign: "center",
              lineHeight: 1.15,
              wordBreak: "break-all",
              maxWidth: "100%",
            }}
          >
            {dados.codigo}
          </p>
        </div>
      </div>
    </div>
  );
}
