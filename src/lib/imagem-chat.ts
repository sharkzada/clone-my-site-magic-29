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
