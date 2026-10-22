/** Reduz a foto no navegador (máx. 1280px, JPEG) para enviar no chat. */
export async function comprimirImagem(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Escolha uma imagem.");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, erro) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => erro(new Error("Não foi possível abrir a imagem."));
      i.src = url;
    });
    const max = 1280;
    const escala = Math.min(1, max / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * escala);
    canvas.height = Math.round(img.height * escala);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    let q = 0.8;
    let dado = canvas.toDataURL("image/jpeg", q);
    while (dado.length > 1_400_000 && q > 0.3) {
      q -= 0.15;
      dado = canvas.toDataURL("image/jpeg", q);
    }
    return dado;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Lê PDF como data URL para anexar no chat (máx. ~2,5 MB). */
export async function lerPdfComoDataUrl(file: File): Promise<string> {
  const okTipo =
    file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  if (!okTipo) throw new Error("Escolha um arquivo PDF.");
  if (file.size > 1_800_000) {
    throw new Error("PDF muito grande (máx. cerca de 1,8 MB).");
  }
  return await new Promise((ok, erro) => {
    const reader = new FileReader();
    reader.onload = () => {
      const r = String(reader.result ?? "");
      if (!r.startsWith("data:application/pdf")) {
        erro(new Error("Arquivo PDF inválido."));
        return;
      }
      if (r.length > 2_500_000) {
        erro(new Error("PDF muito grande para enviar no chat."));
        return;
      }
      ok(r);
    };
    reader.onerror = () => erro(new Error("Não foi possível ler o PDF."));
    reader.readAsDataURL(file);
  });
}
