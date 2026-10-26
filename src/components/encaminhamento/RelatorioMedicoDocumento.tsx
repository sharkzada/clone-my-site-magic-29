import { useEffect, useState } from "react";
import { formatarCpf } from "@/lib/formato";
import {
  formatarDataBr,
  normalizarTipoDocumento,
  rotuloTipoDocumento,
  type Encaminhamento,
} from "@/lib/encaminhamento-tipos";
import { logoHospital } from "@/lib/hospitais";
import icpBrasil from "@/assets/icp-brasil.png.asset.json";

export type DadosRelatorio = Pick<
  Encaminhamento,
  | "codigo"
  | "tipo_documento"
  | "paciente_nome"
  | "paciente_sexo"
  | "paciente_cpf"
  | "data_emissao"
  | "texto_declaracao"
  | "medico_nome"
  | "medico_crm"
  | "medico_uf"
  | "especialidade"
  | "consultorio"
  | "endereco"
  | "telefone"
  | "emitido_em"
> & {
  /** Nome do hospital para a logo de fundo (igual ao atestado). */
  hospital?: string | null;
};

/**
 * Relatório Médico — layout fiel ao PDF/foto CFM.
 * Único por documento: QR, código CFMP e link de consulta.
 */
export function RelatorioMedicoDocumento({
  dados,
  marcaDagua = false,
  onEditarCampo,
}: {
  dados: DadosRelatorio;
  marcaDagua?: boolean;
  onEditarCampo?: (campo: string) => void;
}) {
  const [qr, setQr] = useState("");
  const origem = typeof window === "undefined" ? "" : window.location.origin;
  const urlConsulta = `${origem}/consulta-documento/${dados.codigo}`;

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

  const dataEmissao = formatarDataBr(dados.data_emissao);
  const emitido = dados.emitido_em ? new Date(dados.emitido_em) : new Date();
  const dataHoraAssinatura = `${emitido.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })} ${emitido.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })}`;
  const tipoDoc = normalizarTipoDocumento(dados.tipo_documento);
  const tituloDoc = rotuloTipoDocumento(tipoDoc);
  const rotuloAssinatura =
    tipoDoc === "RECEITA MÉDICA"
      ? "Receita médica"
      : tipoDoc === "SOLICITAÇÃO DE EXAME"
        ? "Solicitação de exame"
        : tipoDoc === "ENCAMINHAMENTO MÉDICO"
          ? "Encaminhamento médico"
          : "Relatório Médico";

  const linha = {
    margin: 0,
    padding: 0,
  } as const;

  // Mesma regra do atestado: logo colorida, bem clarinha, no fundo.
  const logoUrl =
    logoHospital(dados.hospital) ?? logoHospital(dados.consultorio) ?? null;
  const logoExterna = /^https?:\/\//i.test(logoUrl ?? "");

  return (
    <div
      className="relatorio-medico-doc w-full"
      style={{ containerType: "inline-size", display: "grid" }}
    >
      <div
        aria-hidden
        style={{
          gridArea: "1 / 1",
          aspectRatio: "210 / 297",
          width: "100%",
          visibility: "hidden",
          pointerEvents: "none",
        }}
      />
      <div
        className="relative w-full overflow-hidden bg-white text-black"
        style={{
          gridArea: "1 / 1",
          display: "flex",
          flexDirection: "column",
          alignSelf: "stretch",
          justifySelf: "stretch",
          fontFamily: "Arial, Helvetica, sans-serif",
          boxSizing: "border-box",
          padding: "5.5% 6.5% 4%",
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
            {...(logoExterna ? { crossOrigin: "anonymous" as const } : {})}
            style={{
              width: "58%",
              maxHeight: "42%",
              objectFit: "contain",
              opacity: 0.2,
            }}
          />
        </div>
      )}

      {/* Marca d'água da prévia — grade diagonal cobrindo o documento inteiro (igual ao atestado) */}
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
                PRÉVIA DO DOCUMENTO&nbsp;&nbsp;&nbsp;•&nbsp;&nbsp;&nbsp;PRÉVIA DO DOCUMENTO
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
          flex: "1 1 auto",
          minHeight: "100%",
        }}
      >
      {/* Quadrado do título — igual ao original */}
      <div style={{ display: "flex", justifyContent: "center", marginBottom: "3.5cqw" }}>
        <div
          style={{
            border: "2px solid #000",
            padding: "1cqw 4.5cqw",
            fontSize: tituloDoc.length > 28 ? "2.6cqw" : "3.5cqw",
            fontWeight: 700,
            letterSpacing: "0.04em",
            lineHeight: 1.2,
            textAlign: "center",
            boxSizing: "border-box",
            maxWidth: "92%",
          }}
        >
          <Zona campo="tipo_documento">{tituloDoc}</Zona>
        </div>
      </div>

      {/* Linha 1: Consultorio ………… Data de emissão */}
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
          <b>Consultorio</b> <Zona campo="consultorio">{dados.consultorio || "\u00a0"}</Zona>
        </p>
        <p style={{ ...linha, flexShrink: 0, whiteSpace: "nowrap" }}>
          <b>Data de emissão:</b> <Zona campo="data_emissao">{dataEmissao}</Zona>
        </p>
      </div>

      {/* Endereço/telefone opcionais: some o campo no painel → some no documento */}
      {Boolean(dados.endereco?.trim()) && (
        <p style={{ ...linha, marginTop: "0.4cqw", fontSize: "2.4cqw", lineHeight: 1.35 }}>
          <b>Endereço:</b> <Zona campo="endereco">{dados.endereco}</Zona>
        </p>
      )}
      {Boolean(dados.telefone?.trim()) && (
        <p style={{ ...linha, marginTop: "0.4cqw", fontSize: "2.4cqw", lineHeight: 1.35 }}>
          <b>Telefone:</b> <Zona campo="telefone">{dados.telefone}</Zona>
        </p>
      )}

      {/* Médico (verde) ………… CRM */}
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
          <Zona campo="medico_nome">Dr(a). {dados.medico_nome}</Zona>
        </p>
        <p style={{ ...linha, flexShrink: 0, fontSize: "2.4cqw", whiteSpace: "nowrap" }}>
          <b>CRM:</b> <Zona campo="medico_crm">{dados.medico_crm}</Zona>
          {" - "}
          <Zona campo="medico_uf">{dados.medico_uf}</Zona>
        </p>
      </div>
      <p style={{ ...linha, marginTop: "0.3cqw", fontSize: "2.35cqw", lineHeight: 1.3 }}>
        <Zona campo="especialidade">{dados.especialidade}</Zona>
      </p>

      {/* Barra paciente: linha — Paciente/Sexo — CPF — linha */}
      <hr style={{ border: "none", borderTop: "1.5px solid #000", margin: "2.6cqw 0 1.6cqw" }} />

      <div style={{ fontSize: "2.5cqw", lineHeight: 1.4 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "baseline",
            gap: "2cqw",
          }}
        >
          <p style={{ ...linha, minWidth: 0 }}>
            <b>Paciente:</b>{" "}
            <Zona campo="paciente_nome">{dados.paciente_nome || "—"}</Zona>
          </p>
          <p style={{ ...linha, flexShrink: 0, whiteSpace: "nowrap" }}>
            <b>Sexo:</b> <Zona campo="paciente_sexo">{dados.paciente_sexo || "—"}</Zona>
          </p>
        </div>
        <p style={{ ...linha, marginTop: "0.55cqw" }}>
          <b>CPF:</b>{" "}
          <Zona campo="paciente_cpf">
            {dados.paciente_cpf ? formatarCpf(dados.paciente_cpf) : "—"}
          </Zona>
        </p>
      </div>

      <hr style={{ border: "none", borderTop: "1.5px solid #000", margin: "1.6cqw 0 2.4cqw" }} />

      {/* Declaração */}
      <div
        role={onEditarCampo ? "button" : undefined}
        tabIndex={onEditarCampo ? 0 : undefined}
        onClick={onEditarCampo ? () => onEditarCampo("texto_declaracao") : undefined}
        onKeyDown={
          onEditarCampo
            ? (e) => e.key === "Enter" && onEditarCampo("texto_declaracao")
            : undefined
        }
        style={{
          fontSize: "2.65cqw",
          lineHeight: 1.48,
          textAlign: "justify",
          whiteSpace: "pre-wrap",
          minHeight: "32cqw",
          cursor: onEditarCampo ? "pointer" : undefined,
        }}
      >
        {dados.texto_declaracao || "—"}
      </div>

      {/* Rodapé no fluxo — encosta no fim da página A4 sem absolute (não corta no PDF). */}
      <div
        style={{
          marginTop: "auto",
          paddingTop: "3cqw",
          flexShrink: 0,
          display: "flex",
          alignItems: "flex-end",
          gap: "1.8cqw",
        }}
      >
        {/* ICP — caixa azul como no original */}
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

        {/* Texto legal */}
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
            {rotuloAssinatura} assinado digitalmente por {dados.medico_nome} em {dataHoraAssinatura},
            conforme MP nº 2.200-2/2001, Resolução Nº CFM 2.299/2021 e Resolução CFM Nº 2.381/2024.
          </p>
          <p style={{ ...linha, marginTop: "0.65cqw" }}>
            O documento médico poderá ser validado em https://validar.iti.gov.br.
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

        {/* QR + código únicos deste documento */}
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
    </div>
  );
}
