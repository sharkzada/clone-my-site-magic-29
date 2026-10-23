import { toPng, toJpeg } from "html-to-image";

const TAMANHO_MAX = 8 * 1024 * 1024; // 8 MB

type Tentativa = { tipo: "PNG" | "JPEG"; pixelRatio: number; quality?: number };

const TENTATIVAS: Tentativa[] = [
  { tipo: "PNG", pixelRatio: 4 },
  { tipo: "PNG", pixelRatio: 3 },
  { tipo: "JPEG", pixelRatio: 4, quality: 0.98 },
  { tipo: "JPEG", pixelRatio: 3.5, quality: 0.98 },
  { tipo: "JPEG", pixelRatio: 3, quality: 0.97 },
  { tipo: "JPEG", pixelRatio: 2.5, quality: 0.96 },
  { tipo: "JPEG", pixelRatio: 2, quality: 0.94 },
];

function mostrarOverlayPdf(texto = "Gerando PDF…") {
  if (typeof document === "undefined") return () => {};
  const id = "validdoc-pdf-overlay";
  document.getElementById(id)?.remove();
  const el = document.createElement("div");
  el.id = id;
  el.setAttribute("role", "status");
  el.setAttribute("aria-live", "polite");
  el.style.cssText =
    "position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;" +
    "background:rgba(15,23,42,.55);backdrop-filter:blur(4px);padding:1.25rem;";
  el.innerHTML = `
    <div style="background:#fff;border-radius:1.25rem;padding:1.5rem 1.75rem;max-width:20rem;width:100%;
      text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.25);font-family:system-ui,sans-serif">
      <div style="margin:0 auto .9rem;width:2.5rem;height:2.5rem;border:3px solid #d1d5db;
        border-top-color:#0d9488;border-radius:9999px;animation:validdoc-spin .8s linear infinite"></div>
      <p style="margin:0;font-weight:700;font-size:1rem;color:#0f172a">${texto}</p>
      <p style="margin:.4rem 0 0;font-size:.8rem;color:#64748b">Isso pode levar alguns segundos…</p>
    </div>
    <style>@keyframes validdoc-spin{to{transform:rotate(360deg)}}</style>
  `;
  document.body.appendChild(el);
  return () => el.remove();
}

async function montarPdf(dataUrl: string, tipo: "PNG" | "JPEG") {
  const { jsPDF } = await import("jspdf");
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("Falha ao gerar o PDF."));
    img.src = dataUrl;
  });

  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
  const larguraPagina = pdf.internal.pageSize.getWidth();
  const alturaPagina = pdf.internal.pageSize.getHeight();
  const margem = 8;
  const larguraUtil = larguraPagina - margem * 2;
  const alturaUtil = alturaPagina - margem * 2;
  const proporcao = img.height / img.width;
  let largura = larguraUtil;
  let altura = largura * proporcao;
  if (altura > alturaUtil) {
    altura = alturaUtil;
    largura = altura / proporcao;
  }
  const x = (larguraPagina - largura) / 2;
  const y = (alturaPagina - altura) / 2;
  pdf.addImage(dataUrl, tipo, x, y, largura, altura, undefined, "FAST");
  return pdf.output("blob") as Blob;
}

/** Garante que logos/QR do documento já carregaram antes do html-to-image. */
async function esperarImagens(alvo: HTMLElement) {
  const imgs = Array.from(alvo.querySelectorAll("img"));
  await Promise.all(
    imgs.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete && img.naturalWidth > 0) {
            resolve();
            return;
          }
          const ok = () => resolve();
          img.addEventListener("load", ok, { once: true });
          img.addEventListener("error", ok, { once: true });
          // Timeout curto: não trava o PDF se a imagem falhar.
          window.setTimeout(ok, 2500);
        }),
    ),
  );
}

export async function baixarComoPdf(alvo: HTMLElement | null, nomeArquivo: string) {
  if (!alvo) return;
  const fechar = mostrarOverlayPdf("Gerando seu PDF…");
  try {
    await esperarImagens(alvo);
    // Um frame a mais pra o browser pintar a logo de fundo.
    await new Promise<void>((r) => requestAnimationFrame(() => r()));

    const opts = {
      cacheBust: true,
      backgroundColor: "#ffffff",
      // Inclui imagens com opacity baixa (logo de fundo).
      skipAutoScale: true,
    } as const;

    let blob: Blob | null = null;
    for (const t of TENTATIVAS) {
      const dataUrl =
        t.tipo === "PNG"
          ? await toPng(alvo, { ...opts, pixelRatio: t.pixelRatio })
          : await toJpeg(alvo, {
              ...opts,
              pixelRatio: t.pixelRatio,
              quality: t.quality ?? 0.9,
            });
      blob = await montarPdf(dataUrl, t.tipo);
      if (blob.size <= TAMANHO_MAX) break;
    }
    if (!blob) return;

    const nome = nomeArquivo.endsWith(".pdf") ? nomeArquivo : `${nomeArquivo}.pdf`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = nome;
    a.click();
    URL.revokeObjectURL(url);
  } finally {
    fechar();
  }
}
