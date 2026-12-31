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
  /** remoteId do jogo → pedidos do site em aberto, para o cartão Confirmação */
  abertos: Record<string, PedidosEmAberto>;
  guardarAbertos: (jogo: string, a: PedidosEmAberto) => void;
}

/** Pedidos do site que ainda não estão na lista (Guilherme, 30/12/2026) */
export interface PedidosEmAberto {
  /** Na lista de espera do site (sem pagar) */
  espera: number;
  /** Aprovados, com o Pix para pagar */
  pagar: number;
  /** Mandaram o comprovante: falta o organizador conferir */
  conferir: number;
  /** Pediram a vaga: falta aprovar */
  aprovar: number;
  /** Nomes de quem está na espera do site, em ordem (Lista de espera da Confirmação) */
  esperaNomes?: string[];
  /** Os mesmos, com o id do pedido (para o "Aprovar" da 112) */
  esperaPedidos?: { id: string; nome: string; tipo?: 'mensalista' | 'membro' | 'visitante' | null }[];
}

export const useVindosDoSite = create<VindosDoSite>((set, get) => ({
  porJogo: {},
  guardar: (jogo, ids) => {
    const antes = get().porJogo[jogo];
    if (antes && antes.length === ids.length && antes.every((x, i) => x === ids[i])) return;
    set((s) => ({ porJogo: { ...s.porJogo, [jogo]: ids } }));
  },
  abertos: {},
  guardarAbertos: (jogo, a) => {
    const antes = get().abertos[jogo];
    if (antes && antes.espera === a.espera && antes.pagar === a.pagar && antes.conferir === a.conferir && antes.aprovar === a.aprovar && (antes.esperaPedidos ?? []).map((x) => x.id + (x.tipo ?? '')).join('|') === (a.esperaPedidos ?? []).map((x) => x.id + (x.tipo ?? '')).join('|') && (antes.esperaNomes ?? []).join('|') === (a.esperaNomes ?? []).join('|'))
      return;
    set((s) => ({ abertos: { ...s.abertos, [jogo]: a } }));
  },
}));
