import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { escapeHTML } from './html.mjs';
import { renderConnections } from './connectivity.mjs';
export { escapeHTML } from './html.mjs';
export const root = fileURLToPath(new URL('../', import.meta.url));

export function resolveConfig(raw, { production = false, siteUrl = process.env.SITE_URL || '' } = {}) {
  const config = { ...raw };
  for (const field of ['repositoryUrl','releaseTag','androidDownloadUrl','windowsDownloadUrl','siteUrl','releaseLabel','description']) {
    if (typeof config[field] !== 'string') throw new Error(`site.config.json: ${field} must be a string.`);
    config[field] = config[field].trim();
  }
  config.repositoryUrl = config.repositoryUrl.replace(/\/$/, '');
  if (config.repositoryUrl && !/^https:\/\/github\.com\/[A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9_.-]+$/.test(config.repositoryUrl)) throw new Error('repositoryUrl must be a GitHub repository URL: https://github.com/OWNER/REPO');
  if (config.repositoryUrl && /\/(OWNER|YOUR-USERNAME|YOUR-REPO|REPOSITORY)(\/|$)/i.test(config.repositoryUrl)) throw new Error('Replace the example repository URL with your real repository.');
  for (const field of ['androidDownloadUrl','windowsDownloadUrl']) {
    if (!config[field]) continue;
    let url;
    try { url = new URL(config[field]); } catch { throw new Error(`${field} must be a complete HTTPS GitHub Releases URL.`); }
    if (url.protocol !== 'https:' || url.hostname !== 'github.com' || url.username || url.password || !url.pathname.match(/^\/[^/]+\/[^/]+\/releases(?:\/|$)/)) throw new Error(`${field} must point to GitHub Releases over HTTPS.`);
  }
  config.siteUrl = (config.siteUrl || siteUrl).replace(/\/$/, '');
  if (config.siteUrl) {
    let url;
    try { url = new URL(config.siteUrl); } catch { throw new Error('siteUrl must be the complete public HTTPS website URL.'); }
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) throw new Error('siteUrl must be an HTTPS URL without credentials, query or fragment.');
  }
  if (production && !config.repositoryUrl) throw new Error('Set repositoryUrl in site.config.json before publishing.');
  if (production && !config.siteUrl) throw new Error('Set siteUrl in site.config.json, or set SITE_URL before publishing.');
  if (config.releasesUrl !== undefined && typeof config.releasesUrl !== 'string') throw new Error('releasesUrl must be a string.');
  config.releasesUrl = (config.releasesUrl || '').trim().replace(/\/$/, '') || (config.repositoryUrl ? `${config.repositoryUrl}/releases` : '');
  if (config.releasesUrl && !/^https:\/\/github\.com\/[A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9_.-]+\/releases$/.test(config.releasesUrl)) throw new Error('releasesUrl must be a GitHub releases index URL.');
  config.selectedReleaseUrl = config.releasesUrl ? (config.releaseTag ? `${config.releasesUrl}/tag/${encodeURIComponent(config.releaseTag)}` : `${config.releasesUrl}/latest`) : '';
  config.androidUrl = config.androidDownloadUrl || config.selectedReleaseUrl;
  config.windowsUrl = config.windowsDownloadUrl || config.selectedReleaseUrl;
  return config;
}
export const linkAttrs = url => url ? `href="${escapeHTML(url)}"` : 'role="link" aria-disabled="true" tabindex="-1"';
export const pages = ['index.html','downloads.html','get-started.html','privacy.html'];

function storeAttrs(config,platform) {
 const enabled=platform==='android'?config.playPublished:config.microsoftProductId;
 const target=platform==='android'
    ?'https://play.google.com/store/apps/details?id='+encodeURIComponent(config.androidPackage)
    :'https://apps.microsoft.com/detail/'+encodeURIComponent(config.microsoftProductId);
 const fallback=platform==='android'
    ?'https://play.google.com/store/search?q='+encodeURIComponent(config.appName)+'&c=apps'
    :'https://apps.microsoft.com/search?query='+encodeURIComponent(config.appName);
 return linkAttrs(enabled ? target : fallback)+' target="_blank" rel="noopener noreferrer"';
}

export async function render({production=false,siteUrl,page='index.html'}={}){
 if(!pages.includes(page))throw new Error('Unknown page');
 const raw=JSON.parse(await readFile(path.join(root,'site.config.json'),'utf8'));
 if(siteUrl!==undefined)raw.siteUrl=siteUrl;
 const config=resolveConfig(raw,{production,siteUrl});
 const connections=JSON.parse(await readFile(path.join(root,'content/connectivity.json'),'utf8'));
 const source=await readFile(path.join(root,page),'utf8');
 const canonical=config.siteUrl+'/'+(page==='index.html'?'':page);
 const publisher=config.publisherId;
 if(!/^ca-pub-\d{16}$/.test(publisher))throw new Error('Check the AdSense publisher ID.');
 const description=escapeHTML(config.descriptions?.[page]||config.description);
 const githubPublic=config.repositoryPublic;
 const tokens={
    DESCRIPTION:description,
    CONNECTIVITY:source.includes('{{CONNECTIVITY}}')?renderConnections(connections):'',
    REPOSITORY_ATTRS:linkAttrs(githubPublic?config.repositoryUrl:config.studioGitHub)+' target="_blank" rel="noopener noreferrer"',
    REPOSITORY_LABEL:githubPublic?config.appName+' on GitHub':'Aditusan on GitHub',
    ANDROID_ATTRS:storeAttrs(config,'android'),
    WINDOWS_ATTRS:storeAttrs(config,'windows'),
    PLAY_ACTION:config.playPublished?'Get it on Google Play':'Search Google Play',
    WINDOWS_ACTION:config.microsoftProductId?'Get it from Microsoft Store':'Search Microsoft Store',
    STORE_STATUS:config.microsoftProductId&&config.playPublished?'Available on Android and Windows.':config.availability,
    YEAR:String(new Date().getFullYear()),
    ADSENSE:production&&page!=='privacy.html'?`<meta name="google-adsense-account" content="${publisher}">
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${publisher}" crossorigin="anonymous"></script>`:'',
    SEO_TAGS:`<link rel="canonical" href="${escapeHTML(canonical)}">
  <meta property="og:url" content="${escapeHTML(canonical)}">
  <meta property="og:image" content="${escapeHTML(config.siteUrl)}/assets/${escapeHTML(config.shareImage)}">
  <meta property="og:image:alt" content="${escapeHTML(config.imageDescription)}">
  <meta name="twitter:card" content="summary_large_image">`
 };
 const html=source.replace(/\{\{([A-Z_]+)\}\}/g,(_,token)=>{
    if(!Object.hasOwn(tokens,token))throw new Error('Unknown token '+token);
    return tokens[token];
 });
 return {html,config};
}
