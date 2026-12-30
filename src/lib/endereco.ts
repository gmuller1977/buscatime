// Endereço dos links que o app manda (convites, listas, tabela, scout).
// Desde 30/12/2026 o site oficial é https://buscatime.com.br. Quem abre o app
// por buscatime.vercel.app (app instalado, sessão e avisos presos a ele)
// continua usando-o, mas os links que saem para os atletas levam o domínio.
// Fora da produção (local, preview), o link segue o endereço aberto.

export const DOMINIO = 'buscatime.com.br';

const HOSTS_DE_PRODUCAO = new Set(['buscatime.com.br', 'www.buscatime.com.br', 'buscatime.vercel.app']);

const emProducao = () => typeof location !== 'undefined' && HOSTS_DE_PRODUCAO.has(location.host);

/** Base dos links: "https://buscatime.com.br/" na produção, senão o endereço aberto. */
export function enderecoDoSite(): string {
  if (emProducao()) return `https://${DOMINIO}/`;
  return `${location.origin}${location.pathname}`;
}

/** O endereço da tela aberta, com o domínio oficial na produção. */
export function enderecoDaTela(): string {
  return `${enderecoDoSite()}${location.hash}`;
}

/** O endereço escrito nas imagens (lista, divulgação). */
export function hostDoSite(): string {
  if (emProducao() || !location.host) return DOMINIO;
  return location.host;
}
