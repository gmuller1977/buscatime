import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { buscarLocais, coordenadasDoLink } from '@/lib/mapa';
import { quandoCurto, reais, type JogoAberto } from '@/lib/rede/demo';
import { usePerto } from '@/lib/rede/perto';
import { emDestaque } from '@/components/rede/Rede';

/**
 * Mapa de verdade na busca (Guilherme, 27/12/2026: "daria para mostrar no mapa
 * já que temos a localização"). Leaflet com o mapa do OpenStreetMap, o mesmo
 * serviço da busca do local no app (sem chave, com os créditos). Os pinos saem
 * do link do mapa do local; jogo sem ponto não aparece no mapa, só na lista.
 * Carregado sob demanda: o Leaflet não entra no pacote da busca.
 */
type Ponto = { lat: number; lon: number };
const CHAVE = 'timecerto:pontos-dos-locais';

/** O texto que se procura no mapa quando o local não tem link com o ponto */
function consulta(j: JogoAberto): string {
  return [j.local, j.bairro, j.cidade].filter(Boolean).join(', ');
}

function guardados(): Record<string, Ponto | null> {
  try {
    return JSON.parse(localStorage.getItem(CHAVE) ?? '{}');
  } catch {
    return {};
  }
}

/**
 * Jogo sem ponto no link do local (link curto do Maps ou só o nome): procura o
 * nome do local no OpenStreetMap e, sem achar, a cidade. Guarda no aparelho.
 */
async function acharPonto(j: JogoAberto): Promise<Ponto | null> {
  const q = consulta(j);
  const cache = guardados();
  if (q in cache) return cache[q];
  let ponto: Ponto | null = null;
  for (const tentativa of [q, [j.cidade, j.uf].filter(Boolean).join(', ')]) {
    if (!tentativa) continue;
    try {
      const [primeiro] = await buscarLocais(tentativa);
      ponto = primeiro ? coordenadasDoLink(primeiro.link) : null;
    } catch {
      return null; // sem rede: tenta de novo outro dia
    }
    if (ponto) break;
  }
  localStorage.setItem(CHAVE, JSON.stringify({ ...guardados(), [q]: ponto }));
  return ponto;
}

export function pontoDoJogo(j: JogoAberto, achados: Record<string, Ponto | null>): Ponto | null {
  return (j.mapaLink ? coordenadasDoLink(j.mapaLink) : null) ?? achados[j.id] ?? null;
}

export default function MapaDosJogos({ jogos }: { jogos: JogoAberto[] }) {
  const navigate = useNavigate();
  const posicao = usePerto((s) => s.posicao);
  const caixa = useRef<HTMLDivElement>(null);
  const mapa = useRef<L.Map | null>(null);
  const camada = useRef<L.LayerGroup | null>(null);
  const [achados, setAchados] = useState<Record<string, Ponto | null>>({});

  useEffect(() => {
    let vivo = true;
    const faltam = jogos.filter((j) => !(j.mapaLink && coordenadasDoLink(j.mapaLink)) && consulta(j)).slice(0, 20);
    void (async () => {
      for (const j of faltam) {
        const p = await acharPonto(j);
        if (!vivo) return;
        setAchados((a) => ({ ...a, [j.id]: p }));
      }
    })();
    return () => {
      vivo = false;
    };
  }, [jogos]);

  useEffect(() => {
    if (!caixa.current || mapa.current) return;
    const m = L.map(caixa.current, { zoomControl: true, attributionControl: true }).setView([-15.8, -47.9], 4);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m);
    mapa.current = m;
    camada.current = L.layerGroup().addTo(m);
    return () => {
      m.remove();
      mapa.current = null;
    };
  }, []);

  useEffect(() => {
    const m = mapa.current;
    const g = camada.current;
    if (!m || !g) return;
    g.clearLayers();
    const pontos: L.LatLngExpression[] = [];

    if (posicao) {
      L.circleMarker([posicao.lat, posicao.lon], { radius: 7, color: '#38bdf8', weight: 3, fillColor: '#38bdf8', fillOpacity: 0.9 })
        .bindTooltip('Você')
        .addTo(g);
      pontos.push([posicao.lat, posicao.lon]);
    }

    for (const j of jogos) {
      const c = pontoDoJogo(j, achados);
      if (!c) continue;
      const rotulo = `${reais(j.valorCents).replace(',00', '')} · ${quandoCurto(j.quando).split(' · ')[0]}`;
      const icone = L.divIcon({
        className: '',
        html: `<span class="pino-do-jogo${emDestaque(j) ? ' destaque' : ''}">${rotulo.replace(/[<>&"]/g, '')}</span>`,
        iconSize: undefined,
        iconAnchor: [0, 0],
      });
      L.marker([c.lat, c.lon], { icon: icone, title: j.titulo })
        .on('click', () => navigate(`/j/${j.id}`))
        .addTo(g);
      pontos.push([c.lat, c.lon]);
    }

    if (pontos.length === 1) m.setView(pontos[0], 13);
    else if (pontos.length > 1) m.fitBounds(L.latLngBounds(pontos), { padding: [40, 40], maxZoom: 14 });
  }, [jogos, posicao, navigate, achados]);

  const semPonto = jogos.filter((j) => !pontoDoJogo(j, achados)).length;
  return (
    <div className="mt-3">
      <div ref={caixa} className="h-[55vh] min-h-72 overflow-hidden rounded-2xl border border-ink-800 bg-ink-900" />
      {semPonto > 0 && (
        <p className="mt-1.5 text-xs text-ink-400">
          {semPonto === 1 ? '1 jogo sem ponto no mapa aparece' : `${semPonto} jogos sem ponto no mapa aparecem`} só na lista.
        </p>
      )}
    </div>
  );
}
