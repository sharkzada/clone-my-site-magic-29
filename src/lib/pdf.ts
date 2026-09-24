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

export async function baixarComoPdf(alvo: HTMLElement | null, nomeArquivo: string) {
  if (!alvo) return;

  let blob: Blob | null = null;
  for (const t of TENTATIVAS) {
    const dataUrl =
      t.tipo === "PNG"
        ? await toPng(alvo, { pixelRatio: t.pixelRatio, cacheBust: true, backgroundColor: "#ffffff" })
        : await toJpeg(alvo, {
            pixelRatio: t.pixelRatio,
            cacheBust: true,
            backgroundColor: "#ffffff",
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
}
