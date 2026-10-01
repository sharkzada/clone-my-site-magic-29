import { createFileRoute } from "@tanstack/react-router";
import { Lista, PaginaLegal, Secao } from "@/components/site/PaginaLegal";
import { abrirPreferenciasCookies } from "@/lib/consentimento";

const TITULO = "Política de Cookies | ValidDoc Atestados";
const DESCRICAO =
  "Quais cookies o site da ValidDoc utiliza, para que servem e como você pode aceitar, recusar ou alterar as suas preferências a qualquer momento.";

export const Route = createFileRoute("/cookies")({
  component: Cookies,
  head: () => ({
    meta: [
      { title: TITULO },
      { name: "description", content: DESCRICAO },
      { property: "og:title", content: TITULO },
      { property: "og:description", content: DESCRICAO },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://validqrcode.online/cookies" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: "https://validqrcode.online/cookies" }],
  }),
});

function Cookies() {
  return (
    <PaginaLegal
      titulo="Política de Cookies"
      atualizado="agosto de 2026"
      resumo="Cookies são pequenos arquivos guardados no seu dispositivo. Usamos apenas os necessários por padrão; os de análise e publicidade dependem do seu consentimento e podem ser alterados quando quiser."
    >
      <Secao titulo="1. Cookies necessários">
        <p>
          Mantêm o site funcionando: segurança, prevenção a fraudes, preservação das respostas do
          formulário e memória da sua escolha de cookies. Não podem ser desativados.
        </p>
      </Secao>

      <Secao titulo="2. Cookies de análise">
        <p>
          Google Analytics 4 e Google Tag Manager, usados de forma agregada para entender páginas
          mais visitadas e melhorar a navegação. Só são carregados após o seu aceite.
        </p>
      </Secao>

      <Secao titulo="3. Cookies de publicidade">
        <p>
          Google Ads e UTMify, usados para medir campanhas e conversões. Só são carregados após o seu
          aceite.
        </p>
      </Secao>

      <Secao titulo="4. Como gerenciar">
        <Lista
          itens={[
            "Use o botão abaixo para rever as suas escolhas a qualquer momento.",
            "Você também pode apagar ou bloquear cookies nas configurações do seu navegador.",
            "Bloquear os cookies necessários pode impedir o envio da solicitação.",
          ]}
        />
        <button
          onClick={abrirPreferenciasCookies}
          className="mt-2 rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground"
        >
          Gerenciar preferências de cookies
        </button>
      </Secao>
    </PaginaLegal>
  );
}
