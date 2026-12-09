import type { ModeloAtestado } from "@/lib/modelos";
import {
  MatrizAtestado,
  type DadosAtestado,
} from "./AtestadoDocumento";

/**
 * Assinatura física: mesma matriz digital (CFM), com carimbo abaixo do CID e sem QR.
 * Mantido como entrada dedicada para prévias/testes que forçam o modo físico.
 */
export function AtestadoMatrizFisica({
  dados,
  previa = false,
  validado = false,
  marcaDagua = false,
  modelo,
}: {
  dados: DadosAtestado;
  previa?: boolean;
  validado?: boolean;
  marcaDagua?: boolean;
  modelo?: ModeloAtestado;
}) {
  return (
    <MatrizAtestado
      dados={{ ...dados, tipoAssinatura: "fisica" }}
      previa={previa}
      validado={validado}
      marcaDagua={marcaDagua}
      forcarFisica
      {...(modelo ? { modelo } : {})}
    />
  );
}
