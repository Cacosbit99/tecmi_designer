const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom');
const base=path.join(__dirname,'../dist'),wait=async f=>{for(let i=0;i<100;i++){if(f())return;await new Promise(r=>setTimeout(r,10));}throw Error('Home no llegó al estado esperado');};
async function setup(t,extra=0,mobile=false){
 const dom=new JSDOM('<div class="app"><div class="top-actions"></div><div id="panel-templates"></div><button id="helpBtn">Ayuda</button></div>',{url:'http://localhost',runScripts:'outside-only'}),w=dom.window;t.after(()=>w.close());
 let opened,help=0,asset,color;const items=['draft','in_progress','completed'].map((status,i)=>({id:'p'+i,name:['Campaña creativa','Historia de campus','Presentación académica'][i],status,width:1080,height:1080,background:'#fff',revision:1,updated:'2026-11-11T10:00:00Z'}));
 const media=new w.EventTarget();media.matches=mobile;w.matchMedia=()=>media;
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
 w.HTMLDialogElement.prototype.close=function(){this.open=false};
 for(let i=0;i<extra;i++)items.push({...items[0],id:'extra'+i,name:'Proyecto adicional '+i});
 w.UnesEditor={ready:Promise.resolve(),running:false,save:async()=>({}),replace:d=>opened=d,refresh(){},toast(){},document:()=>({name:'Actual'}),addAsset:value=>asset=value,applyColor:value=>color=value};
 w.UnesStore={current:{},preservePending:async()=>null,flush:async()=>true,open:async id=>({name:id}),create:async d=>d};
 w.UnesBackend={ready:Promise.resolve(true),available:true,request:async url=>url==='/projects'?{items}:url==='/providers'?{items:[]}:url==='/assets'?{items:[]}:url==='/folders'?{items:[]}:url==='/brand'?{name:'Tecmilenio',font:'Inter',colors:['#064d38'],logo:'/assets/tecmi-designer-icon.png'}:Promise.reject(Error(url))};
 w.fetch=async url=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(path.join(base,url))),blob:async()=>new w.Blob()});
 w.document.querySelector('#helpBtn').onclick=()=>help++;
 w.eval(fs.readFileSync(path.join(base,'home.js'),'utf8'));const $=s=>w.document.querySelector(s);
 await wait(()=>$('#homeCards').children.length===3&&$('#templateCount').textContent===String(JSON.parse(fs.readFileSync(path.join(base,'template-gallery/catalog.json'))).length));
 const shortcut=w.document.createElement('nav');shortcut.className='home-create-shortcuts';let choices=0;
 for(const kind of ['publication','story','presentation']){const b=w.document.createElement('button');b.dataset.createKind=kind;b.innerHTML='<strong>'+kind+'</strong><small>Formato</small>';b.onclick=()=>choices++;shortcut.append(b);}$('.home-intro>div').append(shortcut);
 const original={search:$('#homeSearch'),create:$('#homeCreate'),resume:$('#resumeEditor'),logo:$('.home-header .tecmi-brand-lockup').innerHTML};
 w.UnesProjectStartReady=w.UnesStudioTouchReady=Promise.resolve();w.eval(fs.readFileSync(path.join(base,'creative-home.js'),'utf8'));await w.UnesCreativeHomeReady;
 return{w,$,original,media,opened:()=>opened,choices:()=>choices,help:()=>help,asset:()=>asset,color:()=>color};
}
test('Creative Home keeps original logo, search, creation, help and late import controls with real format previews',async t=>{
 const e=await setup(t);assert.equal(e.$('.creative-search #homeSearch'),e.original.search);assert.equal(e.$('.creative-header-actions #homeCreate'),e.original.create);assert.equal(e.$('.creative-header-actions #resumeEditor'),e.original.resume);assert.equal(e.$('.home-header .tecmi-brand-lockup').innerHTML,e.original.logo);
 for(const b of e.w.document.querySelectorAll('.creative-format')){assert.ok(b.querySelector('img'));b.click();}assert.equal(e.choices(),3);
 let files=0;const late=e.w.document.createElement('button');late.id='homeProjectFiles';late.onclick=()=>files++;e.$('#homeCreate').before(late);await wait(()=>e.$('.creative-sidebar-footer #homeProjectFiles'));late.click();assert.equal(files,1);e.$('.creative-help').click();assert.equal(e.help(),1);
});

test('Tecmilenio Home uses the native create dialog, highlights editable designs and applies the configured brand',async t=>{
 const e=await setup(t),home=e.$('#homeView');
 const featured=[...home.querySelectorAll('#homeTemplates h3')].map(h=>h.textContent);
 assert.deepEqual(featured,['Feria de proyectos','Infografía educativa','Portada académica','Anuncio para redes']);
 assert.equal(home.querySelector('.home-body').compareDocumentPosition(e.$('.tecmi-home-hero')),20);
 let opener;e.w.UnesProjectStart={open:value=>opener=value};
 e.$('.tecmi-hero-create').click();assert.equal(opener,e.$('.tecmi-hero-create'));
 e.$('[data-home="brand"]').click();
 await wait(()=>e.$('#homeBrandSection img')&&!home.hasAttribute('aria-busy'));
 assert.equal(e.$('[data-home="brand"]').getAttribute('aria-current'),'page');
 e.$('.home-brand-colors button').click();
 assert.equal(e.color(),'#064d38');assert.equal(home.hidden,true);
 e.$('[data-home="brand"]').click();
 await wait(()=>e.$('#homeBrandSection img')&&!home.hasAttribute('aria-busy'));
 e.$('.home-brand-actions button').click();
 assert.equal(e.asset().url,'/assets/tecmi-designer-icon.png');assert.equal(home.hidden,true);
});
test('Creative Home recent tabs and header search filter native projects and retain guarded project opening',async t=>{
 const e=await setup(t);e.$('[data-recent-status="completed"]').click();assert.equal(e.$('#homeCards').children.length,1);assert.ok(e.$('#homeCards [data-id="p2"]'));
 e.$('[data-recent-status="draft"]').click();assert.ok(e.$('#homeCards [data-id="p0"]'));e.$('[data-recent-status=""]').click();assert.equal(e.$('#homeCards').children.length,3);
 e.$('#homeSearch').value='historia';e.$('#homeSearch').dispatchEvent(new e.w.Event('input'));assert.equal(e.$('#homeCards').children.length,1);e.$('#homeCards .home-preview').click();await wait(()=>e.opened());assert.equal(e.opened().name,'p1');
});
test('More categories retains every category and its native filtering, including keyboard dismissal',async t=>{
 const e=await setup(t);const source=JSON.parse(fs.readFileSync(path.join(base,'template-gallery/catalog.json'))),expected=new Set(source.map(x=>x.category));
 await wait(()=>e.$('#creativeMoreCategories'));for(const category of expected)assert.ok([...e.w.document.querySelectorAll('#homeCategories button')].find(b=>b.textContent===category));
 const more=e.$('#creativeMoreCategories');more.open=true;e.$('#homeView').dispatchEvent(new e.w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.equal(more.open,false);
 [...e.w.document.querySelectorAll('#homeCategories button')].find(b=>b.textContent==='Publicidad de comida').click();await wait(()=>e.$('#creativeMoreCategories'));assert.equal(e.$('#homeTemplates').children.length,5);assert.match(e.$('#creativeMoreCategories summary').textContent,/Publicidad de comida/);
 e.$('[data-home="providers"]').click();await wait(()=>e.$('#homeView').dataset.homeSection==='providers');assert.equal(e.$('#homeSearch').hidden,true);assert.equal(e.$('#homeRecentFilters').hidden,true);
});

test('Creative Home limits the recent row to three real projects while View all retains the complete library',async t=>{
 const e=await setup(t,2);assert.equal(e.$('#homeCards').children.length,3);e.$('#homeAllProjects').click();await wait(()=>e.$('#homeView').dataset.homeSection==='projects'&&e.$('#homeCards').children.length===5);assert.ok(e.$('#homeCards [data-id="extra1"]'));
});

test('Studio Touch Home groups designs with the library and preserves native actions across resize',async t=>{
 const e=await setup(t,0,true),home=e.$('#homeView'),shell=e.$('.home-shell');
 const dock=[...e.w.document.querySelectorAll('.creative-mobile-dock button')];
 assert.deepEqual(dock.map(node=>node.textContent),['Inicio','Plantillas','Crear','Proyectos','IA']);
 assert.equal(e.$('.home-intro #homeSearch'),e.original.search);
 let createOpener,aiOpened=false,filesOpened=false;
 e.w.UnesProjectStart={open:source=>{createOpener=source}};
 e.w.UnesStudioTouch={openAiStudio:()=>{aiOpened=true}};
 dock[2].click();
 assert.equal(createOpener,dock[2]);
 shell.scrollTop=150;
 dock[3].click();
 await wait(()=>home.dataset.homeSection==='projects'&&!home.hasAttribute('aria-busy'));
 assert.equal(shell.scrollTop,0);
 assert.equal(e.$('#homeOverview').hidden,false);
 assert.equal(dock[3].getAttribute('aria-current'),'page');
 e.$('[data-touch-projects="library"]').click();
 await wait(()=>home.dataset.homeSection==='library'&&!home.hasAttribute('aria-busy'));
 assert.equal(e.$('#libraryUpload').hidden,false);
 assert.equal(e.$('#homeSearch').placeholder,'Buscar recursos de tu biblioteca…');
 assert.equal(e.$('[data-touch-projects="library"]').getAttribute('aria-pressed'),'true');
 const files=e.w.document.createElement('button');
 files.id='homeProjectFiles';files.onclick=()=>{filesOpened=true};
 e.$('#homeCreate').before(files);
 await wait(()=>e.$('#touchHomeSettingsDialog #homeProjectFiles'));
 e.$('#touchHomeSettings').click();
 assert.equal(e.$('#touchHomeSettingsDialog').open,true);
 files.click();
 assert.equal(e.$('#touchHomeSettingsDialog').open,false);
 assert.equal(filesOpened,true);
 dock[4].click();
 await wait(()=>home.dataset.homeSection==='providers'&&!home.hasAttribute('aria-busy'));
 e.$('#touchHomeAiStudio').click();
 assert.equal(aiOpened,true);
 assert.equal(home.hidden,true);
 e.media.matches=false;
 e.media.dispatchEvent(new e.w.Event('change'));
 assert.equal(e.$('.home-header #homeSearch'),e.original.search);
 assert.equal(e.$('.home-header #resumeEditor'),e.original.resume);
 assert.equal(e.$('.creative-sidebar-footer #homeProjectFiles'),files);
});
