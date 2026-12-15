// One observation is one categorical event, not an ordinal score.
export const SIGNS=Object.freeze({cheerful:'Весёлый',usual:'Как обычно',nervous:'Нервничает',slow:'Заторможен',speech:'Трудности с речью',hands:'Повторяющиеся движения рук'});
export const SIGN_IDS=Object.freeze(Object.keys(SIGNS));
export const signOK=id=>typeof id==='string'&&Object.hasOwn(SIGNS,id);
