import type { CSSProperties } from "react";
import icpBrasil from "@/assets/icp-brasil.png.asset.json";

/**
 * Selo oficial de assinatura eletrônica qualificada (ICP-Brasil).
 * Layout: título + chave ICP | divisor | base legal — igual ao selo de referência.
 */
export function SeloIcpQualificada({
  className = "",
  estilo,
}: {
  className?: string;
  /** Estilos extras (ex.: width no PDF). */
  estilo?: CSSProperties;
}) {
  return (
    <div
      className={className}
      style={{
        background: "#0b2a5b",
        color: "#fff",
        borderRadius: "0.4em",
        padding: "0.55em 0.7em 0.65em",
        boxSizing: "border-box",
        fontFamily: "Arial, Helvetica, sans-serif",
        ...estilo,
      }}
    >
      <div style={{ textAlign: "center", lineHeight: 1.05, marginBottom: "0.5em" }}>
        <div
          style={{
            fontSize: "0.52em",
            fontWeight: 700,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
          }}
        >
          Assinatura eletrônica
        </div>
        <div
          style={{
            marginTop: "0.12em",
            fontSize: "0.82em",
            fontWeight: 800,
            letterSpacing: "0.04em",
            textTransform: "uppercase",
            color: "#7ec8ff",
          }}
        >
          Qualificada
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: "0.55em" }}>
        <img
          src={icpBrasil.url}
          alt="ICP Brasil"
          style={{
            height: "2.55em",
            width: "auto",
            display: "block",
            flexShrink: 0,
            filter: "brightness(0) invert(1)",
          }}
        />
        <div
          aria-hidden
          style={{
            width: 1,
            alignSelf: "stretch",
            background: "rgba(255,255,255,0.9)",
            flexShrink: 0,
          }}
        />
        <div
          style={{
            fontSize: "0.58em",
            lineHeight: 1.28,
            fontWeight: 600,
            minWidth: 0,
          }}
        >
          <div>Conforme</div>
          <div>MP 2.200-2/01</div>
          <div>e Lei 14.063/20</div>
        </div>
      </div>
    </div>
  );
}

/** Versão compacta pra tela de consulta pública (não o PDF). */
export function MarcaIcpConsulta({ className = "" }: { className?: string }) {
  return (
    <div className={`inline-flex items-center gap-2 ${className}`}>
      <img
        src={icpBrasil.url}
        alt="ICP Brasil"
        className="h-9 w-auto object-contain object-left"
        style={{ maxWidth: "4.5rem" }}
      />
    </div>
  );
}
