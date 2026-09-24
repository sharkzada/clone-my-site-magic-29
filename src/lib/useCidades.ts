import { useEffect, useState } from "react";
import { CIDADES_POR_ESTADO } from "./localidades";

const cache = new Map<string, string[]>();

/** Carrega todos os municípios de uma UF pela API do IBGE (com fallback local). */
export function useCidades(uf: string) {
  const [cidades, setCidades] = useState<string[]>(() =>
    uf ? (cache.get(uf) ?? CIDADES_POR_ESTADO[uf] ?? []) : [],
  );
  const [carregando, setCarregando] = useState(false);

  useEffect(() => {
    if (!uf) {
      setCidades([]);
      return;
    }
    const emCache = cache.get(uf);
    if (emCache) {
      setCidades(emCache);
      return;
    }
    let ativo = true;
    setCarregando(true);
    setCidades(CIDADES_POR_ESTADO[uf] ?? []);
    fetch(
      `https://servicodados.ibge.gov.br/api/v1/localidades/estados/${uf}/municipios?orderBy=nome`,
    )
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("falha"))))
      .then((lista: { nome: string }[]) => {
        const nomes = lista.map((m) => m.nome);
        if (nomes.length) cache.set(uf, nomes);
        if (ativo && nomes.length) setCidades(nomes);
      })
      .catch(() => {
        /* mantém fallback local */
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });
    return () => {
      ativo = false;
    };
  }, [uf]);

  return { cidades, carregando };
}
