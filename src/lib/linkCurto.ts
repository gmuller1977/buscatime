// Links curtos (pedido do Guilherme, 31/12/2026: "Consegue fazer um link
// reduzido"). O link sai sem o "#/" (buscatime.com.br/c/CODIGO) e o do jogo
// do site leva o id em 22 letras (base64url dos 16 bytes do uuid) no lugar
// dos 36 do uuid: buscatime.com.br/j/-4YqZxOKR3ii0Bokrlgym.
// Sem migração: o próprio id vai no link, só escrito mais curto. Quem abre
// passa pelo script do index.html, que troca o caminho pelo #/… de sempre
// (e o código de volta pelo uuid) antes de o app carregar. A Vercel serve o
// index.html nesses caminhos (vercel.json). Os links longos de antes seguem
// abrindo como sempre.

import { enderecoDoSite } from '@/lib/endereco';

const HEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** uuid → 22 letras (base64url, sem "="). Devolve o próprio texto se não for uuid. */
export function codigoDoJogo(uuid: string): string {
  if (!HEX.test(uuid)) return uuid;
  const hex = uuid.replace(/-/g, '');
  let bin = '';
  for (let i = 0; i < 32; i += 2) bin += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * O caminho curto só funciona servido pelo site (http/https na raiz); no
 * arquivo único (build:single) ou noutra pasta, fica o #/ de sempre.
 */
function semHash(): boolean {
  return typeof location !== 'undefined' && /^https?:$/.test(location.protocol) && enderecoDoSite().endsWith('/') &&
    new URL(enderecoDoSite()).pathname === '/';
}

/** Link para uma rota do app ("c/ABC", "j/<uuid>"), sem o "#/" quando dá. */
export function linkCurto(rota: string): string {
  const r = rota.replace(/^\/+/, '');
  return semHash() ? `${enderecoDoSite()}${r}` : `${enderecoDoSite()}#/${r}`;
}

/** Link do jogo no site para mandar a alguém. */
export function linkDoJogoNoSite(id: string): string {
  return semHash() ? linkCurto(`j/${codigoDoJogo(id)}`) : `${enderecoDoSite()}#/j/${id}`;
}
