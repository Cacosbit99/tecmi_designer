const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom');
const root=path.join(__dirname,'../landing'),html=fs.readFileSync(path.join(root,'index.html'),'utf8'),script=fs.readFileSync(path.join(root,'app.js'),'utf8');
const asset=(name,count,size=1000)=>({name,download_count:count,size,browser_download_url:'https://github.com/Cacosbit99/tecmi_designer/releases/download/x/'+name});
const releases=[
 {tag_name:'v1.7.0',draft:false,prerelease:false,assets:[asset('Tecmilenio-Designer-1.7.0-Windows-Setup.exe',4,816000000),asset('release-manifest.json',9)]},
 {tag_name:'v1.8.0-beta',draft:false,prerelease:true,assets:[asset('Tecmilenio-Designer-1.8.0-Windows-Setup.exe',50)]},
 {tag_name:'v1.6.1',draft:false,prerelease:false,assets:[asset('Tecmilenio-Designer-1.6.1-Windows-Setup.exe',14),asset('release-manifest.json',3)]},
 {tag_name:'v1.5.0',draft:false,prerelease:false,assets:[asset('Tecmilenio-Designer-1.5.0-Windows-x64-Setup.exe',11)]}
];
async function page(fetchImpl){
 const dom=new JSDOM(html.replace('<script src="app.js" defer></script>',''),{url:'https://cacosbit99.github.io/tecmi_designer/',runScripts:'outside-only'}),w=dom.window;
 w.matchMedia=()=>({matches:true});w.fetch=fetchImpl;w.eval(script);await w.TecmiLandingReady;return w;
}
test('Landing links the newest stable Windows installer and sums only installer downloads',async t=>{
 const w=await page(async()=>({ok:true,json:async()=>structuredClone(releases)}));t.after(()=>w.close());const $=s=>w.document.querySelector(s);
 assert.equal($('[data-total-downloads]').textContent,'29');
 assert.match($('#heroDownload').href,/1\.7\.0-Windows-Setup\.exe$/);
 for(const a of w.document.querySelectorAll('[data-download="windows"]'))assert.match(a.href,/1\.7\.0-Windows-Setup\.exe$/);
 assert.match($('[data-windows-manifest]').href,/release-manifest\.json$/);
 assert.equal($('[data-latest-version]').textContent,'1.7.0');assert.match($('[data-release-note]').textContent,/1\.7\.0/);
 // Android y macOS sin binario publicado: se indican como pendientes, sin botones rotos.
 assert.equal($('[data-platform="android"]').dataset.state,'pending');assert.equal($('[data-download="android"]').hidden,true);
 assert.equal($('[data-platform="macos"]').dataset.state,'pending');assert.equal($('[data-macos-buttons]').hidden,true);
});
test('Landing enables Android and macOS downloads once their assets are published',async t=>{
 const withAll=structuredClone(releases);withAll[0].assets.push(asset('Tecmilenio-Designer-1.7.0-Android.apk',2),asset('Tecmilenio-Designer-1.7.0-macOS-arm64.dmg',3),asset('Tecmilenio-Designer-1.7.0-macOS-x64.dmg',1),asset('macos-sha256.txt',5));
 const w=await page(async()=>({ok:true,json:async()=>withAll}));t.after(()=>w.close());const $=s=>w.document.querySelector(s);
 assert.equal($('[data-total-downloads]').textContent,'35');
 assert.equal($('[data-download="android"]').hidden,false);assert.match($('[data-download="android"]').href,/Android\.apk$/);
 assert.equal($('[data-macos-buttons]').hidden,false);assert.match($('[data-download="macos-arm64"]').href,/arm64\.dmg$/);assert.match($('[data-download="macos-x64"]').href,/x64\.dmg$/);
});
test('Landing degrades without breaking when the GitHub API fails',async t=>{
 const w=await page(async()=>({ok:false,status:403,json:async()=>({message:'rate limit'})}));t.after(()=>w.close());const $=s=>w.document.querySelector(s);
 assert.equal($('#downloadCounter').dataset.state,'error');
 assert.equal($('#heroDownload').href,'https://github.com/Cacosbit99/tecmi_designer/releases/latest');
 assert.ok($('[data-total-label] a'));
});
test('Landing references existing local assets and leaves marked photo slots for every creator',()=>{
 for(const m of html.replace(/<!--[\s\S]*?-->/g,"").matchAll(/(?:src|href)="(assets\/[^"]+|styles\.css|app\.js)"/g))assert.ok(fs.existsSync(path.join(root,m[1])),m[1]);
 const creators=html.replace(/<!--[\s\S]*?-->/g,"").match(/<article class="creator">/g).length;assert.ok(creators>=3);
 assert.equal((html.match(/<!-- FOTO \d+ → landing\/assets\/creadores\/creador-\d+\.jpg -->/g)||[]).length,creators);
});
