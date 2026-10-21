import { useEffect, useState } from "react";
import { formatarCpf } from "@/lib/formato";
import { formatarDataBr, type Encaminhamento } from "@/lib/encaminhamento-tipos";
import icpBrasil from "@/assets/icp-brasil.png.asset.json";

export type DadosRelatorio = Pick<
  Encaminhamento,
  | "codigo"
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
>;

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
          width: 240,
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
        className={`cursor-pointer rounded-sm outline-dashed outline-1 outline-transparent transition hover:bg-emerald-50 hover:outline-emerald-600/50 ${className}`}
      >
        {children}
      </span>
    );
  }

  const dataEmissao = formatarDataBr(dados.data_emissao);
  const emitido = dados.emitido_em ? new Date(dados.emitido_em) : new Date();
  const dataAssinatura = emitido.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  const horaAssinatura = emitido.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  return (
    <div
      className="relative flex aspect-[1/1.414] w-full flex-col overflow-hidden bg-white p-[5.5%] text-black shadow-sm ring-1 ring-border"
      style={{ containerType: "inline-size", fontFamily: "Arial, Helvetica, sans-serif" }}
    >
      {marcaDagua && (
        <div aria-hidden className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center">
          <span className="-rotate-45 text-[8cqw] font-bold uppercase text-red-500/30">Prévia</span>
        </div>
      )}

      <div className="relative z-10 flex flex-1 flex-col text-[2.55cqw] leading-snug">
        <div className="mb-[2.2cqw] flex justify-center">
          <div className="border border-black px-[3.2cqw] py-[0.7cqw] text-[3.1cqw] font-bold tracking-wide">
            RELATÓRIO MÉDICO
          </div>
        </div>

        <div className="flex justify-between gap-[2cqw]">
          <div className="min-w-0 flex-1 space-y-[0.35cqw]">
            <p>
              <span className="font-bold">Consultorio</span>{" "}
              <Zona campo="consultorio">{dados.consultorio || "\u00a0"}</Zona>
            </p>
            <p>
              <span className="font-bold">Endereço:</span>{" "}
              <Zona campo="endereco">{dados.endereco || "—"}</Zona>
            </p>
            <p>
              <span className="font-bold">Telefone:</span>{" "}
              <Zona campo="telefone">{dados.telefone || "—"}</Zona>
            </p>
            <p className="pt-[1.4cqw] font-bold text-[#1f7a3a]">
              <Zona campo="medico_nome">Dr(a). {dados.medico_nome}</Zona>
            </p>
            <p className="text-[2.35cqw]">
              <Zona campo="especialidade">{dados.especialidade}</Zona>
            </p>
          </div>
          <div className="shrink-0 space-y-[0.35cqw] text-right">
            <p>
              <span className="font-bold">Data de emissão:</span>{" "}
              <Zona campo="data_emissao">{dataEmissao}</Zona>
            </p>
            <p>
              <span className="font-bold">CRM:</span>{" "}
              <Zona campo="medico_crm">{dados.medico_crm}</Zona> -{" "}
              <Zona campo="medico_uf">{dados.medico_uf}</Zona>
            </p>
          </div>
        </div>

        <hr className="my-[1.8cqw] border-t border-black" />

        <div className="space-y-[0.5cqw]">
          <p>
            <span className="font-bold">Paciente:</span>{" "}
            <Zona campo="paciente_nome" className="font-semibold">
              {dados.paciente_nome || "—"}
            </Zona>
          </p>
          <p>
            <span className="font-bold">Sexo:</span>{" "}
            <Zona campo="paciente_sexo">{dados.paciente_sexo || "—"}</Zona>
            <span className="inline-block w-[3cqw]" />
            <span className="font-bold">CPF:</span>{" "}
            <Zona campo="paciente_cpf">
              {dados.paciente_cpf ? formatarCpf(dados.paciente_cpf) : "—"}
            </Zona>
          </p>
        </div>

        <hr className="my-[1.8cqw] border-t border-black" />

        <Zona
          campo="texto_declaracao"
          className="block flex-1 whitespace-pre-wrap text-justify text-[2.65cqw] leading-[1.45]"
        >
          {dados.texto_declaracao || "—"}
        </Zona>

        <div className="mt-auto flex items-end justify-between gap-[1.5cqw] pt-[2.5cqw]">
          <div className="w-[28%] shrink-0">
            <div className="bg-[#1a3a6b] px-[1cqw] py-[0.9cqw] text-center text-white">
              <img
                src={icpBrasil.url}
                alt="ICP Brasil"
                className="mx-auto mb-[0.4cqw] h-[5cqw] w-auto brightness-0 invert"
              />
              <p className="text-[1.45cqw] font-bold uppercase leading-tight tracking-wide">
                Assinatura eletrônica qualificada
              </p>
              <p className="mt-[0.3cqw] text-[1.2cqw] leading-tight opacity-95">
                Conforme MP 2.200-2/01 e Lei 14.063/20.
              </p>
            </div>
          </div>

          <div className="min-w-0 flex-1 px-[0.5cqw] text-[1.55cqw] leading-snug text-neutral-800">
            <p>
              Relatório Médico assinado digitalmente por {dados.medico_nome} em {dataAssinatura}{" "}
              {horaAssinatura}, conforme MP nº 2.200-2/2001, Resolução Nº CFM 2.299/2021 e Resolução
              CFM Nº 2.381/2024.
            </p>
            <p className="mt-[0.6cqw]">
              O documento médico poderá ser validado em https://validar.iti.gov.br.
            </p>
            <p className="mt-[0.4cqw]">Acesse o documento em:</p>
            <p className="break-all text-[1.4cqw] text-blue-800 underline">{urlConsulta}</p>
          </div>

          <div className="flex w-[22%] shrink-0 flex-col items-center">
            {qr ? (
              <img src={qr} alt="QR Code" className="size-[14cqw]" />
            ) : (
              <div className="size-[14cqw] bg-neutral-100" />
            )}
            <p className="mt-[0.5cqw] text-center text-[1.85cqw] font-bold tracking-wide">
              {dados.codigo}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
