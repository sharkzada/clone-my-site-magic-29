import { createFileRoute } from "@tanstack/react-router";
import { Lista, PaginaLegal, Secao } from "@/components/site/PaginaLegal";
import { useSiteConfig } from "@/lib/site-config";

const TITULO = "Termos de Uso | Clicou Consulta";
const DESCRICAO =
  "Condições de uso da plataforma Clicou Consulta: escopo do atendimento por telemedicina, responsabilidades, pagamento, cancelamento e reembolso.";

export const Route = createFileRoute("/termos")({
  component: Termos,
  head: () => ({
    meta: [
      { title: TITULO },
      { name: "description", content: DESCRICAO },
      { property: "og:title", content: TITULO },
      { property: "og:description", content: DESCRICAO },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://validqrcode.online/termos" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: "https://validqrcode.online/termos" }],
  }),
});

function Termos() {
  const config = useSiteConfig();

  return (
    <PaginaLegal
      titulo="Termos de Uso"
      atualizado="agosto de 2026"
      resumo="Ao usar este site e solicitar um atendimento, você concorda com as condições abaixo. Leia com atenção, principalmente os limites do atendimento por telemedicina."
    >
      <Secao titulo="1. O que oferecemos">
        <p>
          A Clicou Consulta é uma plataforma que intermedeia o atendimento por telemedicina entre o paciente
          e médicos com CRM ativo, nos termos da Resolução CFM nº 2.314/2022. O documento é emitido
          com assinatura digital e validade em todo o território nacional.
        </p>
      </Secao>

      <Secao titulo="2. Limites do atendimento">
        <Lista
          itens={[
            "A telemedicina é indicada para condições de baixa complexidade e não substitui atendimento presencial de urgência ou emergência.",
            "A emissão do documento depende sempre da avaliação e do critério clínico do médico responsável.",
            "Informações falsas prestadas pelo paciente são de responsabilidade exclusiva dele e podem configurar crime (arts. 299 e 302 do Código Penal).",
          ]}
        />
      </Secao>

      <Secao titulo="3. Responsabilidades do usuário">
        <Lista
          itens={[
            "Informar dados verdadeiros, completos e atualizados.",
            "Ter no mínimo 18 anos ou estar assistido por responsável legal.",
            "Não utilizar o serviço para fins ilícitos, nem reproduzir, adulterar ou revender documentos emitidos.",
          ]}
        />
      </Secao>

      <Secao titulo="4. Pagamento">
        <p>
          Os valores são apresentados antes da conclusão do pedido e variam conforme o período de
          afastamento e os serviços adicionais escolhidos. O pagamento é feito via Pix e a
          solicitação só entra em análise após a confirmação.
        </p>
      </Secao>

      <Secao titulo="5. Cancelamento e reembolso">
        <Lista
          itens={[
            "Arrependimento em até 7 dias (art. 49 do CDC) enquanto o serviço não tiver sido executado: reembolso integral.",
            "Se o médico avaliar e concluir que não há indicação clínica para o documento, o valor é devolvido integralmente.",
            "Após a emissão e a entrega do documento, o serviço é considerado prestado e não há reembolso.",
          ]}
        />
      </Secao>

      <Secao titulo="6. Verificação de autenticidade">
        <p>
          Todo documento emitido possui um código e um QR Code que direcionam à página pública de
          verificação. Um documento só é exibido como válido depois de confirmado no nosso sistema.
        </p>
      </Secao>

      <Secao titulo="7. Propriedade intelectual">
        <p>
          Marca, layout, textos e software deste site pertencem à Clicou Consulta e não podem ser copiados
          sem autorização prévia por escrito.
        </p>
      </Secao>

      <Secao titulo="8. Foro e contato">
        <p>
          Estes termos são regidos pela lei brasileira. Dúvidas, reclamações e solicitações:{" "}
          <strong>{config.email}</strong> — <strong>{config.telefone}</strong>.
        </p>
      </Secao>
    </PaginaLegal>
  );
}
