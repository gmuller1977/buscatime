import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { coordenadasDoLink } from '@/lib/mapa';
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
export default function MapaDosJogos({ jogos }: { jogos: JogoAberto[] }) {
  const navigate = useNavigate();
  const posicao = usePerto((s) => s.posicao);
  const caixa = useRef<HTMLDivElement>(null);
  const mapa = useRef<L.Map | null>(null);
  const camada = useRef<L.LayerGroup | null>(null);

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
      const c = j.mapaLink ? coordenadasDoLink(j.mapaLink) : null;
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
  }, [jogos, posicao, navigate]);

  const semPonto = jogos.filter((j) => !j.mapaLink || !coordenadasDoLink(j.mapaLink)).length;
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
