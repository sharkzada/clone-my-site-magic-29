import { createFileRoute, redirect } from "@tanstack/react-router";

/** Alias para anúncios / Google Meu Negócio — aponta para o conteúdo institucional. */
export const Route = createFileRoute("/infos")({
  beforeLoad: () => {
    throw redirect({ to: "/blog" });
  },
});
