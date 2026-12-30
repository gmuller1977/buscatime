import { supabase } from '@/lib/supabase';

/**
 * Conversa pelo site (migração 090): no Grátis, quem se inscreve e o
 * organizador conversam sem trocar WhatsApp, quando o grupo escolhe assim
 * (`groups.contato_site = 'chat'`). Uma conversa por pedido de vaga. Traz o
 * cliente do Supabase: só carrega nas telas da conversa.
 */

export interface Mensagem {
  id: string;
  minha: boolean;
  texto: string;
  criadaEm: string;
  lidaEm: string | null;
}

export interface Conversa {
  pedidoId: string;
  jogoId: string;
  lado: 'atleta' | 'organizador';
  /** Com quem a conta conversa: o organizador ou o atleta */
  outro: string;
  grupo: string;
  quando: string;
  local: string | null;
  /** Inscrição viva e jogo de até ontem: dá para escrever */
  aberta: boolean;
  situacao: string;
  /** 110: conversa de dúvida, antes da inscrição */
  duvida?: boolean;
  mensagens: Mensagem[];
}

/** A conversa de um jogo, na lista do administrador */
export interface ResumoDaConversa {
  pedidoId: string;
  nome: string;
  nomeCompleto: string | null;
  situacao: string;
  ultima: string;
  ultimaMinha: boolean;
  ultimaEm: string;
  naoLidas: number;
}

export type ContatoDoSite = 'whatsapp' | 'chat';

const semFuncao = (code?: string) => code === 'PGRST202' || code === '42883' || code === '42P01';

function mensagem(e: { message?: string; code?: string } | null): string {
  if (!e) return 'Não deu certo. Tente de novo.';
  if (semFuncao(e.code)) return 'A conversa pelo site ainda não está ligada neste servidor.';
  if (/fetch|network/i.test(e.message ?? '')) return 'Sem internet. Confira a conexão e tente de novo.';
  return e.message ?? 'Não deu certo. Tente de novo.';
}

/** Lê a conversa e marca como lidas as mensagens do outro lado */
export async function lerConversa(pedidoId: string): Promise<{ ok: true; c: Conversa } | { ok: false; erro: string; semConta?: boolean }> {
  if (!supabase) return { ok: false, erro: 'Sem nuvem' };
  const { data: s } = await supabase.auth.getSession();
  if (!s.session) return { ok: false, erro: 'Entre com a sua conta para ver a conversa.', semConta: true };
  const { data, error } = await supabase.rpc('rede_conversa', { p_pedido: pedidoId });
  if (error) return { ok: false, erro: mensagem(error) };
  return { ok: true, c: data as Conversa };
}

export async function mandarMensagem(pedidoId: string, texto: string): Promise<{ ok: true; c: Conversa } | { ok: false; erro: string }> {
  if (!supabase) return { ok: false, erro: 'Sem nuvem' };
  const { data, error } = await supabase.rpc('rede_mandar_mensagem', { p_pedido: pedidoId, p_texto: texto });
  if (error) return { ok: false, erro: mensagem(error) };
  return { ok: true, c: data as Conversa };
}

/** Administrador: as conversas de um jogo (só de quem escreveu). null = sem a 090 */
export async function conversasDoJogo(eventId: string): Promise<ResumoDaConversa[] | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('rede_conversas_do_jogo', { p_event: eventId });
  if (error) return null;
  return (data as ResumoDaConversa[]) ?? [];
}

/** Como os inscritos do site falam com o organizador. null = sem a 090 (só WhatsApp) */
export async function lerContatoDoSite(groupId: string): Promise<ContatoDoSite | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from('groups').select('contato_site').eq('id', groupId).maybeSingle();
  if (error || !data) return null;
  return (data.contato_site as ContatoDoSite | null) === 'chat' ? 'chat' : 'whatsapp';
}

export async function salvarContatoDoSite(groupId: string, contato: ContatoDoSite): Promise<string | null> {
  if (!supabase) return 'Sem nuvem';
  const { data, error } = await supabase.from('groups').update({ contato_site: contato }).eq('id', groupId).select('id');
  if (error) {
    if (error.code === '42703' || error.code === 'PGRST204')
      return 'Para conversar pelo site, rode a migração 090 no Supabase.';
    return mensagem(error);
  }
  if (!data || data.length === 0) return 'Só quem administra o grupo pode mudar isto.';
  return null;
}

/**
 * 110: dúvida ANTES de se inscrever (Guilherme, 30/12/2026). Abre (ou devolve)
 * a conversa da conta com o organizador deste jogo, sem pedir vaga. O id vale
 * na mesma tela /conversa/:id.
 */
export async function abrirDuvida(jogoId: string): Promise<{ ok: true; id: string } | { ok: false; erro: string; semConta?: boolean }> {
  if (!supabase) return { ok: false, erro: 'Sem nuvem' };
  const { data: s } = await supabase.auth.getSession();
  if (!s.session) return { ok: false, erro: 'Entre com a sua conta para falar com o organizador.', semConta: true };
  const { data, error } = await supabase.rpc('rede_abrir_duvida', { p_event: jogoId });
  if (error) {
    if (semFuncao(error.code)) return { ok: false, erro: 'A conversa antes da inscrição ainda não está ligada neste servidor (migração 110).' };
    return { ok: false, erro: mensagem(error) };
  }
  return { ok: true, id: (data as { id: string }).id };
}

export interface MinhaDuvida {
  id: string;
  mensagens: number;
  naoLidas: number;
}

/** A dúvida da conta neste jogo, se já abriu uma. null = nenhuma ou sem a 110 */
export async function minhaDuvida(jogoId: string): Promise<MinhaDuvida | null> {
  if (!supabase) return null;
  const { data: s } = await supabase.auth.getSession();
  if (!s.session) return null;
  const { data, error } = await supabase.rpc('rede_minha_duvida', { p_event: jogoId });
  if (error || !data) return null;
  return data as MinhaDuvida;
}
