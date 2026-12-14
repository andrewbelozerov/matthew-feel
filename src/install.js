(()=>{
const [title,sub,icon,key]=["Vibe", "Дневник самочувствия", "./assets/vibe-1/apple-touch-icon.png", "matthew.feel.install.seen.v1"];
const ua=navigator.userAgent,ipad=/iPad/.test(ua)||(/Mac/.test(navigator.platform)&&navigator.maxTouchPoints>1),ios=ipad||/iPhone|iPod/.test(ua),android=/Android/i.test(ua);
const embedded=/FBAN|FBAV|Instagram|Telegram|; wv\)|MicroMessenger/i.test(ua);
let seen=false,installed=navigator.standalone||matchMedia('(display-mode: standalone)').matches,request=null,busy=false;
function read(){for(const name of ['localStorage','sessionStorage'])try{if(window[name].getItem(key)==='1')return true}catch{}return seen}
function mark(){seen=true;for(const name of ['localStorage','sessionStorage'])try{window[name].setItem(key,'1');break}catch{}}
window.P02={first:()=>!installed&&!read()&&!embedded&&(ios||android),mark,installed:()=>installed};
const sync=()=>document.querySelectorAll('m-install').forEach(x=>x.sync?.());
addEventListener('beforeinstallprompt',e=>{if(!embedded&&!installed){e.preventDefault();request=e;sync()}});
addEventListener('appinstalled',()=>{installed=true;mark();request=null;sync();document.querySelector('m-install:not([manual])')?.proceed?.()});
addEventListener('storage',e=>{if(e.key===key&&e.newValue==='1'){request=null;sync();document.querySelector('m-install:not([manual])')?.proceed?.()}});
const t={
 ru:['Установка на телефон','Продолжить в браузере','Установить','В Safari нажмите «Поделиться». Если кнопки нет, откройте меню страницы.','Выберите «На экран Домой».','Если есть переключатель «Открывать как веб-приложение», включите его. Нажмите «Добавить».','В Chrome откройте меню ⋮.','Выберите «Добавить на главный экран», затем «Установить», если доступно.','Подтвердите установку.'],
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
 root.innerHTML=`<style>
 :host{display:block;width:100%;color:var(--ink);--ink:#141414;--paper:white;--mut:#606060;--soft:#f2f2f2;background:var(--paper);font:400 1rem/1.42 system-ui,sans-serif;text-align:left;overflow-wrap:anywhere}
 :host([manual]){--paper:transparent;--ink:inherit;color:inherit;padding:4px}
 @media(prefers-color-scheme:dark){:host{--ink:white;--paper:#212121;--mut:#bbb;--soft:#393939}}
 *{box-sizing:border-box;min-width:0}main{margin:auto;max-width:440px;min-height:100dvh;display:flex;flex-direction:column;justify-content:safe center;padding:max(20px,env(safe-area-inset-top)) 22px max(20px,env(safe-area-inset-bottom))}
 header{display:flex;flex-wrap:wrap;gap:16px;align-items:center;margin-bottom:26px}header div{flex:1 1 12rem}img{width:56px;border-radius:22%;flex:none}h1,h2,p{margin:0}h1{font-size:1.375rem;line-height:1.25;letter-spacing:-.03em;font-weight:600}p{font-size:.9375rem;margin-top:6px}header p{color:var(--mut)}h2{font-size:1.0625rem;margin-bottom:12px;font-weight:600}
 .tabs{display:flex;background:color-mix(in srgb,currentColor 7%,transparent);border-radius:24px;padding:4px;flex-wrap:wrap;gap:2px}
 ol{margin:12px 0 8px;padding:0;list-style:none;counter-reset:n}li{display:flex;gap:12px;margin:12px 0;font-size:.9375rem}li:before{counter-increment:n;content:counter(n);background:color-mix(in srgb,currentColor 8%,transparent);flex:none;width:1.5rem;height:1.5rem;text-align:center;font-size:.8125rem;line-height:1.5rem;border-radius:50%}
 :host(:not([manual])) .actions{position:sticky;bottom:0;padding-block:8px;background:var(--paper);margin-top:4px}
 code{display:block;font:inherit;user-select:all;margin:14px 0;overflow-wrap:anywhere}
 </style>`+(manual?'':'<main><header><img alt="" src="'+icon+'"><div><h1>'+title+'</h1><p>'+sub+'</p></div></header><h2>'+(ipad&&l==='ru'?'Установка на iPad':a[0])+'</h2>')+
 (other?'<p></p><code></code><slot name="copy"></slot>':'<div class="tabs"><slot name="tabs"></slot></div><ol aria-live="polite"></ol>')+
 '<div class="actions"><slot name="go"></slot><slot name="native"></slot></div><p role="status"></p>'+(manual?'':'</main>');
 const btn=(slot,text,fn)=>{
 const b=document.createElement('button');b.type='button';b.slot=slot;b.textContent=text;b.onclick=fn;
 b.style.cssText='display:block;cursor:pointer;min-height:44px;color:inherit;font:500 .9375rem/1.35 system-ui;width:100%;min-width:0;border:0;background:transparent;border-radius:24px;padding:9px 12px;white-space:normal;overflow-wrap:anywhere;'+(slot==='tabs'?'flex:1 1 max-content;width:auto;':'margin:5px 0;min-height:48px;');
 this.append(b);return b};
 const status=root.querySelector('[role=status]');
 const tabs=other?[]:['iPhone / iPad','Android'].map((label,i)=>btn('tabs',label,()=>{apple=i===0;this.sync()}));
 if(other){
 const link='https://andrewbelozerov.github.io/'+'matthew-feel'+'/';
 root.querySelector('p').textContent=embedded?'Откройте ссылку в '+(ios?'Safari':'Chrome')+'.':'Чтобы установить приложение на телефон, откройте на нём эту ссылку.';
 root.querySelector('code').textContent=link;
 btn('copy','Скопировать ссылку',async()=>{try{await navigator.clipboard.writeText(link);status.textContent='Ссылка скопирована'}catch{status.textContent='Выделите адрес и скопируйте его вручную.'}});
 }
 if(!manual){const go=btn('go',a[1],()=>{mark();this.proceed?.()});go.style.background='var(--ink)';go.style.color='var(--paper)'}
 const native=btn('native',a[2],async()=>{
 if(!request||busy||installed||embedded||ios||apple)return;
 const e=request;request=null;busy=true;native.disabled=true;
 try{const res=await e.prompt(),choice=await(e.userChoice||res);
 if(choice?.outcome==='accepted'||choice?.outcome==='dismissed'){mark();if(choice.outcome==='accepted'&&!manual)this.proceed?.()}
 }catch{status.textContent='Используйте инструкцию выше.'}finally{busy=false;native.disabled=false;this.sync()}
 });
 this.sync=()=>{
 tabs.forEach((b,i)=>{const on=apple===(i===0);b.setAttribute('aria-pressed',String(on));b.style.background=on?'color-mix(in srgb, currentColor 13%, transparent)':'transparent';b.style.fontWeight=on?'600':'400'});
 if(!other){const start=apple?3:6;root.querySelector('ol').innerHTML=a.slice(start,start+3).map(x=>'<li>'+x+'</li>').join('')}
 const visible=request&&!busy&&!installed&&!embedded&&!ios&&!apple;
 native.style.display=visible||(!manual&&android)?'block':'none';native.style.visibility=visible?'visible':'hidden';native.disabled=!visible;
 };
 this.sync()
 }}
customElements.define('m-install',Install)
})();
