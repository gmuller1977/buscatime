import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Carregando } from '@/components/ui/ProtecaoDeTela';

/**
 * "Tirar dúvida" da página do jogo (migração 110, Guilherme, 30/12/2026:
 * falar com o organizador antes de se inscrever). Passa pela ficha (rota com
 * ExigeFicha), abre a conversa de dúvida e vai para ela; voltar leva ao jogo.
 * O cliente do Supabase vem sob demanda, fora do pacote da rede.
 */
export function TirarDuvidaPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [erro, setErro] = useState<{ texto: string; semConta?: boolean } | null>(null);

  useEffect(() => {
    if (!id) return;
    let vivo = true;
    void import('@/lib/rede/conversaNuvem').then(async (m) => {
      const r = await m.abrirDuvida(id);
      if (!vivo) return;
      if (r.ok) navigate(`/conversa/${r.id}?volta=/j/${id}`, { replace: true });
      else setErro({ texto: r.erro, semConta: r.semConta });
    });
    return () => {
      vivo = false;
    };
  }, [id, navigate]);

  if (!erro) return <Carregando />;
  return (
    <div className="flex min-h-full flex-col items-center bg-ink-950 px-4 pt-16 text-center">
      <p className="max-w-sm text-sm text-ink-300">{erro.texto}</p>
      <div className="mt-5 flex gap-2">
        {erro.semConta && (
          <Link
            to={`/rede/entrar?volta=/j/${id}/duvida`}
            className="inline-flex h-11 items-center rounded-2xl bg-brand-500 px-5 text-sm font-semibold text-white"
          >
            Entrar
          </Link>
        )}
        <Link
          to={`/j/${id}`}
          className="inline-flex h-11 items-center rounded-2xl border border-ink-700 px-5 text-sm font-semibold text-ink-100"
        >
          Voltar ao jogo
        </Link>
      </div>
    </div>
  );
}
