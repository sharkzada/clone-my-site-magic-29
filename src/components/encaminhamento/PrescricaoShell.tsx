/** Cabeçalho do portal de consulta — estilo Prescrição Eletrônica (sem links). */
export function PrescricaoHeader() {
  return (
    <header className="bg-[#1b4d3e] text-white">
      <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3.5 sm:gap-4 sm:py-4">
        {/* Selo 80 dourado (aproximação do logo CFM) */}
        <div className="relative flex size-11 shrink-0 items-center justify-center sm:size-12">
          <div
            className="absolute inset-0 rounded-full opacity-90"
            style={{
              background:
                "radial-gradient(circle at 35% 30%, #f5e6a8 0%, #d4a84b 45%, #a67c2a 100%)",
              boxShadow: "inset 0 1px 2px rgba(255,255,255,0.45), 0 1px 3px rgba(0,0,0,0.25)",
            }}
          />
          <span
            className="relative z-[1] text-[1.35rem] font-black leading-none tracking-tighter sm:text-[1.5rem]"
            style={{
              color: "#1b4d3e",
              textShadow: "0 1px 0 rgba(255,255,255,0.35)",
            }}
          >
            80
          </span>
        </div>

        <div className="h-9 w-px shrink-0 bg-white/90 sm:h-10" aria-hidden />

        <div className="leading-[1.05]">
          <p className="text-[15px] font-bold uppercase tracking-[0.04em] sm:text-base">
            Prescrição
          </p>
          <p className="text-[15px] font-bold uppercase tracking-[0.04em] sm:text-base">
            Eletrônica
          </p>
        </div>
      </div>
    </header>
  );
}
