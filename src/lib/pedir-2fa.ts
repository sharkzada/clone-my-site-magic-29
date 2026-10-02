/** Ponte entre o middleware de 2FA e a janelinha que pede o código ao admin. */
type Pedido = { titulo: string; resolver: (codigo: string | null) => void };

let ouvinte: ((p: Pedido) => void) | null = null;

export function registrarJanela2fa(fn: ((p: Pedido) => void) | null) {
  ouvinte = fn;
}

export function pedirCodigo2fa(titulo = "Confirme com o autenticador"): Promise<string> {
  return new Promise((resolve, reject) => {
    const resolver = (codigo: string | null) => {
      if (!codigo) reject(new Error("Ação cancelada: código do autenticador não informado."));
      else resolve(codigo);
    };
    if (ouvinte) ouvinte({ titulo, resolver });
    else resolver(typeof window !== "undefined" ? window.prompt(`${titulo}\nCódigo de 6 dígitos:`) : null);
  });
}
