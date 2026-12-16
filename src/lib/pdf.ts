import { toPng, toJpeg, toBlob } from "html-to-image";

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
  // Margem mínima: o documento já traz padding interno; margem grande “comia” o rodapé.
  const margem = 2;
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
            void img.decode?.().catch(() => {}).finally(resolve);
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

async function urlParaDataUrl(src: string): Promise<string | null> {
  if (!src || src.startsWith("data:")) return src || null;
  try {
    const res = await fetch(src, { mode: "cors", credentials: "omit", cache: "force-cache" });
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const leitor = new FileReader();
      leitor.onload = () => resolve(String(leitor.result));
      leitor.onerror = () => reject(new Error("read"));
      leitor.readAsDataURL(blob);
    });
  } catch {
    // Fallback: desenha a imagem já carregada num canvas (mesmo origin / CORS ok).
    try {
      const img = new Image();
      img.crossOrigin = "anonymous";
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject();
        img.src = src;
      });
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      const ctx = canvas.getContext("2d");
      if (!ctx || !canvas.width) return null;
      ctx.drawImage(img, 0, 0);
      return canvas.toDataURL("image/png");
    } catch {
      return null;
    }
  }
}

/** Preferência: desenha a <img> já carregada no DOM (evita CORS no fetch do asset). */
async function imgDomParaDataUrl(img: HTMLImageElement): Promise<string | null> {
  if (img.complete && img.naturalWidth > 0) {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.drawImage(img, 0, 0);
      return canvas.toDataURL("image/png");
    } catch {
      // Canvas tainted — tenta fetch.
    }
  }
  const src = img.currentSrc || img.getAttribute("src") || "";
  return urlParaDataUrl(src);
}

/**
 * Converte <img> em data URL antes do html-to-image.
 * Sem isso, cacheBust/CORS costumam sumir com a logo do hospital no PDF.
 */
async function embedarImagens(alvo: HTMLElement) {
  const imgs = Array.from(alvo.querySelectorAll("img"));
  const restaurar: Array<() => void> = [];
  await Promise.all(
    imgs.map(async (img) => {
      const src = img.currentSrc || img.getAttribute("src") || "";
      if (!src || src.startsWith("data:")) return;
      const dataUrl = await imgDomParaDataUrl(img);
      if (!dataUrl) return;
      const prevSrc = img.getAttribute("src");
      const prevCo = img.getAttribute("crossorigin");
      img.removeAttribute("crossorigin");
      img.setAttribute("src", dataUrl);
      restaurar.push(() => {
        if (prevSrc != null) img.setAttribute("src", prevSrc);
        else img.removeAttribute("src");
        if (prevCo != null) img.setAttribute("crossorigin", prevCo);
        else img.removeAttribute("crossorigin");
      });
    }),
  );
  return () => restaurar.forEach((fn) => fn());
}

/** Reforça a logo do hospital no momento da captura (opacity baixa some no SVG). */
function reforcarLogoFundo(alvo: HTMLElement) {
  const restaurar: Array<() => void> = [];
  alvo.querySelectorAll("img[data-logo-hospital]").forEach((img) => {
    const el = img as HTMLImageElement;
    const prevOp = el.style.opacity;
    const prevFilter = el.style.filter;
    const prevVis = el.style.visibility;
    el.style.opacity = "0.32";
    el.style.filter = "none";
    el.style.visibility = "visible";
    restaurar.push(() => {
      el.style.opacity = prevOp;
      el.style.filter = prevFilter;
      el.style.visibility = prevVis;
    });
  });
  return () => restaurar.forEach((fn) => fn());
}

/** Temporariamente libera overflow nos ancestrais pra o html-to-image não “comer” o rodapé. */
function liberarOverflow(alvo: HTMLElement) {
  const restaurar: Array<() => void> = [];
  let el: HTMLElement | null = alvo;
  while (el && el !== document.documentElement) {
    const prevOverflow = el.style.overflow;
    const prevMaxH = el.style.maxHeight;
    const cs = getComputedStyle(el);
    if (cs.overflow !== "visible" || cs.maxHeight !== "none") {
      el.style.overflow = "visible";
      el.style.maxHeight = "none";
      const node = el;
      restaurar.push(() => {
        node.style.overflow = prevOverflow;
        node.style.maxHeight = prevMaxH;
      });
    }
    el = el.parentElement;
  }
  return () => restaurar.forEach((fn) => fn());
}

/**
 * html-to-image clona via SVG foreignObject e costuma:
 * - zerar `gap` do flex/grid
 * - quebrar unidades `cqw` / container queries
 * Resultado: CPF cortado, labels sobrepostos (“rasuras”) só no PDF.
 * Congela tipografia/espaçamento em px e transforma gap em margin.
 */
function congelarLayoutParaCaptura(raiz: HTMLElement) {
  const restaurar: Array<() => void> = [];
  const prevRootStyle = raiz.getAttribute("style");
  const nos = [raiz, ...Array.from(raiz.querySelectorAll<HTMLElement>("*"))];

  for (const el of nos) {
    const prev = el.getAttribute("style");
    const cs = getComputedStyle(el);
    const display = cs.display;
    const rowGap = parseFloat(cs.rowGap) || 0;
    const colGap = parseFloat(cs.columnGap) || 0;
    const isFlexOrGrid = display.includes("flex") || display.includes("grid");

    if (isFlexOrGrid && (rowGap > 0 || colGap > 0)) {
      const col =
        cs.flexDirection === "column" ||
        cs.flexDirection === "column-reverse" ||
        cs.flexDirection.startsWith("column");
      const filhos = Array.from(el.children) as HTMLElement[];
      filhos.forEach((filho, i) => {
        if (i === 0) return;
        const prevF = filho.getAttribute("style");
        if (col && rowGap > 0) {
          const mt = parseFloat(getComputedStyle(filho).marginTop) || 0;
          filho.style.marginTop = `${mt + rowGap}px`;
        } else if (!col && colGap > 0) {
          const ml = parseFloat(getComputedStyle(filho).marginLeft) || 0;
          filho.style.marginLeft = `${ml + colGap}px`;
        }
        if (rowGap > 0 && !col) {
          const mb = parseFloat(getComputedStyle(filho).marginBottom) || 0;
          // flex-wrap: empurra a linha de baixo
          filho.style.marginBottom = `${Math.max(mb, rowGap)}px`;
        }
        restaurar.push(() => {
          if (prevF == null) filho.removeAttribute("style");
          else filho.setAttribute("style", prevF);
        });
      });
      el.style.gap = "0px";
      el.style.rowGap = "0px";
      el.style.columnGap = "0px";
    }

    el.style.fontSize = cs.fontSize;
    el.style.lineHeight =
      cs.lineHeight === "normal" ? cs.fontSize : cs.lineHeight;
    el.style.letterSpacing = cs.letterSpacing;
    el.style.marginTop = cs.marginTop;
    el.style.marginBottom = cs.marginBottom;
    el.style.marginLeft = cs.marginLeft;
    el.style.marginRight = cs.marginRight;
    el.style.paddingTop = cs.paddingTop;
    el.style.paddingBottom = cs.paddingBottom;
    el.style.paddingLeft = cs.paddingLeft;
    el.style.paddingRight = cs.paddingRight;
    if (cs.whiteSpace && cs.whiteSpace !== "normal") {
      el.style.whiteSpace = cs.whiteSpace;
    }

    restaurar.push(() => {
      if (prev == null) el.removeAttribute("style");
      else el.setAttribute("style", prev);
    });
  }

  // Desliga container queries depois de congelar px — evita cqw=0 no clone.
  const w = Math.max(raiz.scrollWidth, raiz.offsetWidth, 1);
  const h = Math.max(raiz.scrollHeight, raiz.offsetHeight, 1);
  raiz.style.containerType = "normal";
  raiz.style.width = `${w}px`;
  raiz.style.height = `${h}px`;
  raiz.style.maxHeight = "none";
  raiz.style.overflow = "visible";
  // Garante rollback da raiz ao estilo original (antes do freeze).
  restaurar.push(() => {
    if (prevRootStyle == null) raiz.removeAttribute("style");
    else raiz.setAttribute("style", prevRootStyle);
  });

  return () => {
    for (let i = restaurar.length - 1; i >= 0; i--) restaurar[i]!();
  };
}

async function prepararCaptura(alvo: HTMLElement) {
  const restaurarOverflow = liberarOverflow(alvo);
  const restaurarImagens = await embedarImagens(alvo);
  const restaurarLogo = reforcarLogoFundo(alvo);
  await esperarImagens(alvo);
  await new Promise<void>((r) => requestAnimationFrame(() => r()));
  const restaurarLayout = congelarLayoutParaCaptura(alvo);
  await new Promise<void>((r) => requestAnimationFrame(() => r()));
  const w = Math.max(alvo.scrollWidth, alvo.offsetWidth, 1);
  const h = Math.max(alvo.scrollHeight, alvo.offsetHeight, 1);
  return {
    w,
    h,
    restaurar: () => {
      restaurarLogo();
      restaurarImagens();
      restaurarLayout();
      restaurarOverflow();
    },
  };
}

function fundoDoPapel(alvo: HTMLElement): string {
  const marcado = alvo.getAttribute("data-papel") ?? "";
  return /^#[0-9a-fA-F]{6}$/.test(marcado) ? marcado : "#ffffff";
}

/** PNG do documento com o mesmo freeze de layout do PDF (evita rasura só no download). */
export async function capturarDocumentoBlob(
  alvo: HTMLElement | null,
  pixelRatio = 3,
): Promise<Blob | null> {
  if (!alvo) return null;
  await esperarImagens(alvo);
  const prep = await prepararCaptura(alvo);
  try {
    return await toBlob(alvo, {
      cacheBust: false,
      backgroundColor: fundoDoPapel(alvo),
      skipAutoScale: true,
      pixelRatio,
      width: prep.w,
      height: prep.h,
      style: {
        overflow: "visible",
        width: `${prep.w}px`,
        height: `${prep.h}px`,
        maxHeight: "none",
        containerType: "normal",
      },
    });
  } finally {
    prep.restaurar();
  }
}

export async function baixarComoPdf(alvo: HTMLElement | null, nomeArquivo: string) {
  if (!alvo) return;
  const fechar = mostrarOverlayPdf("Gerando seu PDF…");
  let restaurar = () => {};
  try {
    await esperarImagens(alvo);
    const prep = await prepararCaptura(alvo);
    restaurar = prep.restaurar;
    const { w, h } = prep;
    const opts = {
      // Já embutimos as imgs em data URL — cacheBust quebrava a logo (CORS).
      cacheBust: false,
      backgroundColor: fundoDoPapel(alvo),
      skipAutoScale: true,
      pixelRatio: 2,
      width: w,
      height: h,
      style: {
        overflow: "visible",
        width: `${w}px`,
        height: `${h}px`,
        maxHeight: "none",
        containerType: "normal",
      },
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
    restaurar();
    fechar();
  }
}
