/* 数据层 —— 配方与食材字典（M0 只用固定配方，M1 起扩展经济字段） */

export interface RecipeDef {
  id: string;
  name: string;
  fills: string[];
}

/** M0 固定配方：三文鱼黄瓜卷 */
export const M0_RECIPE: RecipeDef = {
  id: 'salmon-cuke',
  name: '三文鱼黄瓜卷',
  fills: ['salmon', 'cucumber'],
};

/** 每份卷的基础层：先铺海苔、再铺醋饭，之后按配方顺序铺夹心 */
export const BASE_LAYERS: string[] = ['nori', 'rice'];

/** 铺料槽顺序 = 基础层 + 配方夹心 */
export const SLOTS: string[] = [...BASE_LAYERS, ...M0_RECIPE.fills];

export const ING_NAME: Record<string, string> = {
  nori: '海苔',
  rice: '醋饭',
  salmon: '三文鱼',
  tuna: '金枪鱼',
  cucumber: '黄瓜',
  avocado: '牛油果',
  tamago: '玉子烧',
};
