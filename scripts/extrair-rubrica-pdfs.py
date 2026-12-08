"""
Extrai a rubrica preta limpa do PDF PRONTO Celso (600 dpi, sem blur).
"""
from pathlib import Path

import fitz
import numpy as np
from PIL import Image

PDFS = [
    Path(r"C:\Users\welli\Downloads\HAPVDA PRONTO CELSO.pdf"),
    Path(r"C:\Users\welli\Downloads\UNIMED PRONTO CELSO.pdf"),
    Path(r"C:\Users\welli\Downloads\SUS PRONTO CELSO.pdf"),
]
OUT = Path("public/matrizes-celso/rubrica-padrao.png")
DEBUG = Path("public/matrizes-celso/_debug")
DEBUG.mkdir(parents=True, exist_ok=True)


def extrair(pdf: Path) -> Image.Image:
    doc = fitz.open(pdf)
    page = doc[0]
    # bbox da imagem de assinatura no Hapvida (válida nos outros PRONTO Celso)
    clip = fitz.Rect(287.25, 511.5, 506.25, 600.0)
    mat = fitz.Matrix(600 / 72, 600 / 72)
    pix = page.get_pixmap(matrix=mat, clip=clip, alpha=False)
    hi = np.array(Image.frombytes("RGB", (pix.width, pix.height), pix.samples))
    doc.close()

    r = hi[:, :, 0].astype(np.int16)
    g = hi[:, :, 1].astype(np.int16)
    b = hi[:, :, 2].astype(np.int16)
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    chroma = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)
    blue_dom = ((b - r) > 24) & (b > 85)

    h, w = lum.shape
    # corta nome tipado sob a linha
    zona = np.zeros((h, w), dtype=bool)
    zona[: int(h * 0.70), :] = True

    # núcleo preto + AA cinza + cruzamento escuro com azul
    core = zona & (lum < 85) & ~((blue_dom) & (lum > 70))
    aa = zona & (lum < 150) & (chroma < 35) & ((b - r) < 20)
    cruz = zona & blue_dom & (lum < 105)
    ink = core | aa | cruz

    # denoise mínimo
    padded = np.pad(ink, 1, constant_values=False)
    neigh = sum(
        padded[dy : dy + h, dx : dx + w].astype(np.uint8)
        for dy in range(3)
        for dx in range(3)
    )
    ink = ink & (neigh >= 3)

    alpha = np.zeros((h, w), dtype=np.uint8)
    alpha[ink & (lum < 90)] = 255
    soft = ink & (lum >= 90)
    alpha[soft] = np.clip(255 - (lum[soft] - 40) * 2.2, 100, 245).astype(np.uint8)

    rgba = np.zeros((h, w, 4), dtype=np.uint8)
    rgba[:, :, 3] = alpha

    ys, xs = np.where(alpha > 15)
    pad = 20
    y0, y1 = max(0, int(ys.min()) - pad), min(h, int(ys.max()) + pad + 1)
    x0, x1 = max(0, int(xs.min()) - pad), min(w, int(xs.max()) + pad + 1)
    return Image.fromarray(rgba[y0:y1, x0:x1], "RGBA"), int((alpha > 15).sum())


best_img = None
best_count = -1
best_name = ""
for pdf in PDFS:
    if not pdf.exists():
        print("skip missing", pdf.name)
        continue
    img, count = extrair(pdf)
    print(pdf.name, "pixels", count, "size", img.size)
    if count > best_count:
        best_count = count
        best_img = img
        best_name = pdf.name

assert best_img is not None
best_img.save(OUT)
prev = Image.new("RGB", best_img.size, (255, 255, 255))
prev.paste(best_img, mask=best_img.split()[-1])
prev.save(DEBUG / "rubrica-preview-white.png")
print("BEST", best_name, "->", OUT.resolve(), best_img.size)
