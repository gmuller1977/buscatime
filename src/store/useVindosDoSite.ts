import { create } from 'zustand';

/**
 * Quem entrou na lista do jogo por um pedido de vaga do site (067/069), por
 * jogo da nuvem. O bloco "Pedidos pelo site" (PedidosDoSite) preenche ao ler
 * os pedidos; a lista de confirmados usa para dizer "Convidado site" em vez
 * de "Convidado grupo" (pedido do Guilherme, 27/12/2026). Só memória: o bloco
 * relê a cada 30 s na mesma página.
 */
interface VindosDoSite {
  /** remoteId do jogo → ids na nuvem (players.id) dos cadastros confirmados pelo site */
  porJogo: Record<string, string[]>;
  guardar: (jogo: string, ids: string[]) => void;
}

export const useVindosDoSite = create<VindosDoSite>((set, get) => ({
  porJogo: {},
  guardar: (jogo, ids) => {
    const antes = get().porJogo[jogo];
    if (antes && antes.length === ids.length && antes.every((x, i) => x === ids[i])) return;
    set((s) => ({ porJogo: { ...s.porJogo, [jogo]: ids } }));
  },
}));
