// Private, profile-local comment templates. Never part of an exchange packet.
export const DEFAULT_PRESETS=Object.freeze(['После школы','Во время уроков','Во время разговора']);
export const PRESET_LIMIT=8;
export const PRESET_LENGTH=100;
export function appendPreset(list,text){
 const value=text.trim();
 if(!value||value.length>PRESET_LENGTH||/[\u0000-\u001f\u007f-\u009f\p{Cs}\u202a-\u202e\u2066-\u2069]/u.test(value))throw Error('Invalid preset');
 if(list.includes(value))return list;
 if(list.length>=PRESET_LIMIT)throw Error('Preset limit');
 return [...list,value];
}
