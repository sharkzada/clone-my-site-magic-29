import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/** Mapa código -> nome do operador, usado para identificar a origem dos pedidos. */
export function useNomesOperadores() {
  const [mapa, setMapa] = useState<Record<string, string>>({});
  useEffect(() => {
    let ativo = true;
    void supabase
      .from("operadores")
      .select("codigo,nome")
      .then(({ data }) => {
        if (!ativo || !data) return;
        const m: Record<string, string> = {};
        for (const o of data as { codigo: string; nome: string }[]) m[o.codigo] = o.nome;
        setMapa(m);
      });
    return () => {
      ativo = false;
    };
  }, []);
  return mapa;
}
