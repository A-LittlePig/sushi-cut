/* 店铺累计点赞：完美匹配订单后按概率 +1，累计值存 localStorage（跨订单 / 刷新保留） */

/** 整单完美出餐后的点赞概率：菜品越多越难全完美，命中率补偿性上调 */
export function likeChance(itemCount: number): number {
  if (itemCount <= 1) return 0.10;
  if (itemCount === 2) return 0.15;
  if (itemCount === 3) return 0.20;
  return 0.30;
}
const STORAGE_KEY = 'sushi-cut.likes';

function loadLikes(): number {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const n = raw == null ? 0 : Number(raw);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

let likes = loadLikes();

function saveLikes(): void {
  try {
    localStorage.setItem(STORAGE_KEY, String(likes));
  } catch {
    /* 存储不可用时仅本次会话累计 */
  }
}

export function getLikes(): number {
  return likes;
}

/** 完美出餐后的点赞判定：命中概率则累计 +1 并落盘；rand 可注入便于测试 */
export function tryEarnLike(chance: number, rand: () => number = Math.random): boolean {
  if (rand() >= chance) return false;
  likes += 1;
  saveLikes();
  return true;
}
