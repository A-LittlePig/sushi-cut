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
  /** 顾客点的菜品（1..3 道；出餐时逐道自动匹配，可乱序提交） */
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

/** 每单菜品数及概率：60% 一道 / 30% 两道 / 10% 三道 */
const ORDER_SIZES: Array<[number, number]> = [[1, 0.6], [2, 0.3], [3, 0.1]];

function rollOrderSize(): number {
  const r = Math.random();
  let acc = 0;
  for (const [n, p] of ORDER_SIZES) { acc += p; if (r < acc) return n; }
  return 1;
}

/** 配方单 / 随机单同构：判分只认 Order，不关心来源 */
export function genOrder(): Order {
  const n = rollOrderSize();
  if (Math.random() < 0.7) {
    // 抽 n 个不重复配方（多菜品时菜名各不相同）
    const picks = [...RECIPES.keys()].sort(() => Math.random() - 0.5).slice(0, n);
    return {
      id: RECIPES[picks[0]].id,
      items: picks.map(i => ({ name: RECIPES[i].name, fills: [...RECIPES[i].fills] })),
    };
  }
  // 自由单：每道菜独立抽 1..3 种夹心
  const items = Array.from({ length: n }, () => {
    const pool = [...FILL_POOL].sort(() => Math.random() - 0.5);
    return { name: '自由订单', fills: pool.slice(0, 1 + Math.floor(Math.random() * 3)) };
  });
  return { id: `rand-${Date.now() % 100000}`, items };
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

/** 多重集合比对核心：全对 = 全额；否则按匹配率折价，每份多余再扣 */
function judgeFills(required: string[], contents: string[]): Judge {
  const need: Record<string, number> = {};
  required.forEach(f => { need[f] = (need[f] ?? 0) + 1; });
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
  const requiredCount = required.length;
  const extra = contents.length - matched;
  const perfect = matched === requiredCount && extra === 0;
  const money = perfect
    ? BASE_PRICE
    : Math.max(0, Math.round((BASE_PRICE * matched) / requiredCount) - extra * EXTRA_PENALTY);
  return { perfect, matched, missing: requiredCount - matched, extra, money, missingIds };
}

/** 单道菜品判分（出餐自动匹配的打分依据） */
export function judgeItem(item: OrderItem, contents: string[]): Judge {
  return judgeFills(item.fills, contents);
}

export interface Match {
  /** 命中 remaining 中的下标（并列时取列表序靠前者，对应订单卡上的菜品编号） */
  index: number;
  judge: Judge;
}

/** 出餐自动匹配：在未出餐菜品里给当前卷选最佳一道（在线贪心结算）
    perfect 优先 → matched 多优先 → extra 少优先 → 列表序靠前 */
export function matchItem(remaining: OrderItem[], contents: string[]): Match {
  let index = 0;
  let judge = judgeItem(remaining[0], contents);
  for (let i = 1; i < remaining.length; i++) {
    const j = judgeItem(remaining[i], contents);
    if (j.perfect && !judge.perfect ||
        j.perfect === judge.perfect && (j.matched > judge.matched ||
          j.matched === judge.matched && j.extra < judge.extra)) {
      index = i;
      judge = j;
    }
  }
  return { index, judge };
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

/** 顾客订单碎碎念模板：{0}/{1} 会被夹心食材名替换
    注意：纯风味文本，不得暗示任何游戏机制（如"多放点""放中间""卷紧""切薄"），
    否则会误导玩家多铺料/改排序——判分只看夹心多重集合（见 judgeItem）
    含 {1} 的模板只在订单有 ≥2 种夹心时才可能被选中（见 orderMurmur） */
const MURMURS: string[] = [
  // —— 双夹心（{0}+{1}，保证都在订单里）——
  '听说{0}配{1}是绝配？',
  '{0}和{1}，小孩子才做选择',
  '{0}加{1}，懂行的都这么点',
  '{0}配{1}，绝了，就它了',
  '{0}和{1}谁更好吃？都好吃！',
  '上次点{0}配{1}，一直念念不忘',
  '{0}遇上{1}，今天的快乐很简单',
  '{0}跟{1}是老搭档了，就像我和你',
  // —— 单夹心 / 通用 ——
  '今天就好想吃{0}呀…',
  '{0}要新鲜的哦',
  '上次那家的{0}太咸了',
  '看到{0}就走不动路了',
  '做梦都在吃{0}，笑醒了',
  '下班了，吃个{0}犒劳一下自己',
  '隔壁桌的{0}看着好香，我也想要',
  '小时候就最爱吃{0}了',
  '师傅的手艺一定很棒吧',
  '闻着就好香啊…',
  '快一点吧，肚子饿扁了',
  '这单是老熟客，别搞砸',
  '和朋友一起吃才香呢',
  '饿到前胸贴后背了…',
  '减肥？吃完这顿再说吧',
  '工资到账，今天必须吃顿好的',
  '赶时间，吃完还要去接娃',
  '加班好累，就馋这一口',
  '今天心情好，吃点好的',
  '今天心情不太好，吃点好的',
  '体育课跑完步，饿晕了',
  '考试全对，这是奖励自己的',
  '第一次来，闻着就很好吃',
  '其实我就是路过，被香味勾进来的',
  '午休就半小时，拜托拜托',
  '带小朋友来的，他看图画选的',
  '天气这么热，就想吃口清爽的',
  '天气这么冷，来点热乎的…有热的吗',
  '外卖刷了半小时，还是决定来店里',
  '这单是请客的，务必让我有面子',
  '打包也要好看一点哦，要拍照的',
  '刚下夜班，这一口就是续命的',
  '谁说深夜不能吃寿司，我偏要吃',
];

/** 按订单生成一条碎碎念；rnd 注入以便同一订单结果稳定
    单夹心订单只从不含 {1} 的模板里抽，避免提到订单里没有的食材误导玩家 */
export function orderMurmur(order: Order, rnd: () => number): string {
  const fills = orderFills(order);
  const names = fills.map(f => ING_NAME[f] ?? f);
  const pool = names.length >= 2 ? MURMURS : MURMURS.filter(t => !t.includes('{1}'));
  const tpl = pool[Math.floor(rnd() * pool.length) % pool.length];
  return tpl.replace('{0}', names[0] ?? '寿司').replace('{1}', names[1] ?? '');
}
