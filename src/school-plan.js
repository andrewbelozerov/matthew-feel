// Fixed, read-only planning snapshot. Source: raspison-school 75fd3d299eb5527037dc650ec050765a662a7a1c.
// Never creates attendance or historical records.
import {validDate} from './observations.js';
const FIRST='2026-09-15',LAST='2027-06-15';
const vacations=[['2026-12-30','2027-01-14'],['2027-03-08','2027-03-14'],['2027-06-16','2027-09-14']];
const holidays=new Set(['2026-10-14','2026-11-23','2027-01-01','2027-01-02','2027-01-07','2027-01-19','2027-03-03','2027-03-08','2027-04-09','2027-04-30','2027-05-01','2027-05-02','2027-05-03','2027-05-09','2027-05-12','2027-05-17','2027-05-26','2027-08-28']);
const events=new Set(['2026-12-18','2026-12-19','2026-12-20']);
const off=kind=>({kind,startMinute:null,endMinute:null});
export function plannedSchoolDay(date){
 if(!validDate(date))return null;
 if(vacations.some(([a,b])=>a<=date&&date<=b))return off('vacation');
 if(date<FIRST||date>LAST)return null;
 if(events.has(date))return off('event');
 if(holidays.has(date))return off('holiday');
 const day=new Date(date+'T12:00:00Z').getUTCDay();
 if(day===0||day===6)return off('weekend');
 // Published base: Monday slots 1–5; Tuesday–Friday slots 0–5.
 return {kind:'school',startMinute:day===1?14*60:13*60+5,endMinute:17*60+45};
}
export const schoolContext=date=>plannedSchoolDay(date);
