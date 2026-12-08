"""Extrai a rubrica (rabisco tipo L) da assinatura Celso, sem carimbo azul nem nome."""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

src = Path(
    r"C:\Users\welli\.grok\agent-host-daemon\projects"
    r"\c-Users-welli-OneDrive-Documentos-GitHub-clone-my-site-magic-29"
    r"\assets\image-727b691d-cb5d-46b9-a9ed-4821d632d9b7.png"
)
out = Path("public/matrizes-celso/rubrica-padrao.png")

img = Image.open(src).convert("RGBA")
arr = np.array(img).astype(np.int16)
h, w = arr.shape[:2]
r, g, b, a = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
lum = 0.299 * r + 0.587 * g + 0.114 * b

blueish = ((b - r) > 22) & (b > 85)
white = (r > 248) & (g > 248) & (b > 248)

# Zona da rubrica: do topo até logo abaixo da linha (~y 105)
zona = np.zeros((h, w), dtype=bool)
zona[10:108, :] = True

# Traço cinza/preto (não azul) na zona
ink = zona & (~white) & (~blueish) & (lum < 225) & (a > 20)

# Na faixa do carimbo azul, exige traço mais escuro (núcleo da rubrica / linha)
faixa_carimbo = np.zeros_like(ink)
faixa_carimbo[52:95, :] = True
ink = (ink & ~faixa_carimbo) | (ink & faixa_carimbo & (lum < 175))

alpha = np.zeros((h, w), dtype=np.uint8)
# Opacidade forte para impressão
alpha[ink] = np.clip((240 - lum[ink]) * 1.8 + 60, 80, 255).astype(np.uint8)

out_arr = np.zeros((h, w, 4), dtype=np.uint8)
out_arr[:, :, 0] = 12
out_arr[:, :, 1] = 12
out_arr[:, :, 2] = 12
out_arr[:, :, 3] = alpha

ys, xs = np.where(alpha > 20)
pad = 12
y0, y1 = max(0, int(ys.min()) - pad), min(h, int(ys.max()) + pad + 1)
x0, x1 = max(0, int(xs.min()) - pad), min(w, int(xs.max()) + pad + 1)
cropped = Image.fromarray(out_arr[y0:y1, x0:x1], "RGBA")
# Suaviza levemente o antialias
cropped = cropped.filter(ImageFilter.SMOOTH_MORE)
cropped.save(out)
print("saved", out.resolve(), cropped.size)
