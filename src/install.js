(()=>{
const [title,sub,icon,key]=["Vibe", "Дневник самочувствия", "./assets/vibe-1/apple-touch-icon.png", "matthew.feel.install.seen.v1"];
const ua=navigator.userAgent,ipad=/iPad/.test(ua)||(/Mac/.test(navigator.platform)&&navigator.maxTouchPoints>1),ios=ipad||/iPhone|iPod/.test(ua),android=/Android/i.test(ua);
const embedded=/FBAN|FBAV|Instagram|Telegram|WhatsApp|Line\/|; wv\)|MicroMessenger/i.test(ua);
let seen=false,installed=navigator.standalone||matchMedia('(display-mode: standalone)').matches,request=null,busy=false;
function read(){for(const name of ['localStorage','sessionStorage'])try{if(window[name].getItem(key)==='1')return true}catch{}return seen}
function mark(){seen=true;for(const name of ['localStorage','sessionStorage'])try{window[name].setItem(key,'1');break}catch{}}
window.P02={first:()=>!installed&&!read()&&(ios||android),mark,installed:()=>installed};
const sync=()=>document.querySelectorAll('m-install').forEach(x=>x.sync?.());
addEventListener('beforeinstallprompt',e=>{if(!embedded&&!installed){e.preventDefault();request=e;sync()}});
addEventListener('appinstalled',()=>{installed=true;mark();request=null;sync();document.querySelector('m-install:not([manual])')?.proceed?.()});
addEventListener('storage',e=>{if(e.key===key&&e.newValue==='1'){request=null;sync();document.querySelector('m-install:not([manual])')?.proceed?.()}});
const t={
 ru:['Установка на телефон','Начать','Установить','В Safari нажми «Поделиться»','Выбери «На экран „Домой“»','Включи «Открывать как веб-приложение», если есть, и нажми «Добавить»','Открой меню Chrome','Выбери «Добавить на главный экран» или «Установить приложение»','Нажми «Установить» и подтверди'],
 uk:['Встановлення на телефон','Продовжити в браузері','Встановити','У Safari натисніть «Поділитися».','Виберіть «На початковий екран».','Увімкніть «Відкривати як вебзастосунок», якщо доступно. Натисніть «Додати».','У Chrome відкрийте меню ⋮.','Виберіть «Додати на головний екран» або «Встановити застосунок».','Підтвердьте встановлення.'],
 ka:['ტელეფონზე დაყენება','ბრაუზერში გაგრძელება','დაყენება','Safari-ში დააჭირეთ „გაზიარებას“.','აირჩიეთ „მთავარ ეკრანზე დამატება“.','თუ შესაძლებელია, ჩართეთ ვებაპად გახსნა და დააჭირეთ „დამატებას“.','Chrome-ში გახსენით მენიუ ⋮.','აირჩიეთ მთავარ ეკრანზე დამატება ან აპის დაყენება.','დაადასტურეთ დაყენება.']
};
class Install extends HTMLElement{
 connectedCallback(){
 if(this.shadowRoot)return;
 const l=this.getAttribute('locale')||document.documentElement.lang.slice(0,2),a=t[l]||t.ru;
 const manual=this.hasAttribute('manual'),other=embedded||(!ios&&!android);
 let apple=ios;
 const root=this.attachShadow({mode:'open'});
 const paths={"share": "<path d=\"M6 12H4v14h24V12h-2M16 19V2m-5 5 5-5 5 5\"/>", "plus": "<rect x=\"4\" y=\"4\" width=\"24\" height=\"24\" rx=\"4\"/><path d=\"M16 9v14M9 16h14\"/>", "check": "<path d=\"m6 16 7 7L27 9\"/>", "menu": "<circle cx=\"16\" cy=\"6\" r=\"2\"/><circle cx=\"16\" cy=\"16\" r=\"2\"/><circle cx=\"16\" cy=\"26\" r=\"2\"/>"};
 const short=ios?['Поделиться','На экран «Домой»','Добавить']:['Меню Chrome','Добавить на главный экран','Установить'];
 const help=ios?'Если кнопки «Поделиться» нет, открой меню страницы. Прокрути список действий. Если есть переключатель «Открывать как веб-приложение», включи его.':'В меню браузера может быть пункт «Установить приложение». Если он недоступен, открой ссылку в Chrome.';
 const warning="Профиль и записи могут не перенестись. Не удаляй данные браузера.";
 root.innerHTML=`<style>
 :host{display:block;width:100%;--ink:#202123;--paper:white;--mut:#5a5a5a;--soft:#f5f5f5;--line:#dadada;background:var(--paper);color:var(--ink);font:400 1rem/1.4 -apple-system,BlinkMacSystemFont,Arial,sans-serif;text-align:left;overflow-wrap:anywhere}
 @media(prefers-color-scheme:dark){:host{--ink:#f5f5f5;--paper:#212121;--mut:#bcbcbc;--soft:#303030;--line:#999;}}
 :host([manual]){background:transparent;color:inherit}
 *{box-sizing:border-box;min-width:0}main{margin:auto;max-width:432px;min-height:100dvh;padding:calc(20px + env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) calc(12px + env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left))}
 header{text-align:center;display:grid;justify-items:center;gap:4px;margin-bottom:24px}img{width:64px;height:64px;border-radius:22%;margin-bottom:10px}h1,h2,p{margin:0}h1{font-size:1.5rem;line-height:1.25;font-weight:500;letter-spacing:-.025em}header p,p.note{font-size:.9375rem;color:var(--mut)}h2{font-size:1.0625rem;line-height:1.35;font-weight:500;margin-bottom:12px}
 .tabs{display:flex;border-radius:30px;padding:2px;background:var(--soft)}
 ol{padding:0;margin:14px 0 20px;list-style:none;display:grid;gap:14px}li{display:flex;align-items:center;min-height:32px;gap:12px}svg{flex:none;width:24px;height:24px;color:var(--mut)}code{display:block;user-select:all;margin:14px 0;font:inherit}
 :host([manual]) ol{margin:20px 0;gap:16px}:host([manual]) li{min-height:48px;font-size:1.125rem;line-height:1.35}:host([manual]) svg{width:32px;height:32px;color:inherit}
 details{margin-top:24px}summary{cursor:pointer;min-height:48px;display:flex;align-items:center;justify-content:space-between;gap:12px}summary::-webkit-details-marker{display:none}summary:after{content:'';width:10px;height:10px;margin-right:7px;border:solid var(--mut);border-width:0 1.5px 1.5px 0;transform:rotate(45deg)}details[open] summary:after{transform:rotate(225deg)}
 </style>`+(manual?(ios&&warning?'<p class="note">'+warning+'</p>':''):'<main><header><img alt="" src="'+icon+'"><h1>'+title+'</h1><p>'+sub+'</p></header><h2>'+a[0]+'</h2>')+
 (other?'<p class="external"></p><code></code><slot name="copy"></slot>':(manual?'':'<div class="tabs" role="group" aria-label="Устройство"><slot name="tabs"></slot></div>')+'<ol aria-live="polite"></ol>')+
 '<slot name="go"></slot><slot name="native"></slot><p role="status"></p>'+(manual&&!other?'<p class="note">Открой с новой иконки при включённом интернете.</p><details><summary>Не получается?</summary><p class="note">'+help+'</p></details>':manual?'':'</main>');
 const btn=(slot,text,fn)=>{
 const b=document.createElement('button');b.type='button';b.slot=slot;b.textContent=text;b.onclick=fn;
 b.style.cssText='display:block;cursor:pointer;min-height:44px;color:inherit;font:400 .875rem/1.35 -apple-system,BlinkMacSystemFont,Arial,sans-serif;width:100%;min-width:0;border:0;background:transparent;border-radius:24px;padding:9px 12px;white-space:normal;overflow-wrap:anywhere;'+(slot==='tabs'?'flex:1 1 max-content;width:auto;':'margin:5px 0;min-height:48px;');
 this.append(b);return b};
 const status=root.querySelector('[role=status]');
 const tabs=other||manual?[]:['Android',ipad?'iPad':'iPhone'].map((label,i)=>btn('tabs',label,()=>{apple=i===1;this.sync()}));
 if(other){
 const link='https://andrewbelozerov.github.io/'+'matthew-feel'+'/';
 root.querySelector('.external').textContent=embedded?'Для установки открой меню чата и выбери «Открыть в браузере». Если такого пункта нет, скопируй ссылку и открой её в '+(ios?'Safari':'Chrome')+'.':'Чтобы установить приложение на телефон, откройте на нём эту ссылку.';
 root.querySelector('code').textContent=link;
 const copy=btn('copy','Скопировать ссылку',async()=>{try{await navigator.clipboard.writeText(link);status.textContent='Ссылка скопирована'}catch{status.textContent='Выделите адрес и скопируйте его вручную.'}});
 }
 if(other){const c=this.querySelector('[slot=copy]');c.style.border='1px solid var(--line)';c.style.marginBottom='16px'}
 if(!manual){const go=btn('go',a[1],()=>{mark();this.proceed?.()});go.style.background='var(--ink)';go.style.color='var(--paper)';go.style.fontSize='1rem';go.style.minHeight='48px';go.style.fontWeight='600'}
 const native=btn('native',a[2],async()=>{
 if(!request||busy||installed||embedded||ios||apple)return;
 const e=request;request=null;window.dispatchEvent(new Event('installpromptconsumed'));busy=true;native.disabled=true;
 try{const res=await e.prompt(),choice=await(e.userChoice||res);
 if(choice?.outcome==='accepted'||choice?.outcome==='dismissed'){mark();if(choice.outcome==='accepted'&&!manual)this.proceed?.()}
 }catch{status.textContent='Используйте инструкцию выше.'}finally{busy=false;native.disabled=false;this.sync()}
 });
 this.sync=()=>{
 tabs.forEach((b,i)=>{const on=apple===(i===1);b.setAttribute('aria-pressed',String(on));b.style.background=on?'var(--paper)':'transparent';b.style.color=on?'var(--ink)':'var(--mut)';b.style.boxShadow=on?'inset 0 0 0 1px var(--line)':'none';b.style.fontWeight=on?'600':'400';b.style.flex='1 1 0'});
 if(!other){
 const start=apple?3:6, labels=manual?short:a.slice(start,start+3),keys=apple?['share','plus','check']:['menu','plus','check'];
 root.querySelector('ol').innerHTML=labels.map((x,i)=>'<li><svg aria-hidden="true" viewBox="0 0 32 32" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" fill="none">'+paths[keys[i]]+'</svg><span>'+x+'</span></li>').join('')}
 const visible=request&&!busy&&!installed&&!embedded&&!ios&&!apple;
 native.style.display=visible||(!manual&&android)?'block':'none';native.style.visibility=visible?'visible':'hidden';native.disabled=!visible;
 };
 this.sync()
 }}
customElements.define('m-install',Install)
})();