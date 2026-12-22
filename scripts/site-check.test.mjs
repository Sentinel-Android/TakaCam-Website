import test from 'node:test';
import assert from 'node:assert/strict';
import {access,readFile} from 'node:fs/promises';
import path from 'node:path';
import {render,pages,root} from './render.mjs';
import {collect} from './preview-file.mjs';

test('Every source page renders, its links resolve, and only public content loads ads',async()=>{
 const {config}=await render();
 const ads=await readFile(path.join(root,'ads.txt'),'utf8');
 assert.ok(ads.includes(config.publisherId.slice(3)));
 for(const page of pages){
  const {html}=await render({page,production:true});
  assert.equal((html.match(/adsbygoogle\.js/g)||[]).length,page==='privacy.html'?0:1);
  assert.ok(html.includes(config.siteUrl+'/'+(page==='index.html'?'':page)));
  assert.ok(html.includes('id="scroll-top"'));
  assert.ok(html.includes('src="./app.js"'));
  assert.doesNotMatch(html,/\{\{[A-Z_]+\}\}/);
  for(const [,name] of html.matchAll(/\.\/assets\/([\w.-]+\.(?:png|svg|webp|jpg))/g))await access(path.join(root,'assets',name));
  for(const [,target,fragment] of html.matchAll(/<a [^>]*href="\.\/([\w.-]+\.html)(?:#([^"]+))?"/g)){
    assert.ok(pages.includes(target));
    if(fragment)assert.ok((await render({page:target})).html.includes('id="'+fragment+'"'));
  }
  for(const [,target] of html.matchAll(/<a [^>]*href="#([^"]+)"/g))assert.ok(html.includes('id="'+target+'"'),target);
 }
});
test('Every preview includes Privacy, all local assets, and no advertising requests',async()=>{
 const {documents,assets}=await collect();
 assert.equal(Object.keys(documents).length,4);
 for(const doc of Object.values(documents)){
  assert.doesNotMatch(doc,/adsbygoogle\.js|<script [^>]*src=|<link rel="stylesheet"/);
  for(const [name] of doc.matchAll(/\.\/assets\/[\w.-]+\.(?:png|svg|webp|jpg)/g))assert.ok(assets[name],name);
 }
});
test('The back-to-top control follows the same scroll threshold on Privacy',async()=>{
 const script=await readFile(path.join(root,'app.js'),'utf8');
 const start=script.indexOf('const topButton='),end=script.indexOf('const clamp');
 assert.ok(start>=0&&end>start);
 let click,visible=false,scrolled;
 const button={addEventListener(k,fn){click=fn},classList:{toggle(k,show){visible=show}},setAttribute(){}};
 const window={scrollY:0,scrollTo(options){scrolled=options.top}};
 const update=Function('document','window','paused','media',script.slice(start,end)+';return updateTopButton;')({querySelector:()=>button},window,false,{matches:false});
 assert.equal(visible,false);window.scrollY=400;update();assert.ok(visible);assert.equal(button.tabIndex,0);click();assert.equal(scrolled,0);window.scrollY=0;update();assert.equal(button.inert,true);
});

