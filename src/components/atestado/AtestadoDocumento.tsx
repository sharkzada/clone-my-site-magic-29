import { useEffect, useState } from "react";
import { formatarData, porExtenso } from "@/lib/atestado-tipos";
import { formatarCpf } from "@/lib/formato";

import { preencher, useModeloAtestado, type ModeloAtestado } from "@/lib/modelos";
import assinaturaHelena from "@/assets/assinatura-helena.png.asset.json";
import assinaturaKarineBloco from "@/assets/assinatura-karine-bloco.png.asset.json";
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
  const [qr, setQr] = useState<string>("");

  function Zona({
    campo,
    children,
    className = "",
  }: {
    campo: string;
    children: React.ReactNode;
    className?: string;
  }) {
    if (!onEditarCampo) return <div className={className}>{children}</div>;
    return (
      <div
        role="button"
        tabIndex={0}
        title="Clique para editar"
        onClick={(e) => {
          e.stopPropagation();
          onEditarCampo(campo);
        }}
        onKeyDown={(e) => e.key === "Enter" && onEditarCampo(campo)}
        className={`cursor-pointer rounded-[0.4cqw] outline-dashed outline-1 outline-transparent transition hover:bg-primary/5 hover:outline-primary/60 ${className}`}
      >
        {children}
      </div>
    );
  }

  useEffect(() => {
    const origem = typeof window === "undefined" ? "" : window.location.origin;
    // Carregado só no navegador: a biblioteca de QR quebra no servidor.
    import("qrcode")
      .then(({ default: QRCode }) =>
        QRCode.toDataURL(`${origem}/validar/${dados.codigo}`, {
          margin: 0,
          width: 260,
          color: { dark: "#000000", light: "#ffffff" },
        }),
      )
      .then(setQr)
      .catch(() => setQr(""));
  }, [dados.codigo]);

  const emissao = dados.dataEmissao ?? new Date().toISOString().slice(0, 10);
  const instituicao =
    modelo.hospital_nome.trim() || dados.hospital?.trim() || "Clínica Médica Parceira";
  const logo = modelo.logo_url || null;
  const medico = dados.medicoNome?.trim() || modelo.medico_nome;
  const crm = dados.medicoCrm?.trim() || modelo.medico_crm;
  const inicio = dados.inicio || emissao;
  const modeloRj = modelo.regiao.trim().toUpperCase() === "RJ";
  const assinatura = modeloRj
    ? assinaturaKarineBloco.url
    : modelo.assinatura_url || assinaturaHelena.url;

  const valores: Record<string, string> = {
    paciente: dados.pacienteNome || "—",
    cpf: dados.cpf ? formatarCpf(dados.cpf) : "—",
    dias: String(dados.dias),
    dias_extenso: porExtenso(dados.dias).toUpperCase(),
    inicio: formatarData(inicio),
    cidade: dados.cidade || "—",
    estado: dados.estado ? ` - ${dados.estado}` : "",
    data_extenso: dataExtenso(emissao),
    hospital: instituicao,
    medico,
    crm,
    cid: dados.cid ?? "",
    codigo: dados.codigo,
  };

  const nascimento = dados.nascimento ? formatarData(dados.nascimento) : "—";
  // Endereço do atestado: somente município/cidade e estado (sem CEP e sem rua).
  const endereco = [dados.cidade?.trim(), dados.estado?.trim()]
    .filter(Boolean)
    .join(" - ");

  return (
    <div
      className="atestado-documento relative flex aspect-[1/1.414] w-full flex-col overflow-hidden bg-background p-[5%] text-foreground shadow-sm ring-1 ring-border"
      style={{ containerType: "inline-size", fontFamily: "Arial, Helvetica, sans-serif" }}
    >
      {marcaDagua && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center overflow-hidden"
        >
          <div className="absolute -inset-[45%] flex -rotate-[32deg] flex-col items-center justify-center gap-[4cqw]">
            {Array.from({ length: 9 }).map((_, i) => (
              <span
                key={i}
                className="select-none whitespace-nowrap text-[8cqw] font-bold uppercase leading-none text-destructive opacity-35"
              >
                PRÉVIA DO SEU ATESTADO&nbsp;&nbsp;&nbsp;&nbsp;•&nbsp;&nbsp;&nbsp;&nbsp;PRÉVIA DO SEU
                ATESTADO
              </span>
            ))}
          </div>
        </div>
      )}
      <div className="relative z-10 flex h-full flex-col">
        {/* Cabeçalho: logo + caixa de validação com QR Code */}
        <div className="flex items-start justify-between gap-[3cqw]">
          <Zona
            campo="logo_url"
            className={`flex h-[16cqw] items-center justify-center overflow-hidden ${
              modelo.mostrar_qr ? "w-[40%]" : "w-full"
            }`}
          >
            {logo ? (
              <img
                src={logo}
                alt={instituicao}
                crossOrigin="anonymous"
                className="max-h-full max-w-full object-contain"
              />
            ) : (
              <span className="line-clamp-3 break-words text-center text-[2.6cqw] font-bold leading-tight">
                {instituicao.length > 60 ? `${instituicao.slice(0, 60)}…` : instituicao}
              </span>
            )}
          </Zona>

          {modelo.mostrar_qr && (
            <Zona
              campo="qr_titulo"
              className="flex w-[52%] gap-[1.6cqw] rounded-[0.6cqw] bg-surface p-[1.4cqw] ring-1 ring-border"
            >
              <div className="flex-1">
                <p className="text-[1.5cqw] font-bold leading-tight">{modelo.qr_titulo}</p>
                <ol className="mt-[0.7cqw] space-y-[0.3cqw] text-[1.25cqw] leading-tight">
                  {modelo.qr_passos.map((passo, i) => (
                    <li key={`${passo}-${i}`} className="flex gap-[0.6cqw]">
                      <span className="mt-[0.1cqw] flex size-[1.5cqw] shrink-0 items-center justify-center rounded-full text-[1cqw] font-bold ring-1 ring-foreground">
                        {i + 1}
                      </span>
                      <span>{passo}</span>
                    </li>
                  ))}
                </ol>
              </div>
              <div className="flex w-[10cqw] shrink-0 items-start justify-end">
                {qr ? (
                  <img src={qr} alt="QR Code de validação" className="w-full" />
                ) : (
                  <div className="aspect-square w-full bg-muted" />
                )}
              </div>
            </Zona>
          )}
        </div>

        {/* Identificação do paciente */}
        <div className="mt-[3.4cqw] text-[2cqw] leading-[1.6]">
          <p className="font-bold">Paciente:</p>
          <p>{dados.pacienteNome || "—"}</p>
          <p className="font-bold">CPF do Paciente:</p>
          <div className="flex flex-wrap items-baseline gap-x-[6cqw]">
            <span>{valores['cpf']}</span>
            <span>Nascimento: {nascimento}</span>
            <span>Emissão: {emissaoCompleta(dados)}</span>
          </div>
          <p className="font-bold">Endereço:</p>
          <p>{endereco || "—"}</p>
        </div>

        <div className="mt-[2.4cqw] border-t border-foreground" />

        {/* Título */}
        <Zona campo="titulo" className="mt-[5cqw]">
          <h3 className="text-center text-[3.2cqw] font-bold">{modelo.titulo}</h3>
        </Zona>

        {/* Corpo */}
        <Zona campo="texto_corpo" className="mt-[4.5cqw]">
          <p className="whitespace-pre-line text-justify text-[2cqw] leading-[2]">
            {dados.textoCorpo?.trim() ? (
              preencher(dados.textoCorpo, valores)
            ) : (
              <>
                Atesto que atendi nesta data o(a) Sr(a){" "}
                <span className="font-bold">{valores['paciente']}</span>, portador do CPF{" "}
                <span className="font-bold">{valores['cpf']}</span>, sendo necessário seu afastamento
                do local de trabalho por {valores['dias']} ({valores['dias_extenso']}) dia(s), a
                partir de {valores['inicio']}, tendo como causa do atendimento o código abaixo:
              </>
            )}
          </p>
        </Zona>

        {dados.cid && (
          <Zona campo="rotulo_cid" className="mt-[5cqw]">
            <p className="text-[2cqw]">
              CID 10- <span className="font-bold">{dados.cid}</span>
            </p>
            <p className="text-[2cqw] text-muted-foreground">Código da Doença</p>
          </Zona>
        )}

        {/* A assinatura só aparece no documento final (após o pagamento). */}
        {modelo.mostrar_assinatura && !previa && (
          <Zona campo="medico_nome" className="ml-auto mr-[8%] mt-[8cqw] w-[36%]">
            <img
              src={assinatura}
              alt={`Assinatura de ${medico}`}
              crossOrigin="anonymous"
              className="mx-auto w-full object-contain"
              style={{ filter: "contrast(1.35)" }}
            />
            {!modeloRj && (
              <div className="-mt-[1cqw] border-t border-foreground pt-[0.6cqw] text-center text-[1.7cqw]">
                ({medico})
              </div>
            )}
          </Zona>
        )}


        {/* Rodapé ICP-Brasil */}
        <div className="mt-auto">
          <div className="flex items-center justify-center gap-[2cqw]">
            <img
              src={icpBrasil.url}
              alt="ICP Brasil"
              crossOrigin="anonymous"
              className="h-[5cqw] object-contain"
            />
            <div className="text-center text-[1.5cqw] leading-snug text-muted-foreground">
              <p>ESTE DOCUMENTO FOI ASSINADO DIGITALMENTE COM CERTIFICADO DIGITAL PADRÃO</p>
              <p>ICP-BRASIL AMPARADO PELA MEDIDA PROVISÓRIA 2200-2/2001</p>
              <p className="font-bold text-foreground">
                {medico.replace(/^Dr[a]?\.\s*/i, (m) => (m.toLowerCase().startsWith("dra") ? "Dr(a). " : "Dr(a). ")).toUpperCase()}
                {" | "}CRM {crm}
              </p>
            </div>
          </div>
          <p className="mt-[1.2cqw] text-center text-[1.4cqw] text-muted-foreground">
            A exibição do CID no atestado médico foi solicitada pelo paciente (ou representante
            legal), conforme Art. 5º CFM 1658/02.
          </p>
          {modelo.mostrar_codigo && (
            <Zona campo="texto_codigo" className="mt-[0.8cqw]">
              <p className="text-right text-[1.4cqw] text-muted-foreground">
                {preencher(modelo.texto_codigo, valores)}
                {validado ? " • Documento validado" : previa ? " • Prévia" : ""}
              </p>
            </Zona>
          )}
        </div>
      </div>
    </div>
  );
}
