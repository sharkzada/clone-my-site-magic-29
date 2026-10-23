import { useState } from "react";
import {
  Bell,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  FileText,
  Loader2,
  MessageCircle,
  Sparkles,
  Ticket,
  Trash2,
  Users,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { limparChatsECarregarExemplos } from "@/lib/chat-demo.functions";

type Passo = {
  Icon: typeof MessageCircle;
  titulo: string;
  texto: string;
  dica?: string;
};

const PASSOS: Passo[] = [
  {
    Icon: MessageCircle,
    titulo: "1. Chat CRM — atendimento ao vivo",
    texto:
      "Aqui entram os pacientes que pediram atendente. Conversas com “Aguardando” estão na fila: clique em Assumir, responda e finalize quando terminar.",
    dica: "Os chats com nome [EXEMPLO] são só treino — pode abrir e praticar sem medo.",
  },
  {
    Icon: ClipboardList,
    titulo: "2. Pendentes — pedidos esperando emissão",
    texto:
      "Quando o paciente paga ou o fluxo fecha, o pedido aparece em Pendentes. Abra, confira os dados, emita o atestado e marque como validado.",
  },
  {
    Icon: FileText,
    titulo: "3. Atestados e Documentos",
    texto:
      "Atestados: histórico e edição de atestados médicos. Documentos: encaminhamentos, relatórios e afins. Use a prévia antes de liberar o PDF.",
  },
  {
    Icon: Sparkles,
    titulo: "4. Personalizado e Atestado RJ",
    texto:
      "Pedidos especiais (logo, textos, hospital) e fluxo RJ ficam nessas abas. Busque o paciente pelo CPF quando precisar.",
  },
  {
    Icon: Bell,
    titulo: "5. Avisos — notificação no app do paciente",
    texto:
      "Publique título + texto (+ imagem opcional). O paciente vê na aba Avisos da conta e pode receber sininho. Use o botão de sininho na lista pra republicar.",
  },
  {
    Icon: Ticket,
    titulo: "6. Cupons — desconto %",
    texto:
      "Gere um código com % de desconto, copie pra mandar no WhatsApp ou publique nos Avisos em datas comemorativas. O paciente resgata na conta e usa no Pix.",
  },
  {
    Icon: Wallet,
    titulo: "7. Saques — Pix de indicação",
    texto:
      "Aprova ou acompanha saques dos afiliados. Só quem tem permissão de dono vê esta aba.",
  },
  {
    Icon: Users,
    titulo: "8. Operadores, Site e Integrações",
    texto:
      "Operadores: quem atende e (se for o dono) chaves de recebimento. Site/Modelos/Integrações: conteúdo público, modelos de PDF e pagamentos.",
  },
];

/** Guia visual do painel — estilo “modal explicativo” do app do paciente. */
export function ComoUsarPainel({ ehAdmin }: { ehAdmin: boolean }) {
  const [passo, setPasso] = useState(0);
  const [limpando, setLimpando] = useState(false);
  const atual = PASSOS[passo]!;

  async function limparEExemplos() {
    if (
      !confirm(
        "Isso apaga TODOS os chats históricos do admin (mensagens e cobranças do chat).\n\nClientes, usuários, atestados e saques NÃO são apagados.\n\nDepois carrega 3 conversas [EXEMPLO] pra treinar. Continuar?",
      )
    ) {
      return;
    }
    setLimpando(true);
    try {
      const r = await limparChatsECarregarExemplos();
      toast.success(`Chats limpos. ${r.exemplos} exemplos carregados — abra a aba Chat CRM.`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLimpando(false);
    }
  }

  return (
    <div className="mt-4 space-y-4">
      <div className="overflow-hidden rounded-3xl border border-teal-900/10 bg-gradient-to-br from-teal-800 to-teal-950 text-white shadow-lg">
        <div className="px-5 pb-2 pt-5 sm:px-7 sm:pt-7">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wide">
            <BookOpen className="size-3.5" /> Como usar o painel
          </p>
          <h2 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
            Guia rápido pra equipe
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-teal-50/90">
            Mesma ideia do tutorial do paciente: passos curtos, linguagem simples. Use os exemplos no
            Chat CRM pra praticar sem atrapalhar clientes reais.
          </p>
        </div>

        <div className="mx-4 mb-4 rounded-2xl bg-white p-5 text-slate-900 shadow-sm sm:mx-6 sm:mb-6 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-teal-100 text-teal-800">
              <atual.Icon className="size-5" />
            </span>
            <div className="min-w-0">
              <h3 className="text-lg font-bold">{atual.titulo}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{atual.texto}</p>
              {atual.dica && (
                <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                  {atual.dica}
                </p>
              )}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={passo === 0}
              onClick={() => setPasso((p) => Math.max(0, p - 1))}
              className="rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold disabled:opacity-40"
            >
              Voltar
            </button>
            <button
              type="button"
              disabled={passo >= PASSOS.length - 1}
              onClick={() => setPasso((p) => Math.min(PASSOS.length - 1, p + 1))}
              className="rounded-full bg-teal-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
            >
              Próximo
            </button>
            <span className="ml-auto text-xs font-medium text-slate-400">
              {passo + 1} / {PASSOS.length}
            </span>
          </div>

          <div className="mt-4 flex gap-1.5">
            {PASSOS.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Passo ${i + 1}`}
                onClick={() => setPasso(i)}
                className={`h-1.5 flex-1 rounded-full ${i === passo ? "bg-teal-600" : i < passo ? "bg-teal-300" : "bg-slate-200"}`}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {PASSOS.map((p, i) => (
          <button
            key={p.titulo}
            type="button"
            onClick={() => setPasso(i)}
            className={`rounded-2xl border bg-white p-4 text-left shadow-sm transition ${
              i === passo ? "border-teal-500 ring-2 ring-teal-500/20" : "border-slate-100 hover:border-teal-200"
            }`}
          >
            <p className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <p.Icon className="size-4 text-teal-700" />
              {p.titulo}
            </p>
            <p className="mt-1 line-clamp-2 text-xs text-slate-500">{p.texto}</p>
          </button>
        ))}
      </div>

      {ehAdmin && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <h3 className="flex items-center gap-2 text-base font-bold text-amber-950">
            <Trash2 className="size-5" /> Preparar painel limpo (só admin)
          </h3>
          <p className="mt-2 text-sm text-amber-900/90">
            Apaga o histórico de chats antigos e deixa só 3 conversas{" "}
            <b>[EXEMPLO]</b> autoexplicativas na aba Chat CRM. Contas de clientes, atestados e saques
            permanecem.
          </p>
          <ul className="mt-3 space-y-1.5 text-xs text-amber-900/80">
            <li className="flex gap-2">
              <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-teal-700" />
              Mantém: usuários, clientes, atestados, documentos, cupons, saques
            </li>
            <li className="flex gap-2">
              <Trash2 className="mt-0.5 size-3.5 shrink-0 text-red-600" />
              Apaga: conversas, mensagens e cobranças avulsas do chat
            </li>
          </ul>
          <button
            type="button"
            disabled={limpando}
            onClick={() => void limparEExemplos()}
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-teal-800 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {limpando ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
            Limpar chats e carregar exemplos
          </button>
        </div>
      )}
    </div>
  );
}
