#!/usr/bin/env python3
"""Builds Wren from an unpacked official Gecko build.   build.py <gecko dir> <out dir> <win|lin|mac>"""
import sys,os,time,shutil,re,subprocess,json,glob
from jar import unjar,jar
here=os.path.dirname(os.path.abspath(__file__)); src=here+'/src'
base,out,plat=sys.argv[1:4]; VERSION=os.environ.get('HUSH_VERSION') or '4.2.0'; STAMP=os.environ.get('STAMP') or time.strftime('%Y%m%d%H%M%S',time.gmtime())  # a new stamp makes the engine drop scripts it kept from the version before
shutil.rmtree(out,ignore_errors=True); shutil.copytree(base,out,symlinks=True); app=out
if plat=='mac': out=app+'/Contents/Resources'
W=here+'/work-'+plat; shutil.rmtree(W,ignore_errors=True); planT=unjar(out+'/omni.ja',W+'/tk'); planB=unjar(out+'/browser/omni.ja',W+'/br')
def edit(path,*subs):
    s=open(path,encoding='utf-8').read()
    for a,b in subs:
        if isinstance(a,re.Pattern): s2=a.sub(b,s)
        else: s2=s.replace(a,b)
        if s2==s and plat!='win' and 'MOZ_' in str(a): print('not in this build:',a.pattern[:26]); continue
        if s2==s: raise SystemExit(f'Nothing to change in {path}: {a if isinstance(a,str) else a.pattern}')
        s=s2
    open(path,'w',encoding='utf-8').write(s)
br,tk=W+'/br',W+'/tk'; content=br+'/chrome/browser/content'
# --- interface
shutil.copytree(src+'/wren',content+'/browser/wren'); open(br+'/modules/WrenCore.sys.mjs','w').write(open(src+'/WrenCore.sys.mjs').read().replace('@VERSION@',VERSION))
[shutil.copy(src+'/'+f,br+'/modules/') for f in ('WrenPages.sys.mjs','WrenTranslate.sys.mjs','WrenKeys.sys.mjs','WrenMove.sys.mjs','WrenUpdate.sys.mjs')]
G=[p for p in subprocess.run(['grep','-rlE','export (var|let|const) BrowserGlue|export function BrowserGlue|export class BrowserGlue',br,tk,'--include=BrowserGlue.sys.mjs'],capture_output=True,text=True).stdout.split()][0]; g=open(G).read(); open(G,'w').write('import "resource:///modules/WrenPages.sys.mjs";\n'+g)
shutil.copy(src+'/wren/private.html',content+'/browser/aboutPrivateBrowsing.html')
for f in glob.glob(src+'/actors/*'): shutil.copy(f,br+'/actors/')
edit(content+'/browser/browser.xhtml',
 ('  <link rel="localization" href="branding/brand.ftl"/>','  <link rel="stylesheet" href="chrome://browser/content/wren/wren.css" />\n\n  <link rel="localization" href="branding/brand.ftl"/>'),
 ('<script src="chrome://browser/content/browser-menubar.js" />','<script src="chrome://browser/content/browser-menubar.js" />\n<script src="chrome://browser/content/wren/wren.js" />'),
 ('      <toolbaritem id="urlbar-container"','''      <toolbarbutton id="wren-history" class="toolbarbutton-1 chromeclass-toolbar-additional" removable="true" overflows="false" label="History"/>
      <toolbarbutton id="wren-split" class="toolbarbutton-1 chromeclass-toolbar-additional" removable="true" overflows="false" label="Split screen"/>
      <toolbarbutton id="wren-save" class="toolbarbutton-1 chromeclass-toolbar-additional" removable="true" overflows="false" label="Bookmark this page"/>
      <toolbarbutton id="wren-downloads" class="toolbarbutton-1 chromeclass-toolbar-additional" removable="true" overflows="false" label="Downloads"/>
      <toolbarbutton id="wren-shot" class="toolbarbutton-1 chromeclass-toolbar-additional" removable="true" overflows="false" label="Screenshot"/>
      <toolbaritem id="urlbar-container"'''))
edit(tk+'/moz-src/browser/components/customizableui/CustomizableUI.sys.mjs',
 (re.compile(r'let navbarPlacements = \[.*?\]\.filter\(name => name\);',re.S),'let navbarPlacements = ["back-button","forward-button","stop-reload-button","wren-history","wren-split","wren-save","urlbar-container","ublock0_raymondhill_net-browser-action","wren-downloads","wren-shot"];'),
 ('        gDirtyAreaCache.has(area) ||\n        placements.some(','        area == CustomizableUI.AREA_NAVBAR ||\n        area == CustomizableUI.AREA_TABSTRIP ||\n        gDirtyAreaCache.has(area) ||\n        placements.some('),
 (re.compile(r'("tabbrowser-tabs",\n\s*"new-tab-button",\n)[^\]]*?\]'),r'\1        ]'))
edit(br+'/modules/AboutNewTabRedirector.sys.mjs',
 (re.compile(r'get defaultURL\(\) \{.*?\n  \}',re.S),'get defaultURL() {\n    return "chrome://browser/content/wren/start.html";\n  }'),
 ('AboutNewTabParent.sys.mjs','WrenStartParent.sys.mjs'),('AboutNewTabChild.sys.mjs','WrenStartChild.sys.mjs'),
 (re.compile(r'events: \{\s*DOMDocElementInserted.*?\n        \},',re.S),'events: {},'),
 (re.compile(r'\s*observers: \["intl:l10n-sources-changed"\],'),''))
# --- Wren's own right-click menus, and no customize mode
s=open(content+'/browser/browser.xhtml',encoding='utf-8').read(); assert s.count('context="toolbar-context-menu"')>3; open(content+'/browser/browser.xhtml','w',encoding='utf-8').write(s.replace('context="toolbar-context-menu"','context="wren-bar-menu"'))
edit(content+'/browser/places/browserPlacesViews.js',('popup.setAttribute("context", "placesContext");','popup.setAttribute("context", this._viewElt?.id == "PlacesToolbar" ? "wren-bar-menu" : "placesContext");'))
CM=re.compile(r'(?m)^(  (?:async )?enter\([^)]*\) \{\n)'); cm=subprocess.run(['grep','-rl','class CustomizeMode',tk,br],capture_output=True,text=True).stdout.split()[0]; edit(cm,(CM,r'\1    return;\n'))
# --- Google is the only search engine, without Mozilla's partner code
S=tk+'/moz-src/toolkit/components/search/SearchEngineSelector.sys.mjs'
edit(S,('e => !e.optional','e => e.identifier == "google"'),('JSON.stringify({ data: this.#configuration })','JSON.stringify({ data: wrenGoogle(this.#configuration) })'),
 ('    if (\n      !refinedSearchConfig.appDefaultEngineId ||','    refinedSearchConfig.appDefaultEngineId = "google"; refinedSearchConfig.appPrivateDefaultEngineId = undefined;\n    if (\n      !refinedSearchConfig.appDefaultEngineId ||'))
import subprocess as _sp
for f in _sp.run(['grep','-rlE',r'^  (async )?removalOfSearchEngineNotificationBox\(',br,tk],capture_output=True,text=True).stdout.split(): edit(f,(re.compile(r'(?m)^(  (?:async )?removalOfSearchEngineNotificationBox\([^)]*\) \{)'),r'\1\n    return;'))
open(S,'a').write('''
function wrenGoogle(list) {
  return list.map(r => r.recordType != "engine" || r.identifier != "google" ? r : { ...r, variants: [{ environment: { allRegionsAndLocales: true } }] });
}
''')
# --- screen sharing uses Wren's picker
edit(br+'/actors/WebRTCParent.sys.mjs',
 ('  let notification; // Used by action callbacks.','''  const wrenWindow = chromeDoc?.defaultView;
  if (sharingScreen && !reqAudioInput && !reqAudioOutput && promptBrowser == aBrowser && wrenWindow?.Wren?.pickShare && !videoInputDevices.some(d => d.canRequestOsLevelPrompt)) {
    if (!aActor.checkRequestAllowed(aRequest, principal, aBrowser)) {
      wrenShare(aActor, aBrowser, aRequest, principal, wrenWindow, originToShow || "this file");
    }
    return;
  }
  let notification; // Used by action callbacks.'''),
 ('function removePrompt(aBrowser, aCallId) {','''async function wrenShare(aActor, aBrowser, aRequest, principal, win, site) {
  const gone = () => !aActor.manager || aActor.manager.isClosed;
  let device = null;
  try { device = await win.Wren.pickShare(aBrowser, aRequest.callID, site, aRequest.videoInputDevices); } catch (e) { console.error("Wren share:", e); }
  if (gone()) { return; }
  if (!device) { aActor.denyRequest(aRequest); return; }
  Services.perms.addFromPrincipal(principal, "MediaManagerVideo", Services.perms.ALLOW_ACTION, Services.perms.EXPIRE_SESSION);
  aActor.activateDevicePerm(aRequest.windowID, device.mediaSource, device.rawId);
  if (!(await aActor.checkOSPermission(false, false, true))) { aActor.denyRequestNoPermission(aRequest); return; }
  aActor.sendAsyncMessage("webrtc:Allow", { callID: aRequest.callID, windowID: aRequest.windowID, devices: [String(device.deviceIndex)], suppressNotifications: false });
}

function removePrompt(aBrowser, aCallId) {
  aBrowser?.ownerDocument?.defaultView?.Wren?.endShare?.(null, aCallId);'''))
# --- tab box with memory use, and the translation service
edit(tk+'/moz-src/browser/components/tabbrowser/Tabbrowser.sys.mjs',('      tooltip.label = this.getTabTooltip(tab, true);','      tooltip.label = this.getTabTooltip(tab, true);\n      tooltip.ownerDocument.defaultView.Wren?.tabTip(tab, tooltip);'))
edit(content+'/browser/translations/selectTranslationsPanel.js',('    const translator = await Translator.create({\n      languagePair,\n      requestTranslationsPort: this.#requestTranslationsPort,','    const local = () => Translator.create({\n      languagePair,\n      requestTranslationsPort: this.#requestTranslationsPort,'),
 ('      activeRequestCapacity: 1,\n    });\n\n    return translator;','      activeRequestCapacity: 1,\n    });\n\n    return window.Wren ? window.Wren.translator(languagePair, local) : local();'))
# --- downloads: Wren's own list
edit(content+'/browser/browser-commands.js',('  downloadsUI() {','  downloadsUI() {\n    window.Wren?.show("downloads");\n    return;'))
edit(br+'/localization/en-US/browser/aboutLogins.ftl',(re.compile(r'^login-intro-description2 = .*$',re.M),'login-intro-description2 = Hush keeps your passwords on this computer and sends them nowhere. For extra protection, set a primary password in Settings, under Passwords and autofill.<a data-l10n-name="breach-alert-link"></a>'))
L=content+'/browser/aboutlogins/aboutLogins.html'; q=open(L,encoding='utf-8').read(); i=q.index('login-intro-instructions-fxa2'); j=q.rindex('<ul',0,i); q=q[:j]+'<ul hidden'+q[j+3:]; open(L,'w',encoding='utf-8').write(q)
# --- settings: leave out accounts, AI, promotions and other engines
F=content+'/browser/preferences/preferences.js'; q=open(F,encoding='utf-8').read()
for k in ('ai','experimental','moreFromMozilla','sync','personalizeSmartWindow'):
    a=re.search(r'\n  '+k+r': \{\n.*?\n  \},',q,re.S); blk=a.group(0); new=re.sub(r'\n    visible:.*?(?=\n    [a-zA-Z]+:|\n  \},)','',blk,flags=re.S); q=q.replace(blk,new[:-len('\n  },')]+'\n    visible: () => false,\n  },')
for g in ('"searchShortcuts",','"firefoxSuggest",','"ipprotection",','"recommendations",','"newsletter"','"browserLayout",'): assert g in q,g; q=q.replace(g,'',1)
assert '? "paneSync"' in q; q=q.replace('? "paneSync"','? "paneHome"'); open(F,'w',encoding='utf-8').write(q)
# --- passwords: fill the account used last when a site has several, and keep "offer to save" separate from filling in
edit(tk+'/modules/LoginManagerChild.sys.mjs',('        if (matchingLogins.length != 1) {','        matchingLogins.sort((a, b) => (b.timeLastUsed || 0) - (a.timeLastUsed || 0));\n        if (!matchingLogins.length) {'))
edit(tk+'/modules/LoginManagerPrompter.sys.mjs',(re.compile(r'(  promptTo(?:Save|Change)Password(?:WithUsernames)?\(\n(?:.*\n)*?  \) \{\n)'),r'\1    if (!Services.prefs.getBoolPref("wren.pw.offer", true)) {\n      return { dismiss() {} };\n    }\n'))
open(br+'/defaults/preferences/firefox.js','a').write(open(src+'/wren.pref.js').read())
F=br+'/localization/en-US/browser/browser.ftl'; q=open(F,encoding='utf-8').read(); q=q.replace('.placeholder = Search with { $name } or enter address','.placeholder = Search { $name } or type an address').replace('.placeholder = Search or enter address','.placeholder = Search Google or type an address'); q=re.sub(r'(?m)^(bookmarks-toolbar-empty-message =).*',r'\1 Bookmarks you save show up here.',q); open(F,'w',encoding='utf-8').write(q)
open(content+'/browser/screenshots/overlay/overlay.css','a').write('\n#face-container, .face-container { display: none !important; }\n')
# --- constants: no updater, telemetry or crash uploads, and none of Mozilla's private keys
c=[(re.compile(k+r':(\s|//[^\n]*\n)*true'),k+': false') for k in ['MOZ_OFFICIAL_BRANDING','MOZ_DATA_REPORTING','MOZ_TELEMETRY_REPORTING','MOZ_UPDATER','MOZ_CRASHREPORTER','MOZ_NORMANDY']]
if plat=='win': c+=[(re.compile(k+r':(\s|//[^\n]*\n)*true'),k+': false') for k in ['MOZ_MAINTENANCE_SERVICE','MOZ_UPDATE_AGENT']]
edit(tk+'/modules/AppConstants.sys.mjs',*c,(re.compile(r'MOZ_GOOGLE_SAFEBROWSING_API_KEY: ".*?"'),'MOZ_GOOGLE_SAFEBROWSING_API_KEY: "no-google-safebrowsing-api-key"'),(re.compile(r'MOZ_MOZILLA_API_KEY: ".*?"'),'MOZ_MOZILLA_API_KEY: "no-mozilla-api-key"'),
 ('MOZ_APP_BASENAME: "Firefox"','MOZ_APP_BASENAME: "Hush"'),('MOZ_APP_DISPLAYNAME_DO_NOT_USE: "Firefox"','MOZ_APP_DISPLAYNAME_DO_NOT_USE: "Hush"'))
# --- name and logo
open(content+'/browser/default-bookmarks.html','w').write('<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">\n<TITLE>Bookmarks</TITLE>\n<H1>Bookmarks</H1>\n<DL><p></DL><p>\n')
edit(tk+'/chrome/en-US/locale/en-US/places/places.properties',('BookmarksToolbarFolderTitle=Bookmarks Toolbar','BookmarksToolbarFolderTitle=Bookmarks bar'),(re.compile(r'BookmarksMenuFolderTitle=.*'),'BookmarksMenuFolderTitle=More bookmarks'),(re.compile(r'OtherBookmarksFolderTitle=.*'),'OtherBookmarksFolderTitle=Other bookmarks'))
edit(tk+"/localization/en-US/toolkit/branding/brandings.ftl",("-firefox-suggest-brand-name = Firefox Suggest","-firefox-suggest-brand-name = Suggestions"))
edit(br+'/localization/en-US/branding/brand.ftl',(re.compile(r'^(-brand-\S+-name|-brand-shorter-name) = .*$',re.M),r'\1 = Hush'),(re.compile(r'^-vendor-short-name = .*$',re.M),'-vendor-short-name = Hush'),(re.compile(r'^trademarkInfo = .*$',re.M),'trademarkInfo = Hush is built on Gecko, the open source engine made by Mozilla. It is not made or endorsed by Mozilla.'))
edit(br+'/chrome/en-US/locale/branding/brand.properties',('Mozilla Firefox','Hush'),('=Firefox','=Hush'))
edit(tk+'/localization/en-US/toolkit/branding/brandings.ftl',(re.compile(r'^(-firefox-home-brand-name|-firefoxview-brand-name|-firefoxlabs-brand-name|-screenshots-brand-name|-translations-brand-name) = Firefox ',re.M),r'\1 = Hush '))
for r,_,fs in os.walk(W):
    for f in fs:
        if f.endswith(('.ftl','appstrings.properties')) and 'branding' not in r:
            p=r+'/'+f; s=open(p,encoding='utf-8').read(); n=re.sub(r'\bMozilla Firefox\b|\bFirefox\b(?! (Relay|Monitor|Send|Sync|account))','Hush',s)
            if n!=s: open(p,'w',encoding='utf-8').write(n)
edit(content+'/browser/tabbrowser/opentabs.css',(re.compile(r'background: no-repeat light-dark\(.*?\)\);'),'background: light-dark(#fff, #171a19);'))
edit(content+'/browser/tabbrowser/opentabs-splitview.css',(re.compile(r'background: linear-gradient\(to bottom, light-dark.*?100%\);'),'background: light-dark(#fff, #171a19);'))
# Mozilla's mascot and Firefox artwork
BLANK={'svg':b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"/>'}
import base64; BLANK['png']=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==')
for r,_,fs in os.walk(W):
    for f in fs:
        e=f.rsplit('.',1)[-1]
        if e in BLANK and 'devtools' not in r and re.search(r'(^|[-_])(kit|fox|firefox)([-_.]|$)',f) and 'webkit' not in f: open(r+'/'+f,'wb').write(BLANK[e])
B=content+'/branding'
for f in ('tk/contentaccessible/illustrations/no-connection.svg','tk/contentaccessible/illustrations/security-error.svg','br/chrome/browser/skin/classic/browser/illustrations/tab-groups.svg','br/chrome/browser/skin/classic/browser/addons/extensions-panel-empty.svg','br/chrome/browser/skin/classic/browser/addons/extensions-panel-empty-onboarding.svg'): shutil.copy(src+'/branding/icon.svg',W+'/'+f)
for n,c in (('enabled','#176545'),('warning','#a8321f'),('disabled','#7d8682')): open(br+f'/chrome/browser/skin/classic/browser/trustpanel-graphic-{n}.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80" width="120" height="80"><path fill="{c}" d="M60 8l26 9v20c0 17-11 29-26 35-15-6-26-18-26-35V17z"/><path fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" d="'+('M49 40l8 8 15-16' if n=='enabled' else 'M60 26v18M60 54v.1' if n=='warning' else 'M50 30l20 20M70 30L50 50')+'"/></svg>')
def png(n,to): subprocess.run(['rsvg-convert','-w',str(n),'-h',str(n),src+('/branding/icon-small.svg' if n==16 else '/branding/icon.svg'),'-o',to],check=True)
for n in (16,32,48,64,128): png(n,f'{B}/icon{n}.png')
for f,n in (('about-logo.png',192),('about-logo@2x.png',384),('about-logo-private.png',192),('about-logo-private@2x.png',384),('about.png',236)): png(n,B+'/'+f)
shutil.copy(src+'/branding/icon.svg',B+'/about-logo.svg'); shutil.copy(src+'/branding/aboutDialog.css',B+'/aboutDialog.css')
word='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 172 48" width="172" height="48"><text x="86" y="37" text-anchor="middle" font-family="Segoe UI,system-ui,sans-serif" font-size="40" font-weight="600" fill="context-fill" style="fill:light-dark(#1f2422,#e9edeb)">Hush</text></svg>'
for f in ('about-wordmark.svg','firefox-wordmark.svg'): open(B+'/'+f,'w').write(word)
open(B+'/document_pdf.svg','w').write(open(src+'/branding/icon.svg').read())
for n in (16,32,48,64,128,256): png(n,f'{W}/i{n}.png')
subprocess.run(['convert']+[f'{W}/i{n}.png' for n in (16,32,48,64,128,256)]+[W+'/wren.ico'],check=True); shutil.copy(W+'/wren.ico',B+'/document.ico')
# --- about box: only things that are true of Wren
s=open(content+'/browser/aboutDialog.xhtml',encoding='utf-8').read(); g=open(out+'/application.ini').read(); gv=re.search(r'(?m)^Version=(.*)',g).group(1)
a=s.index('<html:div id="aboutDialogContainer">'); b=s.index('</html:div>',a)
s=s[:a]+f'''<html:div id="aboutDialogContainer">
    <html:img src="chrome://branding/content/about-logo@2x.png" width="104" height="104" alt=""/>
    <html:div><html:h1>Hush</html:h1><html:p>Version {VERSION}, on Gecko {gv}</html:p>
    <html:p>Built on Gecko, the open source engine made by Mozilla. Hush is not made or endorsed by Mozilla.</html:p>
    <label is="text-link" useoriginprincipal="true" href="about:license" value="Licenses"/></html:div>
  '''+s[b:]
s=s.replace('  <script src="chrome://browser/content/aboutDialog.js"/>\n',''); open(content+'/browser/aboutDialog.xhtml','w',encoding='utf-8').write(s)
GREEN=''':root { font-family: system-ui, "Segoe UI", sans-serif !important; --background-color-canvas: light-dark(#fff, #171a19) !important; } :is(button, input, select, textarea) { font-family: inherit; }
:root { --button-border-radius: 99px !important; --border-radius-small: 9px !important; --border-radius-medium: 14px !important; --border-radius-large: 16px !important; --input-text-border-radius: 15px !important; }
:root, :host { --color-accent-primary: light-dark(#176545, #7fd0ab) !important; --color-accent-primary-hover: light-dark(#1b563e, #93d3b6) !important; --color-accent-primary-active: light-dark(#154532, #a9dec6) !important; --color-accent-primary-selected: light-dark(#176545, #7fd0ab) !important; }\n'''
open(tk+'/chrome/toolkit/skin/classic/global/in-content/common.css','a').write('\n'+GREEN)
# --- pack
jar(tk,out+'/omni.ja',planT); jar(br,out+'/browser/omni.ja',planB)
ini=open(out+'/application.ini').read(); ini=re.sub(r'(?m)^;.*\n','',ini); ini=re.sub(r'Vendor=.*','Vendor=Hush',ini); ini=re.sub(r'BuildID=.*','BuildID='+STAMP,ini); ini=re.sub(r'(?m)^Name=.*','Name=Hush',ini); ini=re.sub(r'RemotingName=.*','RemotingName=hush\nUAName=Firefox',ini); ini=re.sub(r'\[Crash Reporter\][\s\S]*?(?=\[AppUpdate)','',ini); ini=re.sub(r'\[AppUpdate\][\s\S]*','',ini)
open(out+'/browser/application.ini','w').write(ini); open(out+'/application.ini','w').write(ini)
os.makedirs(out+'/blocker',exist_ok=True); shutil.copy(src+'/ubo.xpi',out+'/blocker/ublock-origin.xpi')
drop=['crashreporter','crashreporter.exe','crashhelper.exe','crashhelper','updater','updater.exe','updater.ini','update-settings.ini','maintenanceservice.exe','maintenanceservice_installer.exe','default-browser-agent.exe','pingsender','pingsender.exe','nmhproxy.exe','desktop-launcher','private_browsing.exe','private_browsing.VisualElementsManifest.xml','uninstall','install.log','installation_telemetry.json','precomplete','removed-files','firefox.exe.sig','browser/confused_fox.pdf','defaults/pref/channel-prefs.js','onnxruntime.dll','mozinference.dll','libonnxruntime.so','libmozinference.so']  # the last ones run local AI models
shutil.rmtree(out+'/distribution',ignore_errors=True)
for d in drop:
    p=out+'/'+d
    if os.path.isdir(p): shutil.rmtree(p)
    elif os.path.exists(p): os.remove(p)
if plat!='mac': os.makedirs(out+'/defaults/pref',exist_ok=True); open(out+'/defaults/pref/channel-prefs.js','w').write('pref("app.update.channel", "release");\n')
if plat=='lin':
    import linux; linux.finish(out,W,src)
if plat=='mac':
    import mac; mac.finish(app,W,VERSION,STAMP,src)
if plat=='win':
    for f in glob.glob(here+'/vcrt/*.dll'): shutil.copy(f,out)  # Microsoft's C++ runtime, which not every PC has
    import winexe; winexe.finish(out,W,VERSION,STAMP)
print('built',out)
