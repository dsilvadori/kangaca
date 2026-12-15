/**
 * Carrinho da Ceia de Encontros (src/pages/ceia-de-natal-e-reveillon.astro).
 * Kits montados e itens avulsos ficam no localStorage até o pedido ser enviado.
 * No envio: grava na planilha (/api/pedidos, sem esperar) e abre o WhatsApp com o pedido pronto.
 */
import {
  CEIA,
  PREPARACOES_KIT,
  buscarKit,
  conferirPedido,
  diaMes,
  formatarReais,
  hojeSaoPaulo,
  ocasioesAbertas,
  problemasDoKit,
  valorSinal,
  type Linha,
  type LinhaAvulso,
} from '../data/ceia';
import { mensagemCeia, whatsappLink } from '../lib/whatsapp';
import { rastrearLead, rastrearWhatsapp } from './rastreamento';
import { parametros } from './parametros';

const CHAVE = 'kg-ceia-2026';
const $ = <T extends Element = HTMLElement>(seletor: string, raiz: ParentNode = document) => raiz.querySelector<T>(seletor)!;
const $$ = <T extends Element = HTMLElement>(seletor: string, raiz: ParentNode = document) => [...raiz.querySelectorAll<T>(seletor)];

/* ---------- Estado ---------- */

let linhas: Linha[] = carregar();

function carregar(): Linha[] {
  try {
    const salvas = JSON.parse(localStorage.getItem(CHAVE) ?? '[]') as Linha[];
    // Descarta o que não bate mais com o cardápio (ex.: item que saiu).
    return salvas.filter((l) => conferirPedido([l]));
  } catch {
    return [];
  }
}

function salvar() {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(linhas));
  } catch {}
  atualizar();
}

const mesmaAvulsa = (a: LinhaAvulso, item: string, variante: number, opcao?: string) =>
  a.item === item && a.variante === variante && (a.opcao ?? '') === (opcao ?? '');

function quantidadeAvulsa(item: string, variante: number, opcao?: string) {
  const linha = linhas.find((l): l is LinhaAvulso => l.tipo === 'avulso' && mesmaAvulsa(l, item, variante, opcao));
  return linha?.qtd ?? 0;
}

function mudarAvulsa(item: string, variante: number, delta: number, opcao?: string) {
  const linha = linhas.find((l): l is LinhaAvulso => l.tipo === 'avulso' && mesmaAvulsa(l, item, variante, opcao));
  if (linha) {
    linha.qtd = Math.min(50, linha.qtd + delta);
    if (linha.qtd <= 0) linhas = linhas.filter((l) => l !== linha);
  } else if (delta > 0) {
    linhas.push({ tipo: 'avulso', item, variante, qtd: delta, ...(opcao ? { opcao } : {}) });
  }
  salvar();
}

/* ---------- Montador de kit ---------- */

const montador = $<HTMLFormElement>('[data-montador]');
const botaoKit = $<HTMLButtonElement>('[data-adicionar-kit]', montador);
const progresso = $('[data-progresso]', montador);
const statusKit = $('[data-kit-status]', montador);

function estadoKit() {
  const kit = (new FormData(montador).get('kit') as string | null) ?? '';
  const escolhas = $$<HTMLInputElement>('input[name="escolha"]:checked', montador).map((c) => c.value);
  const opcoes: Record<string, string> = {};
  for (const select of $$<HTMLSelectElement>('[data-opcao]', montador)) {
    if (escolhas.includes(select.dataset.itemDe!) && select.value) opcoes[select.dataset.opcao!] = select.value;
  }
  return { kit, escolhas, opcoes };
}

function atualizarMontador() {
  const { kit, escolhas, opcoes } = estadoKit();

  for (const grupo of $$('[data-grupo]', montador)) {
    const limite = Number(grupo.dataset.limite);
    const caixas = $$<HTMLInputElement>('input[name="escolha"]', grupo);
    const marcadas = caixas.filter((c) => c.checked);
    const premiumMarcado = marcadas.some((c) => c.hasAttribute('data-premium'));
    for (const caixa of caixas) {
      caixa.disabled = !caixa.checked && (marcadas.length >= limite || (premiumMarcado && caixa.hasAttribute('data-premium')));
    }
    $('[data-conta]', grupo).textContent = `${marcadas.length} de ${limite}`;
    grupo.toggleAttribute('data-completo', marcadas.length === limite);
    for (const opcao of $$('[data-opcao-de]', grupo)) {
      opcao.hidden = !marcadas.some((c) => c.value === opcao.dataset.opcaoDe);
    }
  }

  const aviso = $('[data-kit-aviso]', montador);
  const avisoKit = kit ? buscarKit(kit)?.aviso : undefined;
  aviso.hidden = !avisoKit;
  aviso.textContent = avisoKit ? `${buscarKit(kit)!.nome}: ${avisoKit.charAt(0).toLowerCase()}${avisoKit.slice(1)}` : '';

  const problemas = problemasDoKit(escolhas, opcoes);
  const faltam = PREPARACOES_KIT - escolhas.length;
  botaoKit.disabled = !kit || problemas.length > 0;
  if (!kit) progresso.textContent = `Escolha o tamanho do kit e as ${PREPARACOES_KIT} preparações.`;
  else if (faltam > 0) progresso.textContent = `${escolhas.length} de ${PREPARACOES_KIT} preparações escolhidas. Faltam ${faltam}.`;
  else if (problemas.length) progresso.textContent = problemas[0];
  else progresso.textContent = `${buscarKit(kit)!.nome} completo: ${formatarReais(buscarKit(kit)!.preco)}.`;
}

montador.addEventListener('change', () => {
  statusKit.textContent = '';
  atualizarMontador();
});

montador.addEventListener('submit', (evento) => {
  evento.preventDefault();
  const { kit, escolhas, opcoes } = estadoKit();
  if (!kit || problemasDoKit(escolhas, opcoes).length) return;
  linhas.push({ tipo: 'kit', kit, qtd: 1, escolhas, ...(Object.keys(opcoes).length ? { opcoes } : {}) });
  salvar();
  // Limpa as preparações e mantém o tamanho, para quem quiser montar outro igual.
  $$<HTMLInputElement>('input[name="escolha"]', montador).forEach((c) => (c.checked = false));
  $$<HTMLSelectElement>('[data-opcao]', montador).forEach((s) => (s.value = ''));
  atualizarMontador();
  statusKit.innerHTML = `${buscarKit(kit)!.nome} adicionado ao pedido. <a href="#pedido">Ver pedido</a> ou monte outro kit.`;
});

/* ---------- Cardápio avulso ---------- */

const opcaoAvulsa = (item: string) => $<HTMLSelectElement>(`[data-avulso-opcao="${item}"]`)?.value || undefined;

document.addEventListener('click', (evento) => {
  const botao = (evento.target as Element).closest<HTMLButtonElement>('.variante [data-mais], .variante [data-menos]');
  if (!botao) return;
  const variante = botao.closest<HTMLElement>('[data-avulso]')!;
  const item = variante.dataset.avulso!;
  mudarAvulsa(item, Number(variante.dataset.variante), botao.hasAttribute('data-mais') ? 1 : -1, opcaoAvulsa(item));
});

document.addEventListener('change', (evento) => {
  if ((evento.target as Element).matches('[data-avulso-opcao]')) atualizarSteppers();
});

function atualizarSteppers() {
  for (const item of $$('[data-item]')) {
    const id = item.dataset.item!;
    const opcao = opcaoAvulsa(id);
    for (const variante of $$('[data-avulso]', item)) {
      const qtd = quantidadeAvulsa(id, Number(variante.dataset.variante), opcao);
      $('[data-qtd]', variante).textContent = String(qtd);
      $<HTMLButtonElement>('[data-menos]', variante).disabled = qtd === 0;
      variante.toggleAttribute('data-ativa', qtd > 0);
    }
    item.toggleAttribute('data-no-pedido', linhas.some((l) => l.tipo === 'avulso' && l.item === id));
  }
  // Categoria fechada continua mostrando quantos itens dela já estão no pedido.
  for (const categoria of $$('[data-categoria]')) {
    const ids = new Set($$('[data-item]', categoria).map((i) => i.dataset.item!));
    const qtd = linhas.reduce((soma, l) => soma + (l.tipo === 'avulso' && ids.has(l.item) ? l.qtd : 0), 0);
    const selo = $('[data-categoria-conta]', categoria);
    selo.hidden = qtd === 0;
    selo.textContent = `${qtd} no pedido`;
  }
}

/* ---------- Pedido ---------- */

const listaLinhas = $<HTMLUListElement>('[data-linhas]');
const checkout = $<HTMLFormElement>('[data-checkout]');
const carrinho = $<HTMLAnchorElement>('[data-carrinho]');
const secaoPedido = $('#pedido');
let pedidoNaTela = false;

const escapar = (texto: string) => texto.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function atualizarPedido() {
  const conferido = linhas.length ? conferirPedido(linhas) : null;
  $('[data-vazio]').hidden = linhas.length > 0;
  $('[data-totais]').hidden = !conferido;

  listaLinhas.innerHTML = (conferido?.linhas ?? [])
    .map(
      (l, i) => `<li>
        <span class="linha__nome">${l.qtd}× ${escapar(l.descricao)}</span>
        <span class="linha__preco">${formatarReais(l.subtotal)}</span>
        ${l.detalhes.length ? `<span class="linha__detalhes">${l.detalhes.map(escapar).join('<br>')}</span>` : ''}
        <span class="linha__acoes">
          <span class="stepper">
            <button type="button" data-linha-menos="${i}" aria-label="Tirar 1">−</button>
            <output>${l.qtd}</output>
            <button type="button" data-linha-mais="${i}" aria-label="Adicionar 1">+</button>
          </span>
          <button type="button" class="linha__remover" data-linha-remover="${i}">Remover</button>
        </span>
      </li>`,
    )
    .join('');

  if (conferido) {
    const sinal = valorSinal(conferido.total);
    $('[data-total]').textContent = formatarReais(conferido.total);
    $('[data-sinal]').textContent = formatarReais(sinal);
    $('[data-restante]').textContent = formatarReais(conferido.total - sinal);
    const itens = linhas.reduce((soma, l) => soma + l.qtd, 0);
    $('[data-carrinho-qtd]').textContent = `${itens} ${itens === 1 ? 'item' : 'itens'}`;
    $('[data-carrinho-total]').textContent = formatarReais(conferido.total);
  }
  carrinho.hidden = !conferido || pedidoNaTela;
}

listaLinhas.addEventListener('click', (evento) => {
  const alvo = (evento.target as Element).closest<HTMLButtonElement>('button');
  if (!alvo) return;
  const { linhaMais, linhaMenos, linhaRemover } = alvo.dataset;
  const indice = Number(linhaMais ?? linhaMenos ?? linhaRemover);
  const linha = linhas[indice];
  if (!linha) return;
  if (linhaRemover !== undefined) linha.qtd = 0;
  else linha.qtd = Math.min(50, linha.qtd + (linhaMais !== undefined ? 1 : -1));
  if (linha.qtd <= 0) linhas.splice(indice, 1);
  salvar();
});

// A barra do carrinho some quando o próprio pedido está na tela.
new IntersectionObserver(([entrada]) => {
  pedidoNaTela = entrada.isIntersecting;
  atualizarPedido();
}).observe(secaoPedido);

function atualizar() {
  atualizarSteppers();
  atualizarPedido();
}

/* ---------- Prazos ---------- */

function aplicarPrazos() {
  const hoje = hojeSaoPaulo();
  const abertas = ocasioesAbertas(hoje);
  for (const radio of $$<HTMLInputElement>('input[name="ocasiao"]', checkout)) {
    const fechada = hoje > radio.dataset.prazo!;
    radio.disabled = fechada;
    if (fechada) {
      radio.checked = false;
      $('[data-prazo-texto]', radio.parentElement!).textContent = 'Encomendas encerradas';
    }
  }
  // Só uma aberta: já vem marcada.
  if (abertas.length === 1) $<HTMLInputElement>(`input[name="ocasiao"][value="${abertas[0].id}"]`, checkout).checked = true;

  const selo = $('[data-prazo]');
  if (!abertas.length) {
    selo.textContent = 'Encomendas encerradas';
    $('[data-pedido-aberto]').hidden = true;
    $('[data-encerrado]').hidden = false;
    montador.hidden = true;
    return;
  }
  const proxima = abertas[0];
  const dias = Math.round((Date.parse(proxima.prazo) - Date.parse(hoje)) / 86_400_000);
  const nome = proxima.id === 'natal' ? 'Natal' : 'Réveillon';
  selo.textContent =
    dias === 0 ? `Último dia para o ${nome}` : dias <= 3 ? `${nome}: faltam ${dias} ${dias === 1 ? 'dia' : 'dias'}` : 'Encomendas abertas';
}

/* ---------- Envio ---------- */

const texto = (nome: string) => String(new FormData(checkout).get(nome) ?? '').trim();

const regras: Record<string, () => string> = {
  itens: () => (linhas.length ? '' : 'Adicione um kit ou algum item do cardápio ao pedido.'),
  ocasiao: () => (texto('ocasiao') ? '' : 'Escolha a ceia: Natal ou Réveillon.'),
  horario: () => (texto('horario') ? '' : 'Escolha o horário de retirada.'),
  nome: () => (texto('nome').length >= 2 ? '' : 'Conte pra gente o seu nome.'),
  whatsapp: () => {
    const digitos = texto('whatsapp').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
    return /^\d{10,11}$/.test(digitos) ? '' : 'Informe o WhatsApp com DDD.';
  },
};

function validar(nome: string) {
  const erro = regras[nome]();
  $(`#ce-${nome}-erro`).textContent = erro;
  const campo = checkout.elements.namedItem(nome);
  if (campo instanceof HTMLElement) campo.setAttribute('aria-invalid', String(!!erro));
  return !erro;
}

checkout.addEventListener('change', (evento) => {
  const nome = (evento.target as HTMLInputElement).name;
  if (regras[nome]) validar(nome);
});

function codigoPedido() {
  const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const sorteio = crypto.getRandomValues(new Uint8Array(4));
  return 'KG-' + [...sorteio].map((n) => letras[n % letras.length]).join('');
}

checkout.addEventListener('submit', (evento) => {
  evento.preventDefault();
  const invalidos = Object.keys(regras).filter((nome) => !validar(nome));
  if (invalidos.length) {
    if (invalidos[0] === 'itens') {
      $('#ce-itens-erro').scrollIntoView({ block: 'center' });
      return;
    }
    const campo = checkout.elements.namedItem(invalidos[0]);
    (campo instanceof RadioNodeList ? (campo[0] as HTMLElement) : (campo as HTMLElement)).focus();
    return;
  }

  const conferido = conferirPedido(linhas);
  const ocasiao = CEIA.ocasioes.find((o) => o.id === texto('ocasiao'))!;
  if (!conferido) return;
  const codigo = codigoPedido();
  const sinal = valorSinal(conferido.total);

  fetch('/api/pedidos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...Object.fromEntries(parametros),
      codigo,
      ocasiao: ocasiao.id,
      horario: texto('horario'),
      nome: texto('nome'),
      whatsapp: texto('whatsapp'),
      observacoes: texto('observacoes'),
      empresa: texto('empresa'),
      itens: linhas,
      pagina: location.pathname,
    }),
    keepalive: true,
  }).catch(() => {});

  const mensagem = mensagemCeia({
    codigo,
    ocasiao: ocasiao.nome,
    retirada: `${diaMes(ocasiao.retirada)}, das ${texto('horario')}`,
    nome: texto('nome'),
    linhas: conferido.linhas.map((l) => ({ ...l, subtotal: formatarReais(l.subtotal) })),
    total: formatarReais(conferido.total),
    sinal: formatarReais(sinal),
    restante: formatarReais(conferido.total - sinal),
    observacoes: texto('observacoes'),
  });
  const link = whatsappLink('ceia', mensagem);

  rastrearWhatsapp('ceia', 'pedido');
  rastrearLead(conferido.total);
  window.open(link, '_blank', 'noopener');

  // Pedido enviado: limpa o carrinho e mostra o código.
  linhas = [];
  salvar();
  checkout.reset();
  aplicarPrazos();
  $('[data-codigo]').textContent = codigo;
  $('[data-sinal-enviado]').textContent = formatarReais(sinal);
  $<HTMLAnchorElement>('[data-reabrir]').href = link;
  $('[data-pedido-aberto]').hidden = true;
  const enviado = $('[data-pedido-enviado]');
  enviado.hidden = false;
  enviado.focus();
});

$('[data-novo-pedido]').addEventListener('click', () => {
  $('[data-pedido-enviado]').hidden = true;
  $('[data-pedido-aberto]').hidden = false;
  $('#kits').scrollIntoView();
});

/* ---------- Início ---------- */

aplicarPrazos();
atualizarMontador();
atualizar();
