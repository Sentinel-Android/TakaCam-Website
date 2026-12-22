// Pack a complete four-page review in one HTML file. No external assets or ad loads.
import {readFile,writeFile,readdir} from 'node:fs/promises';
import path from 'node:path';
import {root,render,pages,escapeHTML} from './render.mjs';
import {installPreviewNavigation} from './preview-navigation.mjs';
import {installPreviewShell} from './preview-shell.mjs';
export async function collect(){
  const documents={}, assets={};
  const css=await readFile(path.join(root,'styles.css'),'utf8');
  const js=await readFile(path.join(root,'app.js'),'utf8');
  for(const page of pages){
    const {html}=await render({page});
    documents[page]=html
      .replace('<link rel="stylesheet" href="./styles.css">','<style>'+css+'</style>')
      .replace('<script defer src="./app.js"></script>','')
      .replace(/<link rel="canonical"[^>]*>|<meta property="og:(?:url|image[^"]*)"[^>]*>/g,'')
      .replace('</head>','<meta name="robots" content="noindex,nofollow"></head>')
      .replace('</body>',()=>'<script>(()=>{('+installPreviewNavigation.toString()+')();\n'+js+'\n})();</script></body>');
  }
  const all=Object.values(documents).join('\n');
  for(const file of await readdir(path.join(root,'assets'))){
    if(!all.includes('./assets/'+file))continue;
    const type={'.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg'}[path.extname(file)];
    if(type)assets['./assets/'+file]='data:'+type+';base64,'+(await readFile(path.join(root,'assets',file))).toString('base64');
  }
  return {documents,assets};
}
export function makePreview(bundle){
  const names=Object.keys(bundle), home=names[0], multi=names.length>1;
  const options=names.map(n=>'<option value="'+escapeHTML(n)+'">'+escapeHTML(n)+'</option>').join('');
  const payload=JSON.stringify(bundle).replaceAll('<','\\u003c');
  const controls=multi?`<div class="review" id="review">
    <label for="website">Preview</label>
    <select id="website" aria-label="Choose website preview">${options}</select>
    <button id="hide" title="Hide website selector" aria-label="Hide website selector">×</button>
  </div><button id="show" title="Choose website preview" aria-label="Choose website preview" hidden>☷</button>`:'';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>${escapeHTML(home)} preview</title>
<link rel="icon" href="${bundle[home].assets['./assets/favicon-32.png']}">
<style>html,body,iframe{margin:0;width:100%;height:100%;overflow:hidden;border:0;display:block}body{background:#f7f8fc}
.review,#show{position:fixed;bottom:max(18px,env(safe-area-inset-bottom));left:16px;z-index:1;border:1px solid #ffffff32;box-shadow:0 6px 24px #14234a29;background:#101c30;color:white;padding:4px 6px 4px 15px;display:flex;align-items:center;gap:9px;font:14px Arial,sans-serif;border-radius:50px}
.review label{font-size:12px;color:#bbcde9}.review select{background:#101c30;border:0;color:white;font:600 14px Arial;cursor:pointer;max-width:140px;padding:5px 3px}.review button,#show{cursor:pointer;color:#eee;border:0;background:#2f405f;border-radius:50%;width:30px;height:30px;display:grid;place-items:center;font:20px Arial;padding:0}#show{opacity:.8;width:38px;height:38px}[hidden]{display:none!important}button:focus-visible,select:focus-visible{outline:2px solid #bdd6ff}@media(max-width:440px){.review label{display:none}.review{left:10px;bottom:12px;padding-left:7px;gap:3px}}
</style></head><body><iframe id="preview-frame" title="Website preview"></iframe>${controls}
<script>
const sites=${payload};
const names=Object.keys(sites),pick=document.getElementById('website');
const initial=new URLSearchParams(location.hash.slice(1)).get('app');
const site=names.includes(initial)?initial:names[0];
if(pick){
  pick.value=site;
  pick.onchange=()=>{const target='#app='+encodeURIComponent(pick.value)+'&page=home';history.replaceState(null,'',target);location.reload()};
  const hide=document.getElementById('hide'),show=document.getElementById('show'),review=document.getElementById('review');
  hide.onclick=()=>{review.hidden=true;show.hidden=false;show.focus()};
  show.onclick=()=>{review.hidden=false;show.hidden=true;pick.focus()};
}
const {documents,assets}=sites[site];
document.querySelector('link[rel="icon"]').href=assets['./assets/favicon-32.png'];
const hydrated={};
for(const key of Object.keys(documents)){
  Object.defineProperty(hydrated,key,{enumerable:true,get(){return documents[key].replace(/\\.\\/assets\\/[\\w.-]+\\.(?:webp|png|jpg|svg)/g,n=>assets[n]||n)}});
}
(${installPreviewShell.toString()})(hydrated,'index.html',pick?site:'');
</script></body></html>`;
}
if(process.argv[1] && path.resolve(process.argv[1])===path.join(root,'scripts/preview-file.mjs')){
 const config=JSON.parse(await readFile(path.join(root,'site.config.json'),'utf8'));
 await writeFile(path.join(root,'preview.html'),makePreview({[config.appName]:await collect()}));
 console.log('Created preview.html');
}
