/**
 * Recebe os pedidos da Ceia de Encontros e repassa para a planilha (aba "Pedidos Ceia").
 * O total é recalculado aqui a partir de src/data/ceia.ts: o preço que vem do navegador é ignorado.
 */
import { CEIA, conferirPedido, formatarReais, hojeSaoPaulo, valorSinal, type Linha } from '../src/data/ceia';
import { normalizarWhatsapp } from './leads';

const RASTREIO = ['gclid', 'gbraid', 'wbraid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'] as const;

const texto = (valor: unknown, maximo: number) => (typeof valor === 'string' ? valor.trim().slice(0, maximo) : '');

const json = (corpo: object, status: number) =>
  new Response(JSON.stringify(corpo), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });

export async function receberPedido(request: Request, env: Env): Promise<Response> {
  const origem = request.headers.get('Origin');
  if (origem && origem !== new URL(request.url).origin) return json({ erro: 'origem' }, 403);
  if (Number(request.headers.get('Content-Length') ?? 0) > 30_000) return json({ erro: 'tamanho' }, 413);

  const { success } = await env.LIMITE_LEADS.limit({ key: request.headers.get('CF-Connecting-IP') ?? '' });
  if (!success) return json({ erro: 'limite' }, 429);

  let dados: Record<string, unknown>;
  try {
    dados = await request.json();
  } catch {
    return json({ erro: 'json' }, 400);
  }

  // Campo escondido do formulário: só robô preenche.
  if (texto(dados.empresa, 200)) return json({ ok: true }, 200);

  const ocasiao = CEIA.ocasioes.find((o) => o.id === dados.ocasiao);
  const horario = CEIA.horarios.find((h) => h === dados.horario);
  const conferido = conferirPedido(dados.itens as Linha[]);
  const pedido = {
    codigo: texto(dados.codigo, 12),
    nome: texto(dados.nome, 100),
    whatsapp: normalizarWhatsapp(texto(dados.whatsapp, 30)),
    observacoes: texto(dados.observacoes, 2000),
    pagina: texto(dados.pagina, 200),
    campanha: CEIA.campanha,
    ...Object.fromEntries(RASTREIO.map((chave) => [chave, texto(dados[chave], 200)])),
  };

  if (!/^KG-[A-Z0-9]{4,6}$/.test(pedido.codigo) || pedido.nome.length < 2 || !pedido.whatsapp || !ocasiao || !horario || !conferido) {
    return json({ erro: 'dados' }, 400);
  }
  if (hojeSaoPaulo() > ocasiao.prazo) return json({ erro: 'prazo' }, 409);

  if (!env.PLANILHA_URL || !env.PLANILHA_TOKEN) {
    console.error('PLANILHA_URL ou PLANILHA_TOKEN não configurados');
    return json({ erro: 'configuracao' }, 503);
  }

  const sinal = valorSinal(conferido.total);
  const resposta = await fetch(env.PLANILHA_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      token: env.PLANILHA_TOKEN,
      pedido: {
        ...pedido,
        ocasiao: ocasiao.nome,
        retirada: ocasiao.retirada,
        horario,
        itens: conferido.linhas
          .map((l) => [`${l.qtd}× ${l.descricao} · ${formatarReais(l.subtotal)}`, ...l.detalhes.map((d) => `   ${d}`)].join('\n'))
          .join('\n'),
        total: conferido.total,
        sinal,
        restante: conferido.total - sinal,
      },
    }),
  }).catch((erro) => {
    console.error('Planilha fora do ar', erro);
    return null;
  });
  const retorno = (await resposta?.json().catch(() => null)) as { ok?: boolean; erro?: string } | null;
  if (!retorno?.ok) {
    console.error('Planilha recusou o pedido', resposta?.status, retorno?.erro);
    return json({ erro: 'planilha' }, 502);
  }

  return json({ ok: true, total: conferido.total }, 201);
}
