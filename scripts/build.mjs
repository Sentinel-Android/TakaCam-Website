import { mkdir, writeFile, copyFile, rm, readdir,readFile } from 'node:fs/promises';
import path from 'node:path';
import { render, root, escapeHTML, pages } from './render.mjs';

const production=process.argv.includes('--production');
const {config}=await render({production});
const dist=path.join(root,'dist');
await rm(dist,{recursive:true,force:true});
await mkdir(path.join(dist,'assets'),{recursive:true});
for(const page of pages)await writeFile(path.join(dist,page),(await render({production,page})).html);
for(const file of ['styles.css','app.js','ads.txt'])await copyFile(path.join(root,file),path.join(dist,file));
for(const file of await readdir(path.join(root,'assets'))){
 if(/\.(webp|jpg|svg|png)$/.test(file)&&file!=='alpine-original.png')await copyFile(path.join(root,'assets',file),path.join(dist,'assets',file));
}
await writeFile(path.join(dist,'.nojekyll'),'');
const site=config.siteUrl;
const map=pages.map(page=>'  <url><loc>'+escapeHTML(site)+'/'+(page==='index.html'?'':page)+'</loc></url>').join('\n');
await writeFile(path.join(dist,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+map+'\n</urlset>\n');
await writeFile(path.join(dist,'robots.txt'),production?'User-agent: *\nAllow: /\nSitemap: '+site+'/sitemap.xml\n':'User-agent: *\nDisallow: /\n');
const error=(await readFile(path.join(root,'404.html'),'utf8')).replaceAll('{{BASE}}', production?escapeHTML(site)+'/':'./');
await writeFile(path.join(dist,'404.html'),error);
console.log('Built '+config.appName+' in dist/ ('+(production?'production':'local')+').');
