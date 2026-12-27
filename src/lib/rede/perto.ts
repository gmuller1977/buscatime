import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { coordenadasDoLink } from '@/lib/mapa';
import type { JogoAberto } from '@/lib/rede/demo';

/**
 * Jogos perto de você (Guilherme, 27/12/2026: "hoje tem uma área de busca, e
 * poderia trazer os jogos perto de vc"). A posição vem do GPS do navegador,
 * só quando a pessoa pede ("Perto de mim") ou já tinha deixado antes; fica no
 * aparelho, nunca vai ao banco. A distância sai do link do mapa do local do
 * jogo ("?q=lat,lon" da busca do app ou "@lat,lon" do Google Maps): jogo sem
 * ponto no mapa fica sem distância e vai para o fim.
 */

export interface Posicao {
  lat: number;
  lon: number;
  /** quando foi lida (ms) */
  em: number;
}

interface Estado {
  posicao: Posicao | null;
  /** negou, sem GPS ou deu erro: a tela avisa */
  falhou: boolean;
  lendo: boolean;
  setPosicao: (p: Posicao | null) => void;
  setLendo: (v: boolean, falhou?: boolean) => void;
}

export const usePerto = create<Estado>()(
  persist(
    (set) => ({
      posicao: null,
      falhou: false,
      lendo: false,
      setPosicao: (posicao) => set({ posicao, falhou: false, lendo: false }),
      setLendo: (lendo, falhou = false) => set({ lendo, falhou }),
    }),
    { name: 'timecerto:minha-posicao', partialize: (s) => ({ posicao: s.posicao }) },
  ),
);

/** Pede o GPS. Devolve a posição, ou null se a pessoa negou ou não deu. */
export function pedirPosicao(): Promise<Posicao | null> {
  const { setPosicao, setLendo } = usePerto.getState();
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    setLendo(false, true);
    return Promise.resolve(null);
  }
  setLendo(true);
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (p) => {
        // Arredonda (~100 m): basta para a distância e não guarda o endereço exato
        const pos = { lat: Math.round(p.coords.latitude * 1000) / 1000, lon: Math.round(p.coords.longitude * 1000) / 1000, em: Date.now() };
        setPosicao(pos);
        resolve(pos);
      },
      () => {
        setLendo(false, true);
        resolve(null);
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 10 * 60_000 },
    );
  });
}

/** Se a pessoa já deixou usar o GPS antes, atualiza a posição sem perguntar */
export async function atualizarSeJaPermitiu(): Promise<void> {
  try {
    const p = await navigator.permissions?.query({ name: 'geolocation' as PermissionName });
    const velha = usePerto.getState().posicao;
    if (p?.state === 'granted' && (!velha || Date.now() - velha.em > 15 * 60_000)) await pedirPosicao();
  } catch {
    /* navegador sem a API de permissões: fica a posição guardada */
  }
}

/** Distância em linha reta (km), pela fórmula de haversine */
export function distancia(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const rad = (g: number) => (g * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** O jogo com a distância de quem abre o site (a do exemplo fica como está) */
export function comDistancia(j: JogoAberto, pos: Posicao | null): JogoAberto {
  if (!pos || !j.mapaLink) return j;
  const c = coordenadasDoLink(j.mapaLink);
  if (!c) return j;
  return { ...j, distanciaKm: Math.round(distancia(pos, c) * 10) / 10 };
}

/** Do mais perto ao mais longe; sem distância vai para o fim, na ordem que estava */
export function maisPertoPrimeiro(lista: JogoAberto[]): JogoAberto[] {
  return [...lista].sort((a, b) => compararDistancia(a, b));
}

export function compararDistancia(a: JogoAberto, b: JogoAberto): number {
  if (a.distanciaKm == null || b.distanciaKm == null) return a.distanciaKm == null ? (b.distanciaKm == null ? 0 : 1) : -1;
  return a.distanciaKm - b.distanciaKm;
}

/** Raio do "Perto de mim" */
export const RAIO_PERTO_KM = 30;
