import { useJogosDaRede } from '@/lib/rede/jogos';
import { isCloudAvailable } from '@/lib/sessao';
import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarCheck, ChevronDown, Clock, Download, Gauge, List, Map as MapaIcone, LocateFixed, MapPin, MessageCircle, Search, ShieldCheck, Volleyball, Wallet } from 'lucide-react';
import { cn } from '@/lib/utils';
import { nomeDoNivel } from '@/lib/nivel';
import { emojiDoEsporte, esporteDoJogo, mostraPiso, nomeDoEsporte, nomeDoFormato } from '@/lib/rede/esportes';
import {
  FILTROS_PADRAO,
  horario,
  km,
  PISO,
  livres,
  reais,
  regrasDe,
  useRede,
  type Filtros,
  type JogoAberto,
} from '@/lib/rede/demo';
import { destaquesPrimeiro, emDestaque, Pagina, SeloDeDestaque, TopoDaRede } from '@/components/rede/Rede';
import { compararDistancia, pedirPosicao, RAIO_PERTO_KM, usePerto } from '@/lib/rede/perto';

const MapaDosJogos = lazy(() => import('@/components/rede/MapaDosJogos'));

/**
 * Página inicial do site, enxuta no estilo do Buscapé (Guilherme, 27/12/2026:
 * "achei ele longo, como mudamos o nome, ele já diz muito"): a busca em
 * primeiro lugar, os esportes como atalhos, os jogos com vaga, o passo a
 * passo curto e uma linha para quem organiza. A headline "Quer jogar?" ficou
 * ("a headline ficou legal, só a explicação ficou longa"). Saíram o texto de apresentação, os números, os perfis, os níveis, os motivos e as perguntas.
 */

const CIDADE = 'Curitiba';

export function InicioRedePage() {
  const navigate = useNavigate();
  const { setFiltros, pedidos, regras } = useRede();
  const { jogos: JOGOS } = useJogosDaRede();
  const [texto, setTexto] = useState('');
  // Lista ou mapa (Guilherme, 30/12/2026: "no site não aparece o mapa")
  const [modo, setModo] = useState<'lista' | 'mapa'>('lista');

  const daCidade = JOGOS.filter(
    (j) => (isCloudAvailable || j.cidade === CIDADE) && regrasDe(j, regras).aberto && new Date(j.quando).getTime() > Date.now() - 3600_000,
  );
  // Com o GPS (perto.ts): só os jogos até 30 km (e os sem ponto no mapa, no fim), do mais perto
  const { posicao, lendo, falhou } = usePerto();
  const perto = isCloudAvailable && !!posicao;
  // Todos os jogos e eventos abertos perto da pessoa (Guilherme, 29/12/2026: "deve aparecer
  // todos os jogos e eventos perto da pessoa; se quiser filtrar, clica no Buscar"). Com vaga
  // primeiro (destaque na frente), os lotados no fim.
  const ordenados = daCidade
    .filter((j) => !perto || j.distanciaKm == null || j.distanciaKm <= RAIO_PERTO_KM)
    .sort((a, b) => (perto ? compararDistancia(a, b) : 0) || a.quando.localeCompare(b.quando));
  const comVaga = [
    ...destaquesPrimeiro(ordenados.filter((j) => livres(j, pedidos[j.id]) > 0)),
    ...ordenados.filter((j) => livres(j, pedidos[j.id]) <= 0),
  ];
  // Pede a localização ao abrir (uma vez por visita); negou, segue com todos os jogos
  useEffect(() => {
    if (!isCloudAvailable || usePerto.getState().posicao || sessionStorage.getItem('timecerto:pediu-posicao')) return;
    sessionStorage.setItem('timecerto:pediu-posicao', '1');
    void pedirPosicao();
  }, []);

  const buscar = (f: Partial<Filtros>) => {
    setFiltros({ ...FILTROS_PADRAO, ...f });
    navigate('/jogos');
  };
  const cidadePadrao = isCloudAvailable ? '' : CIDADE;

  return (
    <Pagina>
      <TopoDaRede />

      {/* Busca */}
      <section className="bg-gradient-to-b from-[#0b2a6b] to-ink-950">
        <div className="mx-auto w-full max-w-lg px-5 pt-6 pb-6 md:max-w-3xl md:px-6 md:pt-10 lg:max-w-4xl">
          <h1 className="text-[30px] leading-[1.1] font-extrabold tracking-tight text-white md:text-[42px]">
            Quer jogar?
            <br />
            <span className="text-brand-300">Ache um jogo com vaga</span> perto de você.
          </h1>
          <form
            className="mt-4 flex h-14 items-center gap-2 rounded-2xl bg-white pr-1.5 pl-4 shadow-xl shadow-black/30"
            onSubmit={(e) => {
              e.preventDefault();
              buscar({ cidade: texto.trim() });
            }}
          >
            <input
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Cidade ou bairro"
              aria-label="Cidade ou bairro"
              className="min-w-0 flex-1 bg-transparent text-[16px] text-ink-950 placeholder:text-ink-500 focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Buscar"
              className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-ink-950 active:scale-[0.96]"
            >
              <Search size={22} />
            </button>
          </form>
          {falhou && isCloudAvailable && (
            <p className="text-xs text-ink-300">Não deu para usar sua localização. Libere no navegador ou digite a cidade.</p>
          )}

        </div>
      </section>

      <main className="mx-auto w-full max-w-lg px-5 pb-12 md:max-w-3xl md:px-6 lg:max-w-4xl">
        {/* Jogos com vaga */}
        <section className="mt-6">
          <div className="mb-3 flex items-end justify-between gap-3">
            <h2 className="text-lg font-extrabold text-ink-50">{perto ? 'Jogos e eventos perto de você' : 'Jogos e eventos'}</h2>
            <button onClick={() => buscar(perto ? { cidade: '', raioKm: RAIO_PERTO_KM } : { cidade: cidadePadrao })} className="shrink-0 text-sm font-semibold text-brand-300">
              Ver todos
            </button>
          </div>
          {isCloudAvailable && !perto && (
            <button
              onClick={() => void pedirPosicao()}
              className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-brand-300"
            >
              <LocateFixed size={15} /> {lendo ? 'Procurando você…' : 'Mostrar os mais perto de mim'}
            </button>
          )}
          {comVaga.length > 0 && (
            <div className="mb-3 inline-flex rounded-xl border border-ink-800 bg-ink-900 p-1 text-sm font-semibold">
              {(['lista', 'mapa'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setModo(m)}
                  className={cn('flex items-center gap-1.5 rounded-lg px-4 py-2', modo === m ? 'bg-ink-700 text-ink-50' : 'text-ink-400')}
                >
                  {m === 'lista' ? <List size={16} /> : <MapaIcone size={16} />}
                  {m === 'lista' ? 'Lista' : 'Mapa'}
                </button>
              ))}
            </div>
          )}
          {comVaga.length > 0 && modo === 'mapa' ? (
            <Suspense fallback={<div className="h-[55vh] min-h-72 rounded-2xl border border-ink-800 bg-ink-900" />}>
              <MapaDosJogos jogos={comVaga} />
            </Suspense>
          ) : comVaga.length > 0 ? (
            <div className="grid gap-3 md:grid-cols-2 md:gap-4 lg:grid-cols-3">
              {comVaga.map((j) => (
                <MiniCartao key={j.id} jogo={j} />
              ))}
            </div>
          ) : (
            <p className="rounded-2xl border border-ink-800 bg-ink-900 p-4 text-sm text-ink-300">
              Nenhum jogo ou evento aberto agora. Volte mais tarde ou publique o seu.
            </p>
          )}
        </section>

        {/* Como funciona, curto (Guilherme, 27/12/2026: "o passo a passo tb poderia ficar") */}
        <section className="mt-8">
          <h2 className="mb-3 text-lg font-extrabold text-ink-50">Como funciona</h2>
          <ol className="grid grid-cols-2 gap-2 md:grid-cols-4">
            <Passo n={1} icone={<Search size={18} />} titulo="Busque" texto="Esporte, dia e nível" />
            <Passo n={2} icone={<CalendarCheck size={18} />} titulo="Peça a vaga" texto="Com seu perfil de atleta" />
            <Passo n={3} icone={<Wallet size={18} />} titulo="Pague no Pix" texto="Direto para quem organiza" />
            <Passo n={4} icone={<Volleyball size={18} />} titulo="Jogue" texto="E avalie o jogo depois" />
          </ol>
        </section>

        {/* Blocos inspirados no site do amigo (safesex.com.br), pedidos pelo
            Guilherme em 29/12/2026: grátis logo de cara, confiança, perguntas
            curtas e como usar como app. Recolhidos para a página seguir curta. */}
        <section className="mt-8 rounded-2xl border border-brand-500/40 bg-brand-500/10 p-4">
          <h2 className="text-lg font-extrabold text-ink-50">É grátis para quem joga</h2>
          <p className="mt-1 text-sm text-ink-200">
            Buscar, pedir a vaga e se inscrever não custa nada. Você paga só o jogo, direto para quem organiza.
          </p>
        </section>

        <section className="mt-8">
          <h2 className="mb-3 text-lg font-extrabold text-ink-50">Jogue com segurança</h2>
          <ul className="grid gap-2 md:grid-cols-3">
            <Confianca icone={<Wallet size={18} />} titulo="Pix direto" texto="O dinheiro vai para quem organiza. O BuscaTime não fica com nada." />
            <Confianca icone={<MessageCircle size={18} />} titulo="Seu número guardado" texto="Muitos jogos têm conversa pelo próprio site, sem trocar WhatsApp com estranho." />
            <Confianca icone={<ShieldCheck size={18} />} titulo="Sem expor ninguém" texto="Na página do jogo só aparecem as iniciais de quem vai." />
          </ul>
        </section>

        <section className="mt-8">
          <h2 className="mb-3 text-lg font-extrabold text-ink-50">Perguntas rápidas</h2>
          <div className="space-y-2">
            <Pergunta titulo="Preciso instalar algum app?">
              Não. O BuscaTime funciona no navegador do celular ou do computador. Se quiser, ponha na tela inicial e ele abre como um app (veja abaixo).
            </Pergunta>
            <Pergunta titulo="Como pago a vaga?">
              Por Pix, direto para quem organiza, antes do jogo. Em alguns jogos você combina o pagamento com o organizador pela conversa.
            </Pergunta>
            <Pergunta titulo="E se eu não puder ir?">
              Antes de pagar, é só cancelar no site. Depois de pagar, fale com o organizador: ele devolve ou deixa crédito para o próximo jogo.
            </Pergunta>
            <Pergunta titulo="Organizo um jogo. Quanto custa?">
              Publicar um jogo avulso é grátis. Para o grupo de sempre, com lista, Pix e times no app, veja os{' '}
              <Link to="/planos" className="font-semibold text-brand-300">planos</Link>: o primeiro mês é grátis.
            </Pergunta>
          </div>
        </section>

        <UsarComoApp />

        {/* Para quem organiza: a busca é a isca, o grupo é o plano (Guilherme,
            27/12/2026: "todo atleta tem ou participa de um grupo, então o
            sistema de busca é uma isca para assinatura") */}
        <Link
          to="/planos/amador"
          className="mt-6 flex items-center justify-between gap-3 rounded-2xl border border-brand-500/40 bg-brand-500/10 p-4 active:scale-[0.99]"
        >
          <span className="min-w-0">
            <span className="block font-bold text-ink-50">Tem um grupo?</span>
            <span className="block text-sm text-ink-300">Lista, Pix e times no app. Teste 30 dias grátis.</span>
          </span>
          <ArrowRight size={20} className="shrink-0 text-brand-300" />
        </Link>
        <p className="mt-3 text-center text-sm text-ink-400">
          Só um jogo avulso?{' '}
          <Link to="/publicar" className="font-semibold text-brand-300">
            Publique grátis
          </Link>
        </p>

        <footer className="mt-10 border-t border-ink-800 pt-5 text-center text-xs text-ink-500">
          <p className="flex justify-center gap-4">
            <Link to="/planos" className="text-ink-300">BuscaTime para grupos</Link>
            <Link to="/rede/entrar" className="text-ink-300">Entrar</Link>
          </p>
          <p className="mt-2">BuscaTime · Vôlei, tênis, beach tennis e padel</p>
        </footer>
      </main>
    </Pagina>
  );
}

// Cartão do início (Guilherme, 30/12/2026: "aumentar o ícone do esporte, colocar o local,
// horário de início e fim")
function MiniCartao({ jogo }: { jogo: JogoAberto }) {
  const pedido = useRede((s) => s.pedidos[jogo.id]);
  const l = livres(jogo, pedido);
  const pct = jogo.semLimite ? 0 : Math.round(((jogo.vagas - l) / jogo.vagas) * 100);
  const detalhes = [mostraPiso(jogo) && PISO[jogo.piso], nomeDoFormato(jogo.formato), nomeDoNivel(jogo.nivel, esporteDoJogo(jogo))].filter(Boolean).join(' · ');
  const onde = [jogo.bairro, jogo.cidade].filter(Boolean).join(', ');
  return (
    <Link
      to={`/j/${jogo.id}`}
      className={cn(
        'block overflow-hidden rounded-2xl border bg-ink-900 p-4 transition-colors hover:border-ink-600 active:scale-[0.99]',
        emDestaque(jogo) ? 'border-brand-500/60' : 'border-ink-800',
        l <= 0 && 'opacity-60',
      )}
    >
      <span className="flex items-start gap-3">
        <span
          className={cn(
            'flex size-16 shrink-0 items-center justify-center rounded-2xl text-[40px] leading-none',
            jogo.piso === 'praia' && mostraPiso(jogo) ? 'bg-amber-400/15' : 'bg-sky-400/15',
          )}
          aria-hidden
        >
          {emojiDoEsporte(jogo)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-start justify-between gap-2">
            <span className="min-w-0">
              <span className="block text-xs font-bold tracking-wide text-brand-300 uppercase">{nomeDoEsporte(jogo)}</span>
              <span className="block line-clamp-2 text-[17px] leading-snug font-extrabold text-ink-50">{jogo.titulo}</span>
            </span>
            <span className="shrink-0 rounded-lg bg-ink-800 px-2 py-0.5 text-sm font-bold text-ink-50">
              {reais(jogo.valorCents).replace(',00', '')}
            </span>
          </span>
          {emDestaque(jogo) && <SeloDeDestaque className="mt-1" />}
        </span>
      </span>
      <span className="mt-3 flex items-center gap-2 text-sm font-semibold text-ink-50">
        <Clock size={16} className="shrink-0 text-brand-300" /> {horario(jogo)}
      </span>
      <span className="mt-1.5 flex items-start gap-2 text-sm text-ink-200">
        <MapPin size={16} className="mt-0.5 shrink-0 text-brand-300" />
        <span className="min-w-0">
          <span className="block truncate">{jogo.local || onde}</span>
          {jogo.local && onde && <span className="block truncate text-xs text-ink-400">{onde}{km(jogo)}</span>}
          {!jogo.local && km(jogo) && <span className="block text-xs text-ink-400">{km(jogo).replace(' · ', '')}</span>}
        </span>
      </span>
      {detalhes && (
        <span className="mt-1.5 flex items-center gap-2 text-sm text-ink-300">
          <Gauge size={16} className="shrink-0 text-ink-500" /> <span className="truncate">{detalhes}</span>
        </span>
      )}
      <span className="mt-3 flex items-center justify-between text-xs">
        <span className={cn('font-semibold', l <= 0 ? 'text-ink-400' : l === 1 ? 'text-amber-300' : 'text-brand-300')}>
          {l <= 0 ? 'Lotado' : jogo.semLimite ? 'Vagas abertas' : l === 1 ? 'Última vaga' : `${l} vagas`}
        </span>
        <span className="text-ink-400">
          {jogo.semLimite ? `${jogo.confirmados.length} vão` : `${jogo.vagas - l}/${jogo.vagas}`}
        </span>
      </span>
      {!jogo.semLimite && (
        <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-ink-800">
          <span className={cn('block h-full rounded-full', l === 1 ? 'bg-amber-400' : 'bg-brand-500')} style={{ width: `${pct}%` }} />
        </span>
      )}
    </Link>
  );
}

function Passo({ n, icone, titulo, texto }: { n: number; icone: React.ReactNode; titulo: string; texto: string }) {
  return (
    <li className="flex items-center gap-3 rounded-2xl border border-ink-800 bg-ink-900 p-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-ink-950" aria-hidden>
        {icone}
      </span>
      <span className="min-w-0">
        <span className="block text-sm leading-tight font-bold text-ink-50">
          {n}. {titulo}
        </span>
        <span className="block text-xs leading-snug text-ink-400">{texto}</span>
      </span>
    </li>
  );
}

function Confianca({ icone, titulo, texto }: { icone: React.ReactNode; titulo: string; texto: string }) {
  return (
    <li className="flex items-start gap-3 rounded-2xl border border-ink-800 bg-ink-900 p-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-ink-800 text-brand-300" aria-hidden>
        {icone}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-bold text-ink-50">{titulo}</span>
        <span className="block text-xs leading-snug text-ink-300">{texto}</span>
      </span>
    </li>
  );
}

function Pergunta({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <details className="group rounded-2xl border border-ink-800 bg-ink-900 px-4 py-3">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-ink-50">
        {titulo}
        <ChevronDown size={18} className="shrink-0 text-ink-400 transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <p className="mt-2 text-sm leading-relaxed text-ink-300">{children}</p>
    </details>
  );
}

/** O evento do Chrome que permite oferecer "Instalar" (não existe no iPhone) */
interface PedidoDeInstalar extends Event {
  prompt: () => Promise<void>;
}

/**
 * Como pôr o BuscaTime na tela inicial. No Android com Chrome, quando o
 * navegador deixa, um botão "Instalar o app" faz direto; senão, o passo a passo.
 * Some quando o site já está aberto como app.
 */
function UsarComoApp() {
  const [pedido, setPedido] = useState<PedidoDeInstalar | null>(null);
  const [instalado, setInstalado] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.('(display-mode: standalone)').matches,
  );
  useEffect(() => {
    const guardar = (e: Event) => {
      e.preventDefault();
      setPedido(e as PedidoDeInstalar);
    };
    const pronto = () => setInstalado(true);
    window.addEventListener('beforeinstallprompt', guardar);
    window.addEventListener('appinstalled', pronto);
    return () => {
      window.removeEventListener('beforeinstallprompt', guardar);
      window.removeEventListener('appinstalled', pronto);
    };
  }, []);
  if (instalado) return null;
  return (
    <section className="mt-8">
      <h2 className="text-lg font-extrabold text-ink-50">Use como app</h2>
      <p className="mt-1 text-sm text-ink-300">Ponha o BuscaTime na tela inicial: ganha um ícone e abre em tela cheia.</p>
      {pedido && (
        <button
          onClick={() => {
            void pedido.prompt();
            setPedido(null);
          }}
          className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-500 font-bold text-ink-950 active:scale-[0.99]"
        >
          <Download size={18} /> Instalar o app
        </button>
      )}
      <div className="mt-3 grid gap-2 md:grid-cols-2">
        <Pergunta titulo="iPhone (Safari)">
          Abra o site no Safari, toque em Compartilhar (o quadrado com a seta para cima), escolha "Adicionar à Tela de Início" e toque em Adicionar.
        </Pergunta>
        <Pergunta titulo="Android (Chrome)">
          Abra o site no Chrome, toque no menu ⋮ no canto de cima e escolha "Instalar app" ou "Adicionar à tela inicial".
        </Pergunta>
      </div>
    </section>
  );
}
