/** Abre o menu flutuante de atendimento (mesmo do botão WhatsApp). */
export const EVT_ABRIR_MENU_WPP = "validdoc:abrir-menu-wpp";

export function abrirMenuAtendimentoWpp() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(EVT_ABRIR_MENU_WPP));
}
