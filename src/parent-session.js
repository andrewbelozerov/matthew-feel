// Serial, event-based coordinator. Every accepted tile click creates a new immutable event.
import {observation,adultRepo,NOTE_LIMIT} from './observations.js';
export class AdultSession {
  constructor(profile,{repo=adultRepo,now=()=>Date.now(),clock=()=>performance.now(),offset=()=>-new Date().getTimezoneOffset()||0,id=()=>crypto.randomUUID(),notify=()=>{}}={}) {
    this.profile=profile;this.repo=repo;this.now=now;this.clock=clock;this.offset=offset;this.id=id;this.notify=notify;
    this.row=null;this.deadline=0;this.queue=Promise.resolve();this.pending=0;this.errors=[];this.draft=null;this.draftVersion=0;
  }
  get dirty(){return this.draft!==null&&this.draft!==this.row?.note;}
  get canUndo(){return !!this.row&&this.clock()<this.deadline;}
  get state(){return {row:this.row,draft:this.draft,dirty:this.dirty,pending:this.pending,canUndo:this.canUndo,errors:[...this.errors]};}
  updateDraft(note){if(!this.row)return;this.draft=note;this.draftVersion++;this.notify();}
  dismiss(){this.errors=[];this.notify();}
  reset(){this.row=null;this.deadline=0;this.draft=null;this.errors=[];this.draftVersion++;}
  run(op){
    const intent={...op,createdAt:this.now(),createdOffset:this.offset(),clicked:this.clock(),target:this.row?.id};
    if(op.type==='saveDraft'){intent.draft=this.draft;intent.version=this.draftVersion;}
    this.pending++;this.notify();
    const job=this.queue.then(()=>this.apply(intent)).catch(e=>{this.errors.push({operation:op.type,message:e.message||'Ошибка'});return 'failed';}).finally(()=>{this.pending--;this.notify();});
    this.queue=job;return job;
  }
  async apply(op){
    const r=this.row;
    if(op.type==='leave'||op.type==='background'){
      if(this.dirty)return 'dirty';if(this.errors.length)return 'unacknowledged';this.reset();return 'closed';
    }
    if(op.type==='discard'){if(op.target!==r?.id)return 'stale';this.draft=null;this.draftVersion++;return 'discarded';}
    if(op.type==='undo'){
      if(!r||op.target!==r.id||op.clicked>=this.deadline||this.dirty)return 'blocked';
      await this.repo.undo(r);this.reset();return 'undone';
    }
    if(op.type==='sign'){
      if(this.dirty)return 'dirty';if(this.errors.length)return 'unacknowledged';
      const next=observation({id:this.id(),authorId:this.profile.id,authorName:this.profile.name,createdAt:op.createdAt,createdOffset:op.createdOffset,sign:op.value,note:''});
      await this.repo.add(next);this.row=next;this.draft=null;this.draftVersion++;this.deadline=this.clock()+5000;return 'saved';
    }
    if(op.type==='saveDraft'){
      if(!r||op.target!==r.id)return 'stale';if(op.draft===null)return 'noop';
      const note=op.draft.trim();if(note.length>NOTE_LIMIT)throw Error('Комментарий слишком длинный');
      const next=observation({...r,note});
      if(note!==r.note)await this.repo.edit(r,next);
      this.row=next;if(!op.keepDraft&&op.version===this.draftVersion)this.draft=null;return 'saved';
    }
    throw Error('Invalid operation');
  }
}
