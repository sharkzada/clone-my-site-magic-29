import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { meuAtestado } from "@/lib/clientes.functions";
import { AtestadoDocumento, type DadosAtestado } from "@/components/atestado/AtestadoDocumento";
import { AtestadoAcoes } from "./AtestadoContaItem";
import type { ModeloAtestado } from "@/lib/modelos";
import { lerCorPapel } from "@/lib/cor-receita";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

/** Cartão no chat: prévia protegida (sem assinatura) + Pix; após o webhook confirmar, o original. */
export function PedidoChatCard({
  codigo,
  pago,
  logado,
  onPago,
  onNovo,
  onPersonalizado,
  onEncaminhamento,
  onIncorreto,
}: {
  codigo: string;
  pago: boolean;
  logado: boolean;
  onPago: () => void;
  onNovo?: () => void;
  onPersonalizado?: () => void;
  onEncaminhamento?: () => void;
  onIncorreto?: () => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const acoesRef = useRef<HTMLDivElement>(null);
  const jaRolouPrevia = useRef(false);
  const onPagoRef = useRef(onPago);
  onPagoRef.current = onPago;
  const [conferido, setConferido] = useState(false);
  const [confirmarRefazer, setConfirmarRefazer] = useState(false);
  const chavePrevia = `previa-conferida-${codigo}`;
  const [previaOk, setPreviaOk] = useState<"ok" | "erro" | null>(null);
  useEffect(() => {
    const v = localStorage.getItem(chavePrevia);
    if (v === "ok" || v === "erro") setPreviaOk(v);
  }, [chavePrevia]);
  function marcarPrevia(v: "ok" | "erro") {
    localStorage.setItem(chavePrevia, v);
    setPreviaOk(v);
    if (v === "erro") onIncorreto?.();
  }
  const [pagoAtual, setPagoAtual] = useState(pago);
  const [doc, setDoc] = useState<{ dados: DadosAtestado; modelo?: ModeloAtestado; valor?: number } | null>(null);

  useEffect(() => { setPagoAtual(pago); }, [pago]);
  useEffect(() => {
    jaRolouPrevia.current = false;
  }, [codigo]);

  const carregar = useCallback(async () => {
    if (!logado) return;
    try {
      const r = await meuAtestado({ data: { codigo } });
      if (!r) return;
      if (r.pago) {
        setPagoAtual((antes) => {
          if (!antes) onPagoRef.current();
          return true;
        });
      }
      const c = r.campos;
      const s = (k: string) => (c[k] as string | null) ?? null;
      const proximo = {
        dados: {
          codigo: s("codigo") ?? codigo,
          pacienteNome: s("paciente_nome") ?? "",
          cpf: s("cpf") ?? undefined,
          nascimento: s("nascimento"),
          endereco: s("endereco"),
          cep: s("cep"),
          cidade: s("cidade") ?? undefined,
          estado: s("estado") ?? undefined,
          hospital: s("hospital") ?? undefined,
          dias: Number(c["dias"] ?? 1),
          inicio: s("inicio_sintomas") ?? "",
          cid: s("cid"),
          medicoNome: s("medico_nome"),
          medicoCrm: s("medico_crm"),
          medicoUf: s("medico_uf"),
          dataEmissao: s("data_emissao"),
          emitidoEm: s("emitido_em"),
          textoCorpo: s("texto_corpo"),
          tipoAssinatura: Array.isArray(c["extras"]) &&
            (c["extras"] as string[]).some((e) => String(e).toLowerCase() === "assinatura_fisica")
              ? "fisica"
              : "digital",
          corPapel: lerCorPapel(Array.isArray(c["extras"]) ? (c["extras"] as string[]) : null),
        },
        ...(r.modelo ? { modelo: r.modelo as unknown as ModeloAtestado } : {}),
      };
      // Só atualiza estado se mudou — evita re-scroll a cada poll de 3s.
      setDoc((antes) => {
        if (antes && antes.dados.codigo === proximo.dados.codigo && antes.dados.pacienteNome === proximo.dados.pacienteNome && antes.dados.dias === proximo.dados.dias && antes.dados.textoCorpo === proximo.dados.textoCorpo) {
          return antes;
        }
        return proximo;
      });
    } catch {
      /* tenta de novo no próximo ciclo */
    }
  }, [codigo, logado]);

  useEffect(() => { void carregar(); }, [carregar, pago]);

  // Rola UMA vez só quando a prévia monta — depois o paciente controla o scroll.
  useEffect(() => {
    if (!doc || pagoAtual || jaRolouPrevia.current) return;
    jaRolouPrevia.current = true;
    const t = window.setTimeout(() => {
      const scroller = rootRef.current?.closest("[data-chat-scroll]") as HTMLElement | null;
      if (scroller && rootRef.current) {
        const pad = 16;
        const bottom = rootRef.current.offsetTop + rootRef.current.offsetHeight;
        scroller.scrollTo({ top: Math.max(0, bottom - scroller.clientHeight + pad), behavior: "smooth" });
      }
    }, 250);
    return () => window.clearTimeout(t);
  }, [doc, codigo, pagoAtual]);

  // Enquanto não pagou, confere o status a cada 3s para virar verde na hora.
  useEffect(() => {
    if (!logado || pagoAtual) return;
    const id = setInterval(() => void carregar(), 3000);
    const aoVoltar = () => void carregar();
    window.addEventListener("focus", aoVoltar);
    document.addEventListener("visibilitychange", aoVoltar);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", aoVoltar);
      document.removeEventListener("visibilitychange", aoVoltar);
    };
  }, [logado, pagoAtual, carregar]);

  return (
    <div
      ref={rootRef}
      className="mr-6 space-y-2 rounded-2xl border border-primary/30 bg-background p-3 text-sm shadow-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="font-semibold">
          {pagoAtual ? "✅ Pagamento confirmado! Aqui está o seu atestado original." : "📄 Prévia do seu atestado"}
        </p>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
            pagoAtual
              ? "bg-primary/15 text-primary"
              : "animate-pulse bg-yellow-500/15 text-yellow-600 dark:text-yellow-400"
          }`}
        >
          {pagoAtual ? "● Pago" : "● Pendente"}
        </span>
      </div>
      {pagoAtual && (
        <p className="rounded-xl bg-muted p-2.5 text-xs">
          📁 Seu atestado fica guardado na sua conta: toque em <strong>Minha conta</strong> no menu do site e abra a aba <strong>Histórico de atestados</strong> para baixar o PDF quando quiser.
        </p>
      )}
      {!logado ? (
        <p className="text-xs text-muted-foreground">Entre na sua conta para ver a prévia e pagar.</p>
      ) : !doc ? (
        <p className="text-xs text-muted-foreground">Carregando…</p>
      ) : (
        !pagoAtual && (
          <>
            <div className="pointer-events-none select-none overflow-hidden rounded-lg border border-border" onContextMenu={(e) => e.preventDefault()}>
              <AtestadoDocumento dados={doc.dados} previa validado={false} marcaDagua {...(doc.modelo ? { modelo: doc.modelo } : {})} />
            </div>
            {previaOk === null ? (
              <div ref={acoesRef} className="space-y-2 rounded-xl bg-muted p-2.5">
                <p className="text-xs font-semibold">🔎 Confira nome, datas e dias. Está tudo certo?</p>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => marcarPrevia("ok")} className="rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">
                    ✅ Conferi, está tudo certo
                  </button>
                  <button onClick={() => marcarPrevia("erro")} className="rounded-full border border-destructive/50 px-3 py-1.5 text-xs font-semibold text-destructive">
                    ❌ Não está correto
                  </button>
                </div>
              </div>
            ) : previaOk === "erro" ? (
              <div className="space-y-2 rounded-xl bg-muted p-2.5">
                <p className="text-xs">🛟 Avisamos o suporte — um atendente vai corrigir com você aqui no chat.</p>
                <button onClick={() => marcarPrevia("ok")} className="text-xs font-semibold text-primary underline">
                  Na verdade está certo, quero pagar
                </button>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Prévia sem assinatura. Pague o Pix abaixo e o original assinado chega aqui no chat assim que o pagamento for confirmado.
              </p>
            )}
          </>
        )
      )}
      {logado && (pagoAtual || previaOk === "ok") && (
        <div className="flex flex-wrap items-center gap-2">
          <AtestadoAcoes
            codigo={codigo}
            pago={pagoAtual}
            status={pagoAtual ? "validado" : undefined}
            onPago={onPago}
          />
          {!pagoAtual && onNovo && (
            <button
              type="button"
              onClick={() => setConfirmarRefazer(true)}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:border-primary/40 hover:text-primary"
            >
              <RotateCcw className="size-3.5" /> Refazer
            </button>
          )}
        </div>
      )}

      <AlertDialog open={confirmarRefazer} onOpenChange={setConfirmarRefazer}>
        <AlertDialogContent className="max-w-[min(100%-1.5rem,22rem)] rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Tem certeza disso?</AlertDialogTitle>
            <AlertDialogDescription>
              Vamos recomeçar a solicitação do zero. Esta prévia some da conversa e você responde as
              perguntas de novo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setConfirmarRefazer(false);
                onNovo?.();
              }}
            >
              Sim, refazer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {logado && pagoAtual && onPersonalizado && (
        <div className="space-y-2 rounded-xl bg-muted p-2.5">
          <p className="text-xs">
            🔎 Confira o seu atestado com atenção (nome, datas e dias). Se precisar de algo diferente, peça um atestado personalizado e um atendente cuida de você.
          </p>
          {conferido ? (
            <p className="text-xs font-semibold text-primary">Obrigado! ✅ Qualquer coisa, é só chamar aqui.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button onClick={() => setConferido(true)} className="rounded-full border border-primary/40 px-3 py-1.5 text-xs font-semibold text-primary">
                ✅ Conferi, está tudo certo
              </button>
              <button onClick={() => { setConferido(true); onPersonalizado(); }} className="rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">
                ⭐ Quero um personalizado
              </button>
            </div>
          )}
        </div>
      )}
      {logado && pagoAtual && (onNovo || onEncaminhamento) && (
        <div className="mt-5 space-y-3 border-t border-border pt-5">
          <div>
            <p className="text-sm font-semibold">Precisa de outro documento?</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Ao continuar, esta solicitação será recolhida e uma conversa nova começará limpa.
            </p>
          </div>
          {onNovo && (
            <button
              onClick={onNovo}
              className="flex w-full items-center justify-center rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"
            >
              ➕ Solicitar um novo atestado
            </button>
          )}
          {onEncaminhamento && (
            <button
              onClick={onEncaminhamento}
              className="flex w-full items-center justify-center rounded-full border border-primary/40 px-4 py-2.5 text-sm font-semibold text-primary"
            >
              🩺 Solicitar encaminhamento
            </button>
          )}
        </div>
      )}
    </div>
  );
}
