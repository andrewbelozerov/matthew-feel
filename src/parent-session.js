// Adult-only serial coordinator. Child REG05 remains on its own original path.
import {blank,observation,hasContent,parseLocal,localTime,adultRepo,NOTE_LIMIT} from './observations.js';
import {toggleSign} from './signs.js';
export class AdultSession {
  constructor(profile,{repo=adultRepo,now=()=>Date.now(),clock=()=>performance.now(),offset=()=>-new Date().getTimezoneOffset()||0,id=()=>crypto.randomUUID(),notify=()=>{}}={}) {
    this.profile=profile;this.repo=repo;this.now=now;this.clock=clock;this.offset=offset;this.id=id;this.notify=notify;
    this.row=null;this.deadline=0;this.queue=Promise.resolve();this.pending=0;this.errors=[];this.draft=null;this.draftVersion=0;
  }
  baseDraft(){return {note:this.row?.note??'',source:this.row?.source??null,eventLocal:this.row?.eventAt==null?'':localTime(this.row.eventAt)};}
  get dirty(){return this.draft!==null&&JSON.stringify(this.draft)!==JSON.stringify(this.baseDraft());}
  get canUndo(){return !!this.row&&this.clock()<this.deadline;}
  get state(){return {row:this.row,draft:this.draft,dirty:this.dirty,pending:this.pending,canUndo:this.canUndo,errors:[...this.errors]};}
  updateDraft(patch={}){this.draft={...(this.draft||this.baseDraft()),...patch};this.draftVersion++;this.notify();}
  dismiss(){this.errors=[];this.notify();}
  reset(){this.row=null;this.deadline=0;this.draft=null;this.errors=[];this.draftVersion++;}
  run(op){
    const intent={...op,createdAt:this.now(),createdOffset:this.offset(),clicked:this.clock()};
    if(op.type==='saveDraft'){intent.draft=this.draft?{...this.draft}:null;intent.version=this.draftVersion;}
    this.pending++;this.notify();
    const job=this.queue.then(()=>this.apply(intent)).catch(e=>{this.errors.push({operation:op.type,message:e.message||'Ошибка'});return 'failed';}).finally(()=>{this.pending--;this.notify();});
    this.queue=job;return job;
  }
  async apply(op){
    const r=this.row;
    if(op.type==='leave'||op.type==='new'||op.type==='background'){
      if(this.dirty)return 'dirty';if(this.errors.length)return 'unacknowledged';this.reset();return 'closed';
    }
    if(op.type==='discard'){this.draft=null;this.draftVersion++;return 'discarded';}
    if(op.type==='undo'){
      if(!r||op.clicked>=this.deadline||this.dirty)return 'blocked';
      await this.repo.undo(r);this.reset();return 'undone';
    }
    const data={...(r||blank())};
    if(['score','sign'].includes(op.type)&&r?.eventAt!=null)return 'dated';
    if(op.type==='score'){
      if(data[op.type]===op.value)return 'noop';data[op.type]=op.value;
    }else if(op.type==='sign'){
      const signs=toggleSign(data.signs||[],op.value,op.level);
      data.signs=signs;
      // Unchecking the only sign removes only the current unlocked mark, not old history or an unsaved note draft.
      if(r&&!hasContent(data)){await this.repo.undo(r);this.row=null;this.deadline=0;this.notify();return 'removed';}
    }else if(op.type==='clear'){
      if(!r||op.field!=='score'||data[op.field]===null)return 'noop';data[op.field]=null;
    }else if(op.type==='saveDraft'){
      if(!op.draft)return 'noop';
      data.note=op.draft.note.trim();data.source=op.draft.source;data.eventAt=parseLocal(op.draft.eventLocal);
      if(data.eventAt!=null&&(data.score!==null||data.signs?.length))return 'dated';
      if(data.note.length>NOTE_LIMIT)throw Error('Наблюдение слишком длинное');
    }else throw Error('Invalid operation');
    if(!hasContent(data))return 'invalid';
    const next=observation(r?data:{id:this.id(),authorId:this.profile.id,authorName:this.profile.name,createdAt:op.createdAt,createdOffset:op.createdOffset,...data});
    if(r&&JSON.stringify(r)===JSON.stringify(next)){
      if(op.type==='saveDraft'&&op.version===this.draftVersion)this.draft=null;
      return 'noop';
    }
    if(r)await this.repo.edit(r,next);else await this.repo.add(next);
    this.row=next;
    if(!r)this.deadline=this.clock()+5000;
    if(op.type==='saveDraft'&&op.version===this.draftVersion)this.draft=null;
    return 'saved';
  }
}
