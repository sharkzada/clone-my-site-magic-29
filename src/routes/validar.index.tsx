import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useState } from "react";

export const Route = createFileRoute("/validar/")({
  head: () => ({
    meta: [
      { title: "Consulta de autenticidade" },
      {
        name: "description",
        content:
          "Informe o código impresso no documento ou escaneie o QR Code para verificar a autenticidade do registro.",
      },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Consulta de autenticidade" },
      {
        property: "og:description",
        content: "Consulta pública de autenticidade de documentos por código.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Consulta,
});

function Consulta() {
  const navigate = useNavigate();
  const [codigo, setCodigo] = useState("");

  return (
    <div className="min-h-screen bg-surface px-5 py-10">
      <div className="mx-auto w-full max-w-lg">
        <h1 className="text-3xl font-extrabold tracking-tight">Validar documento</h1>
        <p className="mt-2 text-base text-muted-foreground">
          Informe o código impresso no documento ou escaneie o QR Code.
        </p>

        <form
          className="mt-6 rounded-2xl bg-background p-5 shadow-sm ring-1 ring-border"
          onSubmit={(e) => {
            e.preventDefault();
            const limpo = codigo.trim().toUpperCase();
            if (limpo) void navigate({ to: "/validar/$codigo", params: { codigo: limpo } });
          }}
        >
          <label htmlFor="codigo" className="text-sm font-semibold">
            Código do documento
          </label>
          <div className="mt-2 flex gap-3">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
              <input
                id="codigo"
                value={codigo}
                onChange={(e) => setCodigo(e.target.value.toUpperCase())}
                placeholder="XXXXXXXX"
                className="w-full rounded-xl border border-border bg-background py-3 pl-10 pr-4 text-lg tracking-wide outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-primary px-5 py-3 text-base font-semibold text-primary-foreground"
            >
              Consultar
            </button>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            O código aparece no documento e na URL após validar o QR Code.
          </p>
        </form>
      </div>
    </div>
  );
}
