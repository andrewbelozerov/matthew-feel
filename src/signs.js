// Observable, independent characteristics; no aggregate or diagnostic score.
export const SIGNS=Object.freeze({usual:'Как обычно',cheerful:'Весёлый',nervous:'Нервничает',slow:'Заторможен',speech:'Трудности с речью',hands:'Повторяющиеся движения рук'});
export const SIGN_IDS=Object.freeze(Object.keys(SIGNS));
export const LEVELS=Object.freeze({1:'Слабо',2:'Умеренно',3:'Сильно'});
const entryOK=e=>Array.isArray(e)&&e.length===2&&SIGN_IDS.includes(e[0])&&(e[0]==='usual'?e[1]===null:[1,2,3].includes(e[1]));
export const signsOK=a=>Array.isArray(a)&&a.length>0&&a.every(entryOK)&&new Set(a.map(e=>e[0])).size===a.length&&(!a.some(e=>e[0]==='usual')||a.length===1);
export const canonicalSigns=a=>SIGN_IDS.flatMap(id=>a.filter(e=>e[0]===id).map(e=>[...e]));
export function toggleSign(before,id,level){
 if(!entryOK([id,level])||!(before.length===0||signsOK(before)))throw Error('Invalid sign');
 const current=before.find(e=>e[0]===id);
 if(current&&current[1]===level)return before.filter(e=>e[0]!==id);
 if(id==='usual')return [['usual',null]];
 return canonicalSigns([...before.filter(e=>e[0]!==id&&e[0]!=='usual'),[id,level]]);
}
export const signLabel=([id,level])=>SIGNS[id]+(level===null?'':' · '+LEVELS[level].toLowerCase());
