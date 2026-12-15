/**
 * Cardápio da Ceia de Encontros (Natal & Réveillon 2026).
 * Fonte única: a página, o carrinho (src/scripts/ceia.ts) e o Worker (worker/pedidos.ts) usam este arquivo.
 * O Worker recalcula o total daqui, então mudar um preço aqui muda em todo lugar.
 */

export interface Variante {
  rotulo: string;
  preco: number; // em reais
}

export interface Item {
  id: string;
  nome: string;
  desc?: string;
  variantes: Variante[];
  /** ✦ Premium: no kit, no máximo 1 por categoria. */
  premium?: boolean;
  veg?: boolean;
  /** Escolha obrigatória do cliente (ex.: marinada do chester). */
  opcoes?: { rotulo: string; valores: string[] };
}

export interface Grupo {
  id: string;
  titulo: string;
  /** Quantas preparações deste grupo entram em cada kit. 0 ou ausente = fora do kit. */
  noKit?: number;
  /** Nome no singular/plural usado no montador do kit. */
  rotuloKit?: string;
  nota?: string;
  itens: Item[];
}

export interface Secao {
  id: string;
  titulo: string;
  subtitulo: string;
  grupos: Grupo[];
}

export interface Kit {
  id: string;
  nome: string;
  preco: number;
  serve: string;
  porPessoa: string;
  cortesia: string;
  /** Aviso que aparece no cartão, no montador, no pedido e na mensagem do WhatsApp. */
  aviso?: string;
}

export const CEIA = {
  campanha: 'ceia-2026',
  sinal: 0.5,
  // Último dia para encomendar (inclusive, horário de São Paulo) e dia da retirada.
  ocasioes: [
    { id: 'natal', nome: 'Ceia de Natal', prazo: '2026-12-21', retirada: '2026-12-24' },
    { id: 'reveillon', nome: 'Ceia de Réveillon', prazo: '2026-12-28', retirada: '2026-12-31' },
  ],
  horarios: ['9h às 10h', '10h às 11h', '11h às 12h', '12h às 13h', '13h às 14h', '14h às 15h', '15h às 16h'],
} as const;

export type OcasiaoId = (typeof CEIA.ocasioes)[number]['id'];

export const KITS: Kit[] = [
  { id: 'encontros', nome: 'Kit Encontros', preco: 348, serve: 'Serve 2 pessoas', porPessoa: 'R$ 174 por pessoa', cortesia: 'Um brinde ao encontro', aviso: 'A comida vai fatiada e porcionada, não em peça inteira.' },
  { id: 'travessias', nome: 'Kit Travessias', preco: 984, serve: 'Serve 5 a 6 pessoas', porPessoa: 'R$ 164 a 197 por pessoa', cortesia: 'O pão que se partilha' },
  { id: 'ancestral', nome: 'Kit Ancestral', preco: 1848, serve: 'Serve 10 a 12 pessoas', porPessoa: 'R$ 154 a 185 por pessoa', cortesia: 'Herança de Vó' },
];

/** No kit, cada proteína vendida crua ou assada pede o preparo. O preço do kit não muda. */
export const PREPAROS = [
  { valor: 'Assado', rotulo: 'Assada, pronta para servir' },
  { valor: 'Cru', rotulo: 'Crua e marinada, para assar em casa' },
] as const;

/** Item que sai cru ou assado (as proteínas por peça). */
export const temPreparo = (item: Item) => item.variantes.some((v) => v.rotulo === 'Cru');
/** Chave do preparo dentro de `opcoes` da linha do kit. */
export const chavePreparo = (id: string) => `preparo:${id}`;

const MARINADAS = ['Chermoula · África', 'Ásia', 'Brasil · Tia Cris', 'da Chef', 'da Vó Edith'];
const SABORES_MANTEIGA = ['Camarão defumado', 'Alho da vó Edith', 'Chermoula', 'Missô e gergelim', 'Especiarias da chef'];

const meioQuilo = (meio: number, quilo: number): Variante[] => [
  { rotulo: '500 g', preco: meio },
  { rotulo: '1 kg', preco: quilo },
];
const peca = (cru: number, assado: number): Variante[] => [
  { rotulo: 'Cru', preco: cru },
  { rotulo: 'Assado', preco: assado },
];
const unico = (preco: number): Variante[] => [{ rotulo: 'Unidade', preco }];

export const SECOES: Secao[] = [
  {
    id: 'proteinas',
    titulo: 'Proteínas & Assados',
    subtitulo: 'Cru para assar em casa ou assado, pronto para servir. Preço por peça.',
    grupos: [
      {
        id: 'proteinas',
        titulo: 'Proteínas',
        noKit: 2,
        rotuloKit: 'proteínas',
        itens: [
          { id: 'pernil', nome: 'Pernil com Marinada Brasil', desc: 'receita da tia Cris · 2 kg', variantes: peca(249, 279) },
          {
            id: 'chester',
            nome: 'Chester de Festa',
            desc: '3,5 a 4 kg, na marinada da sua escolha',
            variantes: peca(489, 539),
            opcoes: { rotulo: 'Marinada', valores: MARINADAS },
          },
          { id: 'frango', nome: 'Frango de Festa', desc: '3 kg', variantes: peca(149, 169) },
          { id: 'rocambole-suino', nome: 'Rocambole Suíno Tropical', desc: 'farofa de bacon e abacaxi · 1 a 1,2 kg', variantes: peca(149, 169) },
          { id: 'rocambole-frango', nome: 'Rocambole de Frango', desc: 'provolone, calabresa e azeitonas · 1 a 1,2 kg', variantes: peca(159, 179) },
          { id: 'rocambole-carne', nome: 'Rocambole de Carne à Caprese', desc: 'panko, queijo e tomates tostados · 1 a 1,2 kg', variantes: peca(219, 249) },
          { id: 'salmao', nome: 'Salmão na Manteiga de Camarão Defumado', desc: '1,2 kg', variantes: peca(419, 459), premium: true },
          { id: 'gravlax', nome: 'Gravlax de Salmão', variantes: meioQuilo(231, 420), premium: true },
        ],
      },
    ],
  },
  {
    id: 'acompanhamentos',
    titulo: 'Farofas, Arrozes & Especiais',
    subtitulo: 'Preços para 500 g e 1 kg.',
    grupos: [
      {
        id: 'farofas',
        titulo: 'Farofas',
        noKit: 1,
        rotuloKit: 'farofa',
        itens: [
          { id: 'farofa-tia-cris', nome: 'Farofa da Tia Cris', desc: 'a receita de família, com frutas e bacon', variantes: meioQuilo(71, 129) },
          { id: 'farofa-banana', nome: 'Farofa de Banana-da-Terra', variantes: meioQuilo(49, 89) },
          { id: 'farofa-cebola', nome: 'Farofa de Cebola Crocante', variantes: meioQuilo(44, 79) },
        ],
      },
      {
        id: 'arrozes',
        titulo: 'Arrozes festivos',
        noKit: 1,
        rotuloKit: 'arroz festivo',
        itens: [
          { id: 'arroz-brasil', nome: 'Arroz Brasil', desc: 'castanha-do-pará, coco, milho e ervilha', variantes: meioQuilo(49, 89) },
          { id: 'arroz-arabe', nome: 'Arroz Árabe', desc: 'lentilhas e cebolas tostadas', variantes: meioQuilo(51, 92) },
        ],
      },
      {
        id: 'especiais',
        titulo: 'Pratos especiais',
        noKit: 2,
        rotuloKit: 'pratos especiais',
        itens: [
          { id: 'lasanha', nome: 'Lasanha de Carne-Seca', desc: 'béchamel de abóbora', variantes: meioQuilo(80, 144) },
          { id: 'cuscuz', nome: 'Cuscuz Paulista Tradicional', variantes: meioQuilo(55, 99) },
          { id: 'cuscuz-camarao', nome: 'Cuscuz Paulista de Camarão', variantes: meioQuilo(93, 169), premium: true },
          { id: 'bacalhoada', nome: 'Bacalhoada Tradicional', variantes: meioQuilo(146, 264), premium: true },
          { id: 'cogumelhoada', nome: 'Cogumelhoada', variantes: meioQuilo(96, 174), veg: true },
          { id: 'quibe-berinjela', nome: 'Quibe Assado de Berinjela', variantes: meioQuilo(55, 99), veg: true },
          { id: 'quibe-carne', nome: 'Quibe Assado de Carne', variantes: meioQuilo(82, 149) },
        ],
      },
    ],
  },
  {
    id: 'frios-sobremesas',
    titulo: 'Frios, Sobremesas & Molhos',
    subtitulo: 'Preços para 500 g e 1 kg. Molhos: 250 g e 500 g.',
    grupos: [
      {
        id: 'frios',
        titulo: 'Saladas & acompanhamentos frios',
        noKit: 1,
        rotuloKit: 'acompanhamento frio',
        itens: [
          { id: 'maionese', nome: 'Maionese Tradicional', variantes: meioQuilo(44, 79) },
          { id: 'salpicao', nome: 'Salpicão da Chef', variantes: meioQuilo(83, 150) },
          { id: 'tabule', nome: 'Tabule', variantes: meioQuilo(49, 89), veg: true },
        ],
      },
      {
        id: 'sobremesas',
        titulo: 'Sobremesas',
        noKit: 1,
        rotuloKit: 'sobremesa',
        itens: [
          { id: 'cocada', nome: 'Cocada Cremosa', variantes: meioQuilo(66, 120) },
          { id: 'manjar', nome: 'Manjar de Coco', variantes: meioQuilo(77, 140) },
          { id: 'cheesecake-tamarindo', nome: 'Cheesecake de Tamarindo', variantes: meioQuilo(104, 189) },
          { id: 'cheesecake-vermelhas', nome: 'Cheesecake de Frutas Vermelhas', variantes: meioQuilo(110, 199) },
          { id: 'cheesecake-amarelas', nome: 'Cheesecake de Frutas Amarelas', variantes: meioQuilo(104, 189) },
          { id: 'pudim', nome: 'Pudim', variantes: meioQuilo(83, 150) },
        ],
      },
      {
        id: 'molhos',
        titulo: 'Molhos artesanais',
        noKit: 1,
        rotuloKit: 'molho artesanal',
        itens: [
          { id: 'molho-madeira', nome: 'Molho Madeira', variantes: [{ rotulo: '250 g', preco: 39 }, { rotulo: '500 g', preco: 78 }] },
          { id: 'molho-vinho', nome: 'Molho de Vinho Tinto', variantes: [{ rotulo: '250 g', preco: 45 }, { rotulo: '500 g', preco: 90 }] },
          { id: 'molho-abacaxi', nome: 'Molho de Abacaxi Picante com Missô', variantes: [{ rotulo: '250 g', preco: 35 }, { rotulo: '500 g', preco: 70 }] },
        ],
      },
    ],
  },
  {
    id: 'panetones',
    titulo: 'Panetones Artesanais',
    subtitulo: 'Doces e salgados, feitos na casa. Perfeitos para presentear, ou para o café da manhã do dia 25.',
    grupos: [
      {
        id: 'chocotones',
        titulo: 'Mini chocotones recheados · 250 g',
        itens: [
          { id: 'chocotone-brigadeiro', nome: 'Brigadeiro ao Leite', variantes: unico(53) },
          { id: 'chocotone-meio-amargo', nome: 'Brigadeiro Meio Amargo', variantes: unico(53) },
          { id: 'chocotone-doce-de-leite', nome: 'Doce de Leite com Nozes', variantes: unico(58) },
          { id: 'chocotone-ninho', nome: 'Ninho com Nutella', variantes: unico(58) },
          { id: 'chocotone-pistache', nome: 'Pistache', variantes: unico(58) },
        ],
      },
      {
        id: 'panetones-salgados',
        titulo: 'Panetones salgados · 750 g',
        itens: [
          { id: 'panetone-marguerita', nome: 'Marguerita', variantes: unico(98) },
          { id: 'panetone-calabresa', nome: 'Calabresa com Queijo', variantes: unico(98) },
          { id: 'panetone-trufado', nome: 'Trufado com Catupiry', variantes: unico(116) },
        ],
      },
    ],
  },
  {
    id: 'em-casa',
    titulo: 'Para Preparar em Casa',
    subtitulo: 'Você prepara. A gente tempera. As proteínas também saem cruas, marinadas e prontas para o seu forno.',
    grupos: [
      {
        id: 'marinadas',
        titulo: 'Marinadas sem fronteiras · 400 g e 800 g',
        nota: 'O pote de 800 g sai mais em conta por grama.',
        itens: [
          { id: 'marinada-chermoula', nome: 'Marinada Chermoula · África', variantes: [{ rotulo: '400 g', preco: 39 }, { rotulo: '800 g', preco: 69 }] },
          { id: 'marinada-asia', nome: 'Marinada Ásia', desc: 'missô, gergelim e shoyu', variantes: [{ rotulo: '400 g', preco: 39 }, { rotulo: '800 g', preco: 69 }] },
          { id: 'marinada-brasil', nome: 'Marinada Brasil · Tia Cris', variantes: [{ rotulo: '400 g', preco: 35 }, { rotulo: '800 g', preco: 63 }] },
          { id: 'marinada-chef', nome: 'Marinada da Chef', variantes: [{ rotulo: '400 g', preco: 35 }, { rotulo: '800 g', preco: 63 }] },
          { id: 'marinada-vo-edith', nome: 'Marinada da Vó Edith', variantes: [{ rotulo: '400 g', preco: 39 }, { rotulo: '800 g', preco: 69 }] },
        ],
      },
      {
        id: 'manteigas',
        titulo: 'Manteigas sem fronteiras',
        itens: [
          {
            id: 'manteiga',
            nome: 'Manteiga artesanal',
            desc: '5 sabores à escolha',
            variantes: [{ rotulo: '100 g', preco: 25 }, { rotulo: '200 g', preco: 40 }],
            opcoes: { rotulo: 'Sabor', valores: SABORES_MANTEIGA },
          },
          { id: 'manteiga-degustacao', nome: 'Kit Degustação', desc: '3 manteigas de 100 g (diga os sabores nas observações)', variantes: unico(70) },
          { id: 'manteiga-colecao', nome: 'Coleção Completa', desc: 'os 5 sabores, 100 g cada', variantes: unico(110) },
        ],
      },
    ],
  },
];

const GRUPOS = SECOES.flatMap((s) => s.grupos);
export const GRUPOS_KIT = GRUPOS.filter((g) => (g.noKit ?? 0) > 0);
export const PREPARACOES_KIT = GRUPOS_KIT.reduce((soma, g) => soma + (g.noKit ?? 0), 0);

const ITENS = new Map(GRUPOS.flatMap((g) => g.itens.map((item) => [item.id, { item, grupo: g }] as const)));
const KITS_POR_ID = new Map(KITS.map((k) => [k.id, k]));

/* ---------- Pedido: formato enviado pelo site e conferido no Worker ---------- */

export interface LinhaKit {
  tipo: 'kit';
  kit: string;
  qtd: number;
  /** Ids das preparações escolhidas, uma por vaga. */
  escolhas: string[];
  /** Opção de item escolhido (ex.: { chester: 'Ásia' }). */
  opcoes?: Record<string, string>;
}

export interface LinhaAvulso {
  tipo: 'avulso';
  item: string;
  variante: number;
  qtd: number;
  opcao?: string;
}

export type Linha = LinhaKit | LinhaAvulso;

export interface LinhaConferida {
  descricao: string;
  detalhes: string[];
  qtd: number;
  unitario: number;
  subtotal: number;
}

/** Por que um kit está incompleto ou inválido. Vazio = kit válido. */
export function problemasDoKit(escolhas: string[], opcoes: Record<string, string> = {}): string[] {
  const problemas: string[] = [];
  for (const grupo of GRUPOS_KIT) {
    const doGrupo = escolhas.filter((id) => ITENS.get(id)?.grupo.id === grupo.id);
    if (doGrupo.length !== grupo.noKit) problemas.push(`Escolha ${grupo.noKit} ${grupo.rotuloKit}.`);
    if (new Set(doGrupo).size !== doGrupo.length) problemas.push(`Não repita ${grupo.rotuloKit}.`);
    const premium = doGrupo.filter((id) => ITENS.get(id)?.item.premium).length;
    if (premium > 1) problemas.push(`No máximo 1 premium em ${grupo.rotuloKit}.`);
  }
  if (escolhas.some((id) => !ITENS.get(id)?.grupo.noKit)) problemas.push('Preparação que não entra no kit.');
  for (const id of escolhas) {
    const item = ITENS.get(id)?.item;
    if (item && temPreparo(item) && !PREPAROS.some((p) => p.valor === opcoes[chavePreparo(id)])) {
      problemas.push(`Escolha se o ${item.nome} vai assado ou cru.`);
    }
    if (item?.opcoes && !item.opcoes.valores.includes(opcoes[id] ?? '')) {
      problemas.push(`Escolha a ${item.opcoes.rotulo.toLowerCase()} do ${item.nome}.`);
    }
  }
  return problemas;
}

/** Confere cada linha contra o cardápio e devolve descrição e preço. Null se alguma linha for inválida. */
export function conferirPedido(linhas: Linha[]): { linhas: LinhaConferida[]; total: number } | null {
  if (!Array.isArray(linhas) || linhas.length === 0 || linhas.length > 60) return null;
  const conferidas: LinhaConferida[] = [];

  for (const linha of linhas) {
    const qtd = Math.floor(Number(linha?.qtd));
    if (!(qtd >= 1 && qtd <= 50)) return null;

    if (linha.tipo === 'kit') {
      const kit = KITS_POR_ID.get(linha.kit);
      if (!kit || !Array.isArray(linha.escolhas) || problemasDoKit(linha.escolhas, linha.opcoes).length) return null;
      const detalhes = GRUPOS_KIT.map((grupo) => {
        const nomes = linha.escolhas
          .filter((id) => ITENS.get(id)!.grupo.id === grupo.id)
          .map((id) => nomeComOpcao(id, linha.opcoes));
        return `${maiuscula(grupo.rotuloKit!)}: ${nomes.join(', ')}`;
      });
      if (kit.aviso) detalhes.push(`Atenção: ${kit.aviso}`);
      conferidas.push({ descricao: `${kit.nome} (${kit.serve.toLowerCase()})`, detalhes, qtd, unitario: kit.preco, subtotal: kit.preco * qtd });
    } else if (linha.tipo === 'avulso') {
      const achado = ITENS.get(linha.item);
      const variante = achado?.item.variantes[Number(linha.variante)];
      if (!achado || !variante) return null;
      const { item } = achado;
      if (item.opcoes && !item.opcoes.valores.includes(linha.opcao ?? '')) return null;
      const partes = [item.variantes.length > 1 ? variante.rotulo.toLowerCase() : '', item.opcoes ? `${item.opcoes.rotulo.toLowerCase()} ${linha.opcao}` : '']
        .filter(Boolean)
        .join(', ');
      conferidas.push({
        descricao: `${nomeAvulso(achado.grupo, item)}${partes ? ` (${partes})` : ''}`,
        detalhes: [],
        qtd,
        unitario: variante.preco,
        subtotal: variante.preco * qtd,
      });
    } else {
      return null;
    }
  }

  return { linhas: conferidas, total: conferidas.reduce((soma, l) => soma + l.subtotal, 0) };
}

/** Panetones têm nome curto no cardápio ("Pistache"): no pedido, vai com o tipo na frente. */
function nomeAvulso(grupo: Grupo, item: Item) {
  if (grupo.id === 'chocotones') return `Mini chocotone ${item.nome}`;
  if (grupo.id === 'panetones-salgados') return `Panetone ${item.nome}`;
  return item.nome;
}

/** Nome da preparação no kit, com preparo e opção: "Chester de Festa (cru, marinada Ásia)". */
export function nomeComOpcao(id: string, opcoes: Record<string, string> = {}) {
  const item = ITENS.get(id)?.item;
  if (!item) return id;
  const partes = [
    temPreparo(item) ? opcoes[chavePreparo(id)]?.toLowerCase() : '',
    item.opcoes && opcoes[id] ? `${item.opcoes.rotulo.toLowerCase()} ${opcoes[id]}` : '',
  ].filter(Boolean);
  return partes.length ? `${item.nome} (${partes.join(', ')})` : item.nome;
}

export const buscarItem = (id: string) => ITENS.get(id);
export const buscarKit = (id: string) => KITS_POR_ID.get(id);

const maiuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

/* ---------- Datas e valores ---------- */

/** AAAA-MM-DD de hoje em São Paulo, no navegador ou no Worker. */
export function hojeSaoPaulo(agora = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(agora);
}

export const ocasioesAbertas = (hoje = hojeSaoPaulo()) => CEIA.ocasioes.filter((o) => hoje <= o.prazo);

/** 2026-12-24 → 24/12 */
export const diaMes = (data: string) => data.slice(8, 10) + '/' + data.slice(5, 7);

const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 0, maximumFractionDigits: 2 });
const reaisCentavos = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 });

/** R$ 984, ou R$ 760,50 quando há centavos. */
export const formatarReais = (valor: number) =>
  (Number.isInteger(valor) ? reais : reaisCentavos).format(valor).replace(/ /g, ' ');

export const valorSinal = (total: number) => Math.round(total * CEIA.sinal * 100) / 100;
