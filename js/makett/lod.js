// Egyszerűbb változat készítése ugyanabból az építőkódból. t: csövek, gömbök élszáma, skip: ennél vékonyabb gally kimarad, box: élletörés nélkül, v: kövek finomsága, min: ennél kisebb alkatrész kimarad
import { DET } from './craft.js';
export function detail(t, skip, box, v, fn, min = 0) { Object.assign(DET, { t, skip, box, v, min }); const o = fn(); Object.assign(DET, { t: 1, skip: 0, box: false, v: 2, min: 0 }); return o; }
