import { useEffect, useState } from "react";
import { formatarData, porExtenso } from "@/lib/atestado-tipos";
import { formatarCpf } from "@/lib/formato";
import { MEDICO_PADRAO } from "@/lib/encaminhamento-tipos";
import { logoHospital } from "@/lib/hospitais";
import { preencher, useModeloAtestado, type ModeloAtestado } from "@/lib/modelos";
import icpBrasil from "@/assets/icp-brasil.png.asset.json";

export type DadosAtestado = {
  codigo: string;
  pacienteNome: string;
  cpf?: string | undefined;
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

function emissaoCompleta(dados: DadosAtestado) {
  const base = dados.emitidoEm
    ? new Date(dados.emitidoEm)
    : dados.dataEmissao
      ? new Date(`${dados.dataEmissao}T12:00:00`)
      : new Date();
  const dd = String(base.getDate()).padStart(2, "0");
  const mm = String(base.getMonth() + 1).padStart(2, "0");
  const hh = String(base.getHours()).padStart(2, "0");
  const mi = String(base.getMinutes()).padStart(2, "0");
  const ss = String(base.getSeconds()).padStart(2, "0");
  return `${dd}/${mm}/${base.getFullYear()} - ${hh}:${mi}:${ss}`;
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

  const emissao = dados.dataEmissao ?? new Date().toISOString().slice(0, 10);
  // Atestado sempre com a mesma médica do encaminhamento.
  const medico = MEDICO_PADRAO.medico_nome;
  const crm = MEDICO_PADRAO.medico_crm;
  const uf = MEDICO_PADRAO.medico_uf;
  const inicio = dados.inicio || emissao;
  const nascimento = dados.nascimento ? formatarData(dados.nascimento) : "";
  // Atestado: endereço sempre o da ficha (rua/cidade/UF que a pessoa informou).
  const cidadeUf = [dados.cidade?.trim(), dados.estado?.trim()].filter(Boolean).join(" - ");
  const enderecoLinha = [dados.endereco?.trim(), cidadeUf].filter(Boolean).join(", ");
  const logoUrl =
    modelo.logo_url?.trim() ||
    logoHospital(dados.hospital) ||
    logoHospital(modelo.hospital_nome) ||
    null;
  const logoExterna = /^https?:\/\//i.test(logoUrl ?? "");
  const marcaTexto = (modelo.marca_texto?.trim() || "PRÉVIA DO SEU ATESTADO").toUpperCase();

  const valores: Record<string, string> = {
    paciente: dados.pacienteNome || "—",
    cpf: dados.cpf ? formatarCpf(dados.cpf) : "—",
    dias: String(dados.dias),
    dias_extenso: porExtenso(dados.dias).toUpperCase(),
    inicio: formatarData(inicio),
    cidade: dados.cidade || "—",
    estado: dados.estado ? ` - ${dados.estado}` : "",
    data_extenso: dataExtenso(emissao),
    hospital: modelo.hospital_nome.trim() || dados.hospital?.trim() || "Clínica Médica Parceira",
    medico,
    crm,
    cid: dados.cid ?? "",
    codigo: dados.codigo,
  };

  const corpoTexto = dados.textoCorpo?.trim()
    ? preencher(dados.textoCorpo, valores)
    : preencher(modelo.texto_corpo, valores);

  const titulo = modelo.titulo?.trim() || "ATESTADO MÉDICO";
  const dataHoraAssinatura = emissaoCompleta(dados);
  const linha = { margin: 0, padding: 0 } as const;

  return (
    <div
      className="atestado-documento relative w-full overflow-visible bg-white text-black"
      style={{
        containerType: "inline-size",
        // Altura mínima A4; cresce se o texto for longo.
        minHeight: "calc(100cqw * 297 / 210)",
        height: "auto",
        display: "flex",
        flexDirection: "column",
        fontFamily: "Arial, Helvetica, sans-serif",
        boxSizing: "border-box",
        padding: "5.5% 6.5% 5%",
        color: "#000",
      }}
    >
      {/* Logo do hospital de fundo (apagada) — final, prévia e PDF */}
      {logoUrl && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center overflow-hidden"
        >
          <img
            src={logoUrl}
            alt=""
            // crossOrigin só em URL externa — em asset local quebra o html-to-image/PDF.
            {...(logoExterna ? { crossOrigin: "anonymous" as const } : {})}
            style={{
              width: "72%",
              maxHeight: "55%",
              objectFit: "contain",
              // Cores originais, clarinha o bastante pra marcar no PDF sem tapar o texto.
              opacity: 0.14,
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
          flex: 1,
          minHeight: 0,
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

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          gap: "2cqw",
          fontSize: "2.4cqw",
          lineHeight: 1.35,
        }}
      >
        <p style={linha}>
          <b>Consultorio</b>{" "}
          <Zona campo="hospital">
            {modelo.hospital_nome.trim() || dados.hospital?.trim() || "\u00a0"}
          </Zona>
        </p>
        <p style={{ ...linha, flexShrink: 0, whiteSpace: "nowrap" }}>
          <b>Data de emissão:</b> <Zona campo="dataEmissao">{formatarData(emissao)}</Zona>
        </p>
      </div>

      {/* Endereço da ficha do paciente (sempre o que ela informou na solicitação) */}
      <p style={{ ...linha, marginTop: "0.4cqw", fontSize: "2.4cqw", lineHeight: 1.35 }}>
        <b>Endereço:</b>{" "}
        <Zona campo="cidade">{enderecoLinha || "—"}</Zona>
      </p>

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
          minHeight: "22cqw",
          cursor: onEditarCampo ? "pointer" : undefined,
        }}
      >
        {corpoTexto}
      </div>

      {dados.cid && (
        <div style={{ marginTop: "2.5cqw", fontSize: "2.5cqw", lineHeight: 1.35 }}>
          <p style={linha}>
            <Zona campo="cid">
              <b>CID 10 -</b> {dados.cid}
            </Zona>
          </p>
          <p style={{ ...linha, marginTop: "0.3cqw", fontSize: "2.2cqw", color: "#444" }}>
            Código da Doença
          </p>
        </div>
      )}

      {/* Rodapé no fluxo (não absolute) — evita PDF/visual cortados embaixo */}
      <div
        style={{
          marginTop: "auto",
          paddingTop: "4cqw",
          display: "flex",
          alignItems: "flex-end",
          gap: "1.8cqw",
        }}
      >
        <div
          style={{
            width: "24%",
            flexShrink: 0,
            background: "#163a6b",
            color: "#fff",
            padding: "1.1cqw 0.9cqw 1.2cqw",
            textAlign: "center",
            boxSizing: "border-box",
          }}
        >
          <img
            src={icpBrasil.url}
            alt="ICP Brasil"
            style={{
              height: "5.2cqw",
              width: "auto",
              margin: "0 auto 0.55cqw",
              display: "block",
              filter: "brightness(0) invert(1)",
            }}
          />
          <div
            style={{
              fontSize: "1.45cqw",
              fontWeight: 700,
              lineHeight: 1.12,
              textTransform: "uppercase",
              letterSpacing: "0.01em",
            }}
          >
            Assinatura eletrônica
            <br />
            qualificada
          </div>
          <div style={{ marginTop: "0.5cqw", fontSize: "1.2cqw", lineHeight: 1.2 }}>
            Conforme MP 2.200-2/01
            <br />e Lei 14.063/20.
          </div>
        </div>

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
          <p style={linha}>
            Atestado médico assinado digitalmente por {medico} em {dataHoraAssinatura}, conforme MP
            nº 2.200-2/2001, Resolução Nº CFM 2.299/2021 e Resolução CFM Nº 2.381/2024.
          </p>
          <p style={{ ...linha, marginTop: "0.65cqw" }}>
            A exibição do CID no atestado médico foi solicitada pelo paciente (ou representante
            legal), conforme Art. 5º CFM 1658/02.
          </p>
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
    </div>
  );
}
