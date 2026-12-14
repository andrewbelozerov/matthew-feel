export const roleLabel=role=>role==='child'?'Ребёнок':'Взрослый';
export const profileRoleOK=role=>role==='child'||role==='adult';
export function maySaveProfile(old,next,empty){
 if(!profileRoleOK(next?.role))return false;
 if(!old)return true;
 return old.id===next.id && (old.role===next.role || empty===true);
}
