/*
 * Quem abre o endereço principal sem #/… vê a página inicial do site ali
 * mesmo, sem ir para #/buscar (Guilherme, 27/12/2026: "se é a página
 * inicial, não vejo necessidade de direcionar"). main.tsx marca isto antes
 * de montar o app; a rota "/" lê a marca.
 */
export const inicioNoSite = { agora: false };
