"""Extrai só a rubrica preta das refs (Helena / Verônica), sem texto do carimbo."""
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image

HELENA = Path(
    r"C:\Users\welli\.grok\agent-host-daemon\projects"
    r"\c-Users-welli-OneDrive-Documentos-GitHub-clone-my-site-magic-29"
    r"\assets\image-149b24ca-a1ed-4f45-a17e-44601894ca6b.png"
)
VERONICA = Path(
    r"C:\Users\welli\.grok\agent-host-daemon\projects"
    r"\c-Users-welli-OneDrive-Documentos-GitHub-clone-my-site-magic-29"
    r"\assets\image-3e9fddf6-c697-41ee-b357-e5568b714a5f.png"
)
OUT = Path("public/matrizes-celso/rubrica-padrao.png")
DEBUG = Path("public/matrizes-celso/_debug")
DEBUG.mkdir(parents=True, exist_ok=True)


def componentes(mask: np.ndarray, min_size: int = 80):
    """Mantém só componentes grandes (rubrica), descarta letras soltas."""
    h, w = mask.shape
    seen = np.zeros_like(mask, dtype=bool)
    keep = np.zeros_like(mask, dtype=bool)
    sizes = []
    for y in range(h):
        for x in range(w):
            if not mask[y, x] or seen[y, x]:
                continue
            q = deque([(y, x)])
            seen[y, x] = True
            cells = [(y, x)]
            while q:
                cy, cx = q.popleft()
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not seen[ny, nx]:
                            seen[ny, nx] = True
                            q.append((ny, nx))
                            cells.append((ny, nx))
            sizes.append(len(cells))
            if len(cells) >= min_size:
                for cy, cx in cells:
                    keep[cy, cx] = True
    sizes.sort(reverse=True)
    print("  top sizes", sizes[:8])
    return keep


def extrair(path: Path, cut_bottom: float, min_comp: int) -> Image.Image:
    arr = np.array(Image.open(path).convert("RGBA"))
    r, g, b, a = [arr[:, :, i].astype(np.int16) for i in range(4)]
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    white = (r > 245) & (g > 245) & (b > 245)
    # azul do carimbo (inclui azul médio)
    blue = ((b - r) > 12) & (b > 55) & ((b - g) > 5)
    # tinta da rubrica: escura e pouco azul
    ink = (a > 15) & (~white) & (~blue) & (lum < 145) & ((b - r) < 12)
    h, w = ink.shape
    ink[int(h * cut_bottom) :, :] = False

    # denoise
    padded = np.pad(ink, 1, constant_values=False)
    neigh = sum(
        padded[dy : dy + h, dx : dx + w].astype(np.uint8)
        for dy in range(3)
        for dx in range(3)
    )
    ink = ink & (neigh >= 3)
    ink = componentes(ink, min_size=min_comp)

    alpha = np.zeros((h, w), dtype=np.uint8)
    alpha[ink & (lum < 95)] = 255
    soft = ink & (lum >= 95)
    alpha[soft] = np.clip(250 - (lum[soft] - 40) * 2.0, 120, 240).astype(np.uint8)

    rgba = np.zeros((h, w, 4), dtype=np.uint8)
    rgba[:, :, 3] = alpha
    ys, xs = np.where(alpha > 15)
    pad = 10
    y0, y1 = max(0, int(ys.min()) - pad), min(h, int(ys.max()) + pad + 1)
    x0, x1 = max(0, int(xs.min()) - pad), min(w, int(xs.max()) + pad + 1)
    return Image.fromarray(rgba[y0:y1, x0:x1], "RGBA")


candidates = []
for name, path, cut, mc in [
    ("helena", HELENA, 0.95, 120),
    ("veronica", VERONICA, 0.70, 100),
]:
    print(name, path.name)
    im = extrair(path, cut, mc)
    im.save(DEBUG / f"rubrica-{name}.png")
    prev = Image.new("RGB", im.size, (255, 255, 255))
    prev.paste(im, mask=im.split()[-1])
    prev.save(DEBUG / f"rubrica-{name}-preview.png")
    count = (np.array(im)[:, :, 3] > 15).sum()
    print(" ", im.size, "pixels", count)
    candidates.append((name, im, count))

# Helena é a ref mais limpa que o usuário mandou como “tente essa”
best = next(c for c in candidates if c[0] == "helena")
best[1].save(OUT)
prev = Image.new("RGB", best[1].size, (255, 255, 255))
prev.paste(best[1], mask=best[1].split()[-1])
prev.save(DEBUG / "rubrica-final-preview.png")
print("saved", OUT.resolve(), best[1].size)
