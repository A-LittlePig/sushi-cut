/* SUSHI CUT — 食材 / 道具 sprite（字符网格，'.' 为透明）
   食材统一 16×16；颜色只引用 palette.js 的 PAL 代号，
   改调色板即可全局换肤，本文件不需要动。 */
import { mk } from './palette.js';

const SPRITES = {};

SPRITES.rice = mk([
"................",
"..KKKKKKKKKKKK..",
".KWWWWWWWWWWWWK.",
".KWwWWWWWWwWWWK.",
".KWWWWwWWWWWWWK.",
".KWWWWWWWwWWWWK.",
".KWwWWWWWWWWWWK.",
".KWWWWWwWWWWwWK.",
".KWWWWWWWWWWWWK.",
".KWWWWwWWwWWWWK.",
".KWWWWWWWWWWWWK.",
".KWwWWWWWWWWWWK.",
".KWWWWWWWWwWWWK.",
".KWWWWWWWWWWWWK.",
"..KKKKKKKKKKKK..",
"................"]);

SPRITES.salmon = mk([
"................",
"..KKKKKKKKKKKK..",
".KOOOOOOOOOOOOK.",
".KOOOwwOOOOOOOK.",
".KOOOwwwOOOOOOK.",
".KOOOOOwwOOOOOK.",
".KOOOOOOwwOOOOK.",
".KOOOOOOOwwOOOK.",
".KOOOOOOOOwwOOK.",
".KOOOOOOOOOwwOK.",
".KOOOOOOOOOOwwK.",
".KOOOOOOOOOOOOK.",
".KOOOOOOOOOOOOK.",
".KOOOOOOOOOOOOK.",
"..KKKKKKKKKKKK..",
"................"]);

SPRITES.tuna = mk([
"................",
"..KKKKKKKKKKKK..",
".KRRRRRRRRRRRRK.",
".KRRRRrRRRRRRRK.",
".KRrRRRRRRRrRRK.",
".KRRRRRRrRRRRRK.",
".KRrRRRRRRRRRRK.",
".KRRRRRRRRrRRRK.",
".KRRRRrRRRRRRRK.",
".KRRRRRRRRRRrRK.",
".KRrRRRRRRRRRRK.",
".KRRRRRRRrRRRRK.",
".KRRRRRRRRRRRRK.",
".KRRRRRRRRRRRRK.",
"..KKKKKKKKKKKK..",
"................"]);

SPRITES.cucumber = mk([
"................",
".....KKKKKK.....",
"...KKppppppKK...",
"..KppPPPPPPppK..",
"..KpPPPPPPPPpK..",
".KpPPPpPPPpPPpK.",
".KpPPPPpPPPPPpK.",
".KpPPPPPPpPPPpK.",
".KpPPPpPPPpPPpK.",
".KpPPPPPPpPPPpK.",
"..KpPPPPPPPPpK..",
"..KppPPPPPPppK..",
"...KKppppppKK...",
".....KKKKKK.....",
"................",
"................"]);

SPRITES.avocado = mk([
"................",
".....KKKKKK.....",
"...KKddddddKK...",
"..KddAAAAAAddK..",
"..KdAAAAAAAAAdK.",
".KdAAAAAAAAAAAdK",
".KdAAAAAMAAAAAdK",
".KdAAAAMMMAAAAdK",
".KdAAAAMMMAAAAdK",
".KdAAAAAMAAAAAdK",
".KdAAAAAAAAAAAdK",
"..KdAAAAAAAAAdK.",
"..KddAAAAAAddK..",
"...KKddddddKK...",
".....KKKKKK.....",
"................"]);

SPRITES.tamago = mk([
"................",
"..KKKKKKKKKKKK..",
".KYYYYYYYYYYYYK.",
".KYYYYYYYYYYYYK.",
".KyyyyyyyyyyyyK.",
".KYYYYYYYYYYYYK.",
".KYYYYYYYYYYYYK.",
".KyyyyyyyyyyyyK.",
".KYYYYYYYYYYYYK.",
".KYYYYYYYYYYYYK.",
".KyyyyyyyyyyyyK.",
".KYYYYYYYYYYYYK.",
".KYYYYYYYYYYYYK.",
".KYYYYYYYYYYYYK.",
"..KKKKKKKKKKKK..",
"................"]);

SPRITES.nori = mk([
"................",
"..KKKKKKKKKKKK..",
".KNNNNNNNNNNNNK.",
".KNNnNNNNNNNNNK.",
".KNNNNNNnNNNNNK.",
".KNNNNNNNNNNNNK.",
".KNNnNNNNNNNNNK.",
".KNNNNNNNNnNNNK.",
".KNNNNNNNNNNNNK.",
".KNNNNnNNNNNNNK.",
".KNNNNNNNNNNnNK.",
".KNNnNNNNNNNNNK.",
".KNNNNNNNNNNNNK.",
".KNNNNNNNNNNNNK.",
"..KKKKKKKKKKKK..",
"................"]);

/* 柳刃刀 32×12（侧视：左侧收尖，下缘亮刃线，右侧木柄） */
SPRITES.knife = mk([
"................................",
"................................",
"..KKKKKKKKKKKKKKKKKKKKKKK.......",
".KLLLLLLLLLLLLLLLLLLLLLD.KKKKKK.",
".KLLLLLLLLLLLLLLLLLLLLLDKBBBBBBK",
"..KWWWWWWWWWWWWWWWWWWWWDKbBBBBbK",
"...KKKKKKKKKKKKKKKKKKKKDKBBBBBBK",
".........................KKKKKK.",
"................................",
"................................",
"................................",
"................................"]);

export { SPRITES };
