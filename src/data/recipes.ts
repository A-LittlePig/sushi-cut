/* 数据层 —— 食材字典 / 订单 / 计价（配方只是订单的一种来源，玩家可以自由铺料做错） */

export interface RecipeDef {
  id: string;
  name: string;
  fills: string[];
}

/** M0 配方：三文鱼黄瓜卷 */
export const M0_RECIPE: RecipeDef = {
  id: 'salmon-cuke',
  name: '三文鱼黄瓜卷',
  fills: ['salmon', 'cucumber'],
};

/** 经典配方列表：夹心池内可做的知名寿司卷（订单按此随机抽取） */
export const RECIPES: RecipeDef[] = [
  M0_RECIPE,                                                       // 三文鱼黄瓜卷
  { id: 'tekka',          name: '铁火卷',                 fills: ['tuna'] },
  { id: 'kappa',          name: '河童卷',                 fills: ['cucumber'] },
  { id: 'tamago-roll',    name: '玉子烧卷',               fills: ['tamago'] },
  { id: 'salmon-avo',     name: '三文鱼牛油果卷',         fills: ['salmon', 'avocado'] },
  { id: 'tuna-cuke',      name: '金枪鱼黄瓜卷',           fills: ['tuna', 'cucumber'] },
  { id: 'salmon-avo-cuke', name: '三文鱼牛油果黄瓜卷',    fills: ['salmon', 'avocado', 'cucumber'] },
];

/** 结构性材料：卷成型必须有，但不参与夹心计价 */
export const BASE_REQUIRED: string[] = ['nori', 'rice'];

/** 可自由取用的夹心池（随机点单从这里抽） */
export const FILL_POOL: string[] = ['salmon', 'tuna', 'cucumber', 'avocado', 'tamago'];

/** 食材架上的全部槽位（铺料可选的完整范围） */
export const RACK: string[] = [...BASE_REQUIRED, ...FILL_POOL];

/** 夹心层数上限（保护卷体美术不溢出） */
export const MAX_FILLS = 6;

/** 计价：完美匹配全额，按夹心匹配率打折，多余夹心扣钱 */
export const BASE_PRICE = 1000;
export const EXTRA_PENALTY = 150;

/** 单道菜品：配方菜（有名）或自由搭配（'自由订单'） */
export interface OrderItem {
  name: string;
  /** 该菜品要求的夹心（多重集合，不重复） */
  fills: string[];
}

export interface Order {
  id: string;
  /** 顾客点的菜品（当前每单 1 道；结构上已支持一名顾客点多种） */
  items: OrderItem[];
}

/** 订单标题：多道菜时用「、」连接 */
export function orderTitle(order: Order): string {
  return order.items.map(i => i.name).join('、');
}

/** 订单的全部夹心（判分 / 碎碎念用） */
function orderFills(order: Order): string[] {
  return order.items.flatMap(i => i.fills);
}

/** 配方单 / 随机单同构：判分只认 Order，不关心来源 */
export function genOrder(): Order {
  // 70% 抽配方（等概率），30% 自由点单
  if (Math.random() < 0.7) {
    const r = RECIPES[Math.floor(Math.random() * RECIPES.length)];
    return { id: r.id, items: [{ name: r.name, fills: [...r.fills] }] };
  }
  const pool = [...FILL_POOL].sort(() => Math.random() - 0.5);
  const picks = pool.slice(0, 1 + Math.floor(Math.random() * 3));
  return { id: `rand-${Date.now() % 100000}`, items: [{ name: '自由订单', fills: picks }] };
}

/** 实际铺层 → 参与计价/成卷外观的夹心序列（结构性材料不计入，重复铺也不计入） */
export function contentFills(layers: string[]): string[] {
  return layers.filter(id => !BASE_REQUIRED.includes(id));
}

export interface Judge {
  perfect: boolean;
  /** 命中的夹心份数 */
  matched: number;
  /** 缺少的份数 */
  missing: number;
  /** 多余的份数 */
  extra: number;
  money: number;
  /** 食材 id → 还差几份（HUD 提示用） */
  missingIds: Record<string, number>;
}

/** 夹心多重集合比对：全对 = 全额；否则按匹配率折价，每份多余再扣 */
export function judgeOrder(order: Order, contents: string[]): Judge {
  const fills = orderFills(order);
  const need: Record<string, number> = {};
  fills.forEach(f => { need[f] = (need[f] ?? 0) + 1; });
  const got: Record<string, number> = {};
  contents.forEach(f => { got[f] = (got[f] ?? 0) + 1; });

  const ids = new Set([...Object.keys(need), ...Object.keys(got)]);
  let matched = 0;
  const missingIds: Record<string, number> = {};
  for (const id of ids) {
    const n = need[id] ?? 0, h = got[id] ?? 0;
    matched += Math.min(n, h);
    if (n > h) missingIds[id] = n - h;
  }
  const required = fills.length;
  const extra = contents.length - matched;
  const perfect = matched === required && extra === 0;
  const money = perfect
    ? BASE_PRICE
    : Math.max(0, Math.round((BASE_PRICE * matched) / required) - extra * EXTRA_PENALTY);
  return { perfect, matched, missing: required - matched, extra, money, missingIds };
}

export const ING_NAME: Record<string, string> = {
  nori: '海苔',
  rice: '醋饭',
  salmon: '三文鱼',
  tuna: '金枪鱼',
  cucumber: '黄瓜',
  avocado: '牛油果',
  tamago: '玉子烧',
};

/** 顾客订单碎碎念模板：{0}/{1} 会被夹心食材名替换 */
const MURMURS: string[] = [
  '今天就好想吃{0}呀…',
  '{0}要新鲜的哦',
  '听说{0}配{1}是绝配？',
  '上次那家的{0}太咸了',
  '{0}多放点也没关系哦',
  '师傅，卷要卷紧一点呀',
  '切薄一点比较好入口…',
  '快一点吧，肚子饿扁了',
  '这单是老熟客，别搞砸',
  '{0}要卷在正中间才行',
];

/** 按订单生成一条碎碎念；rnd 注入以便同一订单结果稳定 */
export function orderMurmur(order: Order, rnd: () => number): string {
  const tpl = MURMURS[Math.floor(rnd() * MURMURS.length) % MURMURS.length];
  const fills = orderFills(order);
  const names = fills.map(f => ING_NAME[f] ?? f);
  const spare = FILL_POOL.filter(f => !fills.includes(f));
  const second = names[1]
    ?? ING_NAME[spare[Math.floor(rnd() * spare.length)] ?? 'tamago']
    ?? '玉子烧';
  return tpl.replace('{0}', names[0] ?? '寿司').replace('{1}', second);
}
