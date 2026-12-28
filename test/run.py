"""Drives the real program.   python3 test/run.py <built folder> [folder for pictures]"""
import atexit,sys,os,json,shutil,time,threading,http.server,socket,subprocess,re,urllib.parse
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from mn import M as M0
APP=os.path.abspath(sys.argv[1]); PIC=sys.argv[2] if len(sys.argv)>2 else None; T='/tmp/wrentest'; shutil.rmtree(T,ignore_errors=True); os.makedirs(T+'/old'); os.makedirs(T+'/dl'); P=T+'/prof'; OLD=T+'/old'
NAMES=['Harbour news','Recipes','Weather','Mail','Maps','Music','Travel notes','Bank help','Photos','Library']; got=[]; wx=[]; wxbad=[]; DATA=bytes(3000000); ranges=[]; posts=[]
class H(http.server.BaseHTTPRequestHandler):
    protocol_version='HTTP/1.1'
    def out(s,b,h={},c=200):
        s.send_response(c); [s.send_header(k,v) for k,v in {'content-type':'text/html; charset=utf-8','content-length':str(len(b)),**h}.items()]; s.end_headers(); s.wfile.write(b)
    def do_GET(s):
        got.append(s.headers.get('user-agent')); p=s.path
        try:
            if p=='/slow':
                r=s.headers.get('range'); a=int(re.search(r'(\d+)',r).group(1)) if r else 0; ranges.append(a)
                s.send_response(206 if r else 200); [s.send_header(k,v) for k,v in {'etag':'"x"','accept-ranges':'bytes','content-type':'application/octet-stream','content-disposition':'attachment; filename="film.bin"','content-length':str(len(DATA)-a)}.items()]
                if r: s.send_header('content-range',f'bytes {a}-{len(DATA)-1}/{len(DATA)}')
                s.end_headers()
                for i in range(a,len(DATA),15000): s.wfile.write(DATA[i:i+15000]); time.sleep(.02)
                return
            if p.startswith('/f/'): return s.out(b'hello',{'content-disposition':'attachment; filename="%s"'%p[3:],'content-type':'application/pdf' if p.endswith('pdf') else 'application/octet-stream'})
            if p.startswith('/login'): return s.out(b'<title>Sign in</title><h1>Sign in</h1><form action="/in" method=get><input id=u name=u autocomplete=username><input id=p name=p type=password><button>Go</button></form>')
            if p.startswith('/wx/find'): return s.out(json.dumps({'results':[{'name':'Lisbon','admin1':'Lisbon','country':'Portugal','latitude':38.71667,'longitude':-9.13333},{'name':'Lisbon','admin1':'Ohio','country':'United States','latitude':40.772,'longitude':-80.768}]} if 'lisb' in p.lower() else {}).encode(),{'content-type':'application/json'})
            if p.startswith('/wx/forecast'): wx.append(p); return s.out(json.dumps({'current':{'time':'2026-12-26T15:00','temperature_2m':14.4,'apparent_temperature':12.6,'weather_code':2,'is_day':1,'wind_speed_10m':18.3},'daily':{'time':[time.strftime('%Y-%m-%d',time.localtime(time.time()+k*86400)) for k in range(6)],'weather_code':[2,61,95,71,0,45],'temperature_2m_max':[15,13,12,2,9,10],'temperature_2m_min':[8,9,7,-3,1,4]}}).encode(),{'content-type':'application/json'},500 if wxbad else 200)
            if p=='/es': return s.out('<html lang=es><title>Libros</title><body style="font:18px system-ui;margin:50px"><h1>Libros</h1><p>La biblioteca del pueblo abre todos los días a las nueve de la mañana.'.encode())
            if p=='/tall': return s.out(b'<title>Tall</title><body style="margin:0;height:3000px;background:linear-gradient(#cde,#edc)"><h1>Tall</h1>')
            if p=='/share': return s.out(b'<title>Meeting</title><h1>Meeting</h1><button id=b onclick="navigator.mediaDevices.getDisplayMedia({video:true}).then(s=>document.title=\'ok \'+s.getVideoTracks().length,e=>document.title=\'no \'+e.name)" style="width:300px;height:100px">share</button>')
            i=int(''.join(c for c in p if c.isdigit()) or 0); s.out(f'''<!doctype html><title>{NAMES[i%10]}</title><link rel=icon href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'><circle cx='8' cy='8' r='7' fill='hsl({i*47%360} 60% 45%)'/></svg>"><body style="font:18px system-ui;margin:50px"><h1>{NAMES[i%10]}</h1><p>Some text. <a href="/{i+1}">next page</a>'''.encode())
        except (BrokenPipeError,ConnectionResetError): pass
    def do_POST(s):
        b=json.loads(s.rfile.read(int(s.headers['content-length']))); h={k.lower():v for k,v in s.headers.items()}; posts.append((s.path,h,b)); bad='bad-key' in str(h); x='The house <b> & more'
        r={'google':{'data':{'translations':[{'translatedText':x}]}},'microsoft':[{'translations':[{'text':x,'to':'en'}]}],'deepl':{'translations':[{'text':x}]}}[s.path.split('/')[-1]]; s.out(b'{}' if bad else json.dumps(r).encode(),{'content-type':'application/json'},403 if bad else 200)
    def log_message(*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),H); port=srv.server_address[1]; threading.Thread(target=srv.serve_forever,daemon=True).start(); U=lambda p,h='localhost': f'http://{h}:{port}{p}'
out={}
def proxy(): # everything the program itself asks for ends here and is written down
    s=socket.socket(); s.bind(('127.0.0.1',0)); s.listen(200); out['port']=s.getsockname()[1]
    while True:
        c,_=s.accept()
        def h(c=c):
            try: l=c.recv(4000).split(b'\r\n')[0].decode().split(' ')[1]; out.setdefault('seen',{}).setdefault(l.split('?')[0][:80],0); c.sendall(b'HTTP/1.1 502 no\r\ncontent-length: 0\r\n\r\n')
            except Exception: pass
            c.close()
        threading.Thread(target=h,daemon=True).start()
threading.Thread(target=proxy,daemon=True).start(); time.sleep(.2)
now=int(time.time()*1000); icon=lambda c:"data:image/svg+xml,"+urllib.parse.quote(f"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'><circle cx='8' cy='8' r='7' fill='{c}'/></svg>")
json.dump({'settings':{'welcome':'Hello Sam','theme':'light','sleepMins':10,'bar':True,'https':False},'folders':[{'id':5,'t':'Daily','p':0},{'id':6,'t':'Deep','p':5}],'bookmarks':[{'id':1,'u':U('/0'),'t':'Harbour news','f':5},{'id':2,'u':U('/4'),'t':'Maps & more <b>','f':0},{'id':3,'u':U('/1'),'t':'Recipes','f':0},{'id':4,'u':U('/9'),'t':'Library','f':6}],'icons':{f'localhost:{port}':icon('#c33')},'history':[{'u':U(f'/{i}'),'t':NAMES[i%10],'d':now-i*7200000,'n':1} for i in range(24)]},open(OLD+'/wren.json','w'))
json.dump({'list':[{'id':'a','k':f'localhost:{port}','url':U(''),'u':'old@example.com','p':'one','at':now-9000000},{'id':'c','k':f'localhost:{port}','url':U(''),'u':'sam@example.com','p':'two','at':now-1000},{'id':'b','k':'bank.example','url':'https://bank.example','u':'sam, jr','p':'three','at':now}],'never':['shop.example']},open(OLD+'/passwords.dat','w'))
os.environ.update(WREN_OLD=OLD,WREN_OLD_PLAIN='1')
class M(M0):
    def __init__(s,*a,**k): atexit.register(lambda:[getattr(s,x).kill() for x in ('p','x') if hasattr(s,x)]); super().__init__(*a,**k)
    def focus(s): # a desktop gives a new window the keyboard; a bare test screen does not
        env={**os.environ,'DISPLAY':s.disp}
        for w in subprocess.run(['xdotool','search','--onlyvisible','--name','Hush'],env=env,capture_output=True,text=True).stdout.split(): subprocess.run(['xdotool','windowfocus',w],env=env)
    def pic(s,n):
        if PIC: time.sleep(.5); s.shot(f'{PIC}/{n}.png')
    def wait(s,js,*a,t=9,what=''):
        e=time.time()+t; v=None
        while time.time()<e:
            try: v=s.js(js,*a)
            except Exception as x: v=None; err=x
            if v: return v
            time.sleep(.1)
        raise Exception('timed out: '+(what or js[:140])+(' '+str(err)[:300] if 'err' in dir() else ''))
def start():
    os.makedirs(P,exist_ok=True); open(P+'/user.js','w').write(''.join(f'user_pref({json.dumps(k)},{json.dumps(v)});\n' for k,v in {'network.proxy.type':1,'network.proxy.http':'127.0.0.1','network.proxy.http_port':out['port'],'network.proxy.ssl':'127.0.0.1','network.proxy.ssl_port':out['port'],'network.proxy.no_proxies_on':'localhost, 127.0.0.1','browser.download.dir':T+'/dl','browser.download.folderList':2,'signon.autofillForms.http':True,'remote.prefs.recommended':False,'toolkit.cosmeticAnimations.enabled':False}.items()))
    t=time.time(); m=M(APP,P); m.wait('return !!window.Wren?.core.started'); m.took=time.time()-t; m.js('document.documentElement.removeAttribute("remotecontrol"); for (const k of ["signon.autofillForms","signon.rememberSignons"]) Services.prefs.setBoolPref(k,true)'); m.focus(); return m
GO='gBrowser.selectedBrowser.loadURI(Services.io.newURI(args[0]),{triggeringPrincipal:Services.scriptSecurityManager.getSystemPrincipal()})'
def go(m,p): m.js(GO,U(p) if p.startswith('/') else p); m.wait('return gBrowser.currentURI.spec===args[0] && !gBrowser.selectedTab.hasAttribute("busy")',U(p) if p.startswith('/') else p)
def fresh(m,p): m.js('gBrowser.selectedTab=gBrowser.addTrustedTab("about:blank")'); go(m,p)
def page(m,code,*a): # run in the page
    m.c('Marionette:SetContext',{'value':'content'}); 
    try:
        hs=m.c('WebDriver:GetWindowHandle')
        return m.c('WebDriver:ExecuteScript',{'script':code,'args':list(a)})['value']
    finally: m.c('Marionette:SetContext',{'value':'chrome'})
def tab(m): # point the page-side driver at the selected tab
    h=m.js('const {NavigableManager:N}=ChromeUtils.importESModule("chrome://remote/content/shared/NavigableManager.sys.mjs"); return N.getIdForBrowser(gBrowser.selectedBrowser)'); m.c('WebDriver:SwitchToWindow',{'handle':h})
ok=bad=0
def test(n):
    def d(f):
        global ok,bad
        try: f(); ok+=1; print('  ok  ',n)
        except Exception as e: bad+=1; print('  FAIL',n,'\n      ',type(e).__name__,str(e)[:700]); m.js('Wren.hide()')
        time.sleep(.35)
    return d
OV='const D=Wren.view.contentDocument; '
def panel(m,t):
    try: m.wait('return Wren.type===args[0] && !Wren.pop.hasAttribute("wren-wait") && Wren.pop.state==="open"',t,t=5)
    except Exception: raise Exception(t+str(m.js('return [Wren.type,Wren.pop?.state,Wren.pop?.hasAttribute("wren-wait"),Wren.view.contentWindow?.wren?.ready,document.activeElement?.id,gBrowser.currentURI.spec]')))
def signin(u,p):
    time.sleep(1); x,y=m.js('const r=gBrowser.selectedBrowser.getBoundingClientRect(); return [Math.round(r.left+80),Math.round(r.top+72)]'); m.click(x,y); time.sleep(.2); m.key('ctrl+a'); m.type(u); m.key('Escape'); m.key('Tab'); m.key('ctrl+a'); m.type(p); m.key('Return'); time.sleep(.6)
def click(m,sel): # a real mouse click on something in the browser window
    x,y=m.js('const r=document.querySelector(args[0]).getBoundingClientRect(); return [Math.round(r.left+r.width/2),Math.round(r.top+r.height/2)]',sel); m.click(x,y)
m=start(); print('first start %.1f s'%m.took)
@test('everything moves over from Wren 2')
def _():
    v=m.wait('return Services.prefs.getStringPref("wren.moved","")||null',t=25); assert v=='4 bookmarks, 24 pages of history, 3 passwords',v
    t=m.js('const {folders,bookmarks}=await Wren.core.marks(); return [folders.map(f=>f.t),bookmarks.map(b=>[b.t,folders.find(f=>f.id===b.f)?.t||""])]'); assert t==[['Daily','Deep'],[['Library','Deep'],['Harbour news','Daily'],['Maps & more <b>',''],['Recipes','']]],t
    assert m.js('return Services.logins.getLoginSavingEnabled("https://shop.example")')==False; m.pic('01')
    assert os.path.exists(OLD+'/wren.json') and os.path.exists(OLD+'/passwords.dat')
@test('the engine names itself Firefox, and Google is the only search')
def _():
    go(m,'/2'); assert re.search(r'Gecko/20100101 Firefox/162\.0$',got[-1]),got[-1]
    v=m.js('const {SearchService:S}=ChromeUtils.importESModule("moz-src:///toolkit/components/search/SearchService.sys.mjs"); await S.init(); return [(await S.getVisibleEngines()).map(e=>e.name),S.defaultEngine.getSubmission("a b").uri.spec]'); assert v[0]==['Google'] and v[1].startswith('https://www.google.com/search') and 'firefox' not in v[1],v
    assert 'Google' in m.js('return document.querySelector("#urlbar .urlbar-input").placeholder')
@test('sizes and order of the toolbar')
def _():
    v=m.js('return ["TabsToolbar","nav-bar","PersonalToolbar"].map(i=>document.getElementById(i).getBoundingClientRect().height)'); assert v==[30,32,26],v
    ids=['back-button','forward-button','stop-reload-button','wren-history','wren-split','wren-save','urlbar-container','ublock0_raymondhill_net-browser-action','wren-downloads','wren-shot','PanelUI-menu-button']; x=m.js('return args[0].map(i=>document.getElementById(i).getBoundingClientRect()).map(r=>r.width?r.left:-1)',ids); assert x==sorted(x) and x[0]>=0,x
@test('close button on the right of every tab, always there')
def _():
    m.js('for(const i of [1,2,3]) gBrowser.addTrustedTab(args[0]+i)',U('/')); time.sleep(1); v=m.js('return gBrowser.tabs.map(t=>{const a=t.querySelector(".tab-background").getBoundingClientRect(),b=t.querySelector(".tab-close-button").getBoundingClientRect();return [a.right-b.right,b.width,a.width]})'); assert all(0<=a<8 and b==18 for a,b,_ in v),v; m.pic('02')
    n=m.js('return gBrowser.tabs.length'); click(m,'.tabbrowser-tab:last-of-type .tab-close-button'); m.wait('return gBrowser.tabs.length===args[0]',n-1)
@test('bookmarks bar shows folders and pages, opens them')
def _():
    v=m.js('return [...document.getElementById("PlacesToolbarItems").children].map(x=>x.getAttribute("label"))'); assert v==['Daily','Maps & more <b>','Recipes'],v; click(m,'#PlacesToolbarItems > .bookmark-item:nth-child(3)'); m.wait('return gBrowser.currentURI.spec===args[0]',U('/1'))
@test('save a bookmark, pick a folder, edit, remove')
def _():
    go(m,'/6'); click(m,'#wren-save'); panel(m,'bookmark'); m.pic('03'); assert m.js(OV+'return D.activeElement.id')=='mname'
    m.js(OV+'const s=D.querySelector("#mfold"); s.value=[...s.options].find(o=>/Daily/.test(o.text)).value; s.dispatchEvent(new D.defaultView.Event("change",{bubbles:true}))'); m.wait('const t=await Wren.core.marks(); return t.folders.find(f=>f.id===t.bookmarks.find(b=>b.t==="Travel notes")?.f)?.t==="Daily"'); m.key('Escape'); m.wait('return !Wren.type')
    assert m.js('return document.getElementById("wren-save").hasAttribute("on")'); time.sleep(.4); m.key('ctrl+d'); panel(m,'bookmark'); m.js(OV+'D.querySelector("#mdel").click()'); m.wait('return !Wren.type && !(await Wren.core.markOf(args[0]))',U('/6')); m.wait('return !document.getElementById("wren-save").hasAttribute("on")')
@test('bookmarks page: rename, move, delete and undo, new folder')
def _():
    m.key('ctrl+shift+o'); m.wait('return gBrowser.currentURI.spec==="about:bookmarks" && gBrowser.contentDocument.querySelectorAll(".item").length===3'); m.pic('04'); D='const D=gBrowser.contentDocument,W=gBrowser.contentWindow,C=(s)=>D.querySelector(s).click(); '
    assert m.js(D+'return D.title')=='Bookmarks'; m.js(D+'const i=[...D.querySelectorAll(".item")].find(x=>/Recipes/.test(x.textContent)); i.querySelector("[data-act=edit]").click(); D.querySelector("form [name=t]").value="Food"; D.querySelector("form .main").click()'); m.wait('return (await Wren.core.marks()).bookmarks.some(b=>b.t==="Food")')
    ids=m.js('const t=await Wren.core.marks(); return [t.bookmarks.find(b=>b.t==="Food").id,t.bookmarks.find(b=>/Maps/.test(b.t)).id,t.folders.find(f=>f.t==="Daily").id,t.folders.find(f=>f.t==="Deep").id]')
    m.js('await Wren.cmd("moveMarks",{ids:[args[0]],f:0,before:args[1]})',ids[0],ids[1]); assert m.js('return (await Wren.core.marks()).bookmarks.filter(b=>!b.f).map(b=>b.t)')==['Food','Maps & more <b>']; assert m.js('return await Wren.cmd("moveMarks",{ids:[args[0]],f:args[1]})',ids[2],ids[3])=={'bad':True}
    m.wait(D+'return D.querySelectorAll(".item").length===3'); m.js(D+'const i=[...D.querySelectorAll(".item")].find(x=>/Daily/.test(x.textContent)); i.querySelector("[data-act=del]").click()'); m.wait('return (await Wren.core.marks()).folders.length===0'); m.wait(D+'const b=D.querySelector("#note button"); return b?(b.click(),true):false'); m.wait('const t=await Wren.core.marks(); return t.folders.length===2 && t.bookmarks.length===4 && t.folders.find(f=>f.t==="Deep").p===t.folders.find(f=>f.t==="Daily").id')
    m.js(D+'C("[data-act=newfolder]")'); m.wait(D+'const i=D.querySelector("form input"); if(!i) return false; i.value="Later"; D.querySelector("form .main").click(); return true'); m.wait('return (await Wren.core.marks()).folders.some(f=>f.t==="Later")')
@test('history list and page, remove one')
def _():
    fresh(m,'/2'); time.sleep(.4); click(m,'#wren-history'); panel(m,'history'); m.pic('05'); n=m.js(OV+'return D.querySelectorAll(".item").length'); assert n>20; assert m.js(OV+'return D.querySelectorAll(".lab").length')>=2; m.js(OV+'D.querySelector(".item [data-c=unvisit]").click()'); m.wait(OV+'return D.querySelectorAll(".item").length===args[0]',n-1); m.js(OV+'D.querySelector(".item .open").click()'); m.wait('return !Wren.type')
@test('downloads: list, pause, continue, clear')
def _():
    go(m,'/3'); m.js('Wren.core.SET && Services.prefs.setBoolPref("wren.downloads.show",true); openTrustedLinkIn(args[0],"current")',U('/f/report.zip')); panel(m,'downloads'); m.wait(OV+'return /report\\.zip/.test(D.body.textContent) && !D.querySelector(".prog")')
    m.js('openTrustedLinkIn(args[0],"current")',U('/slow')); m.wait(OV+'return !!D.querySelector(".prog")'); time.sleep(.5); m.pic('06'); m.js(OV+'D.querySelector("[data-c=dlPause]").click()'); m.wait(OV+'return /Paused/.test(D.body.textContent)'); m.js(OV+'D.querySelector("[data-c=dlPause]").click()'); m.wait(OV+'return !D.querySelector(".prog")',t=15); assert len(ranges)==2 and ranges[1]>0,ranges; assert os.path.getsize(T+'/dl/film.bin')==len(DATA)
    m.js(OV+'D.querySelector("[data-c=dlClear]").click()'); m.wait(OV+'return !D.querySelector(".item") && /Nothing downloaded/.test(D.body.textContent)'); m.js('Wren.hide()'); assert os.path.exists(T+'/dl/film.bin'); assert m.js('return !Wren.core.downloads(false).length')
@test('passwords fill in without a click, latest account first')
def _():
    fresh(m,'/login'); tab(m); e=time.time()+6
    while time.time()<e and page(m,'return document.getElementById("p").value')!='two': time.sleep(.1)
    assert page(m,'return [u.value,p.value]')==['sam@example.com','two'],page(m,'return [u.value,p.value]')
@test('password offered after signing in, and not when switched off')
def _():
    fresh(m,'/login?2'); tab(m); signin('new@example.com','secret9'); m.wait('return PopupNotifications.getNotification("password")?.dismissed===false',t=8); m.pic('07'); m.js('PopupNotifications.getNotification("password").remove(); await Wren.core.set({k:"savePw",v:false})')
    fresh(m,'/login?3'); tab(m); signin('n2@example.com','secret8'); time.sleep(1.5); assert m.js('return !PopupNotifications.getNotification("password")'); m.js('await Wren.core.set({k:"savePw",v:true})')
@test('passwords page: show, edit, copy, delete, import')
def _():
    open(T+'/p.csv','w').write('name,url,username,password\nx,https://shop.example/a,"a,b","q""1"\n'); m.js('Wren.own("passwords")'); D='const D=gBrowser.contentDocument; '; m.wait(D+'return D.querySelectorAll(".item").length===3'); m.pic('08'); m.js(D+'[...D.querySelectorAll(".item")].find(x=>/bank/.test(x.textContent)).querySelector("[data-act=show]").click()'); m.wait(D+'return D.querySelector("code")?.textContent==="three"')
    assert m.js('return (await Wren.core.pwRead(args[0])).n',T+'/p.csv')==1; m.wait(D+'return D.querySelectorAll(".item").length===4'); assert m.js('const l=(await Wren.core.pwList()).list.find(x=>x.k==="shop.example"); await Wren.core.pwEdit({id:l.id,u:"z",p:"9"}); return await Wren.core.pwShow(l.id)')=='9'
    m.js('const l=(await Wren.core.pwList()).list.find(x=>x.k==="shop.example"); await Wren.core.pwCopy({id:l.id,what:"p"}); Wren.core.wipeClipboard("9"); await Wren.core.pwRemove(l.id)'); m.wait(D+'return D.querySelectorAll(".item").length===3')
@test('settings change what they say')
def _():
    m.key('ctrl+comma'); D='const D=gBrowser.contentDocument; '; m.wait(D+'return gBrowser.currentURI.spec==="about:settings" && !!D.querySelector("[data-set=theme]")'); m.pic('09'); S='const e=D.querySelector("[data-set="+args[0]+"]"); if(e.type==="checkbox") e.click(); else {e.value=args[1]; e.dispatchEvent(new D.defaultView.Event("change",{bubbles:true}))}'
    m.js(D+S,'bar',0); m.wait('return document.getElementById("PersonalToolbar").getBoundingClientRect().height===0'); m.js(D+S,'bar',0); m.wait('return document.getElementById("PersonalToolbar").getBoundingClientRect().height===26'); m.js(D+S,'theme','dark'); m.wait('return matchMedia("(prefers-color-scheme:dark)").matches'); m.pic('10')
    assert m.js(D+'return !D.querySelector("[data-set=text]")'); m.js(D+S,'shields',0); m.wait('const {AddonManager:A}=ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs"); return !(await A.getAddonByID("uBlock0@raymondhill.net")).isActive'); m.js(D+S,'shields',0); m.wait('const {AddonManager:A}=ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs"); return (await A.getAddonByID("uBlock0@raymondhill.net")).isActive')
    m.js('Wren.cmd("report")'); r=m.js('return Wren.core.report()'); assert r.startswith('Hush '+(os.environ.get('HUSH_VERSION') or '4.2.0')+', Gecko 162.0'),r[:200]; assert 'example.com' not in r
@test('menu, zoom, tab search, reopen')
def _():
    fresh(m,'/1'); click(m,'#PanelUI-menu-button'); panel(m,'menu'); m.pic('11'); m.js(OV+'D.querySelectorAll("[data-c=zoom]")[2].click()'); m.wait(OV+'return /110%/.test(D.body.textContent)'); m.js('Wren.cmd("zoom",0)'); m.wait('return ZoomManager.zoom===1'); click(m,'#PanelUI-menu-button'); m.wait('return !Wren.type'); time.sleep(.4); assert m.js('return PanelUI.panel?.state!=="open"')
    m.key('ctrl+shift+a'); panel(m,'tabs'); m.type('weath'); m.wait(OV+'return D.querySelectorAll(".item").length>=1 && /Weather/.test(D.querySelector(".item").textContent)'); m.pic('12'); m.key('Return'); m.wait('return !Wren.type')
MOCK='const {TranslationsParent:T}=ChromeUtils.importESModule("resource://gre/actors/TranslationsParent.sys.mjs"); const recs=[]; for(const l of ["es","fr","de","ar"]) for(const [a,b] of [[l,"en"],["en",l]]) for(const [k,n] of [["model","model."+a+b+".bin"],["lex","lex."+a+b+".bin"],["vocab","vocab."+a+b+".spm"]]) recs.push({id:a+b+k,name:n,sourceLanguage:a,targetLanguage:b,version:"3.0",fileType:k,architecture:"tiny",decompressedHash:"x",decompressedSize:10,attachment:{size:10,hash:"x",filename:n,location:n,mimetype:"x"}}); const c=l=>({on(){},get:async()=>l,attachments:{async isDownloaded(){return true},async download(){return {buffer:new ArrayBuffer(8)}}}}); T.applyTestingMocks({useMockedTranslator:true,translationModelsRemoteClient:c(recs),translationsWasmRemoteClient:c([{id:"w",name:"bergamot-translator",version:"4.0",fx_release:"release",revision:"1",attachment:{size:8}}])})'
BUB='const T=document.getElementById("select-translations-panel"), a=document.getElementById("select-translations-panel-text-area"), f=document.getElementById("select-translations-panel-from"), t=document.getElementById("select-translations-panel-to"); '
@test('translate a word or a selection, in a bubble, without a website')
def _():
    m.js(MOCK); before=set(out.get('seen',{})); fresh(m,'/es'); n=m.js('return gBrowser.tabs.length'); x,y=m.js('const r=gBrowser.selectedBrowser.getBoundingClientRect(); return [r.left,r.top]'); env={**os.environ,'DISPLAY':m.disp}; X=lambda *a: subprocess.run(['xdotool',*map(str,a)],env=env); X('mousemove',int(x+51),int(y+130),'mousedown',1)
    for i in range(20,460,40): X('mousemove',int(x+51+i),int(y+130)); time.sleep(.03)
    X('mouseup',1); time.sleep(.3); tab(m); page(m,'if(!String(getSelection())) getSelection().selectAllChildren(document.querySelector("p"))'); m.click(int(x+90),int(y+130),3); m.wait('return document.getElementById("contentAreaContextMenu").state==="open"'); lab=m.js('return document.getElementById("wren-translate").getAttribute("label")'); tab(m); assert lab.startswith('Translate “La biblioteca'),(lab,'selected on the page:',page(m,'return String(getSelection())'),m.js('return [gContextMenu.selectedText,Wren.word,Wren.inside]')); m.js('document.getElementById("contentAreaContextMenu").activateItem(document.getElementById("wren-translate"))')
    m.wait(BUB+'return T.state==="open" && /BIBLIOTECA/.test(a.value)',t=20); m.pic('14'); assert m.js(BUB+'return [f.value,t.value]')==['es','en']; b=m.js(BUB+'const r=T.getOuterScreenRect(); return [r.left,r.top,r.width,r.height]'); assert b[2]<380 and b[3]<330 and abs(b[1]-(y+130))<60,b
    m.js('document.getElementById("select-translations-panel-copy-button").click()'); time.sleep(.3); assert 'BIBLIOTECA' in subprocess.run(['xclip','-selection','clipboard','-o'],env=env,capture_output=True,text=True,timeout=5).stdout if shutil.which('xclip') else True
    m.js(BUB+'t.value="fr"; t.dispatchEvent(new CustomEvent("command",{bubbles:true}))'); m.wait(BUB+'return /to fr|FR|BIBLIOTECA/.test(a.value) && t.value==="fr"',t=15); m.key('Escape'); m.wait(BUB+'return T.state==="closed"'); assert m.js('return gBrowser.tabs.length')==n
    m.click(int(x+90),int(y+75),3); m.wait('return document.getElementById("contentAreaContextMenu").state==="open"'); lab=m.js('return document.getElementById("wren-translate").getAttribute("label")'); assert lab=='Translate “Libros”',lab; m.js('document.getElementById("contentAreaContextMenu").activateItem(document.getElementById("wren-translate"))'); m.wait(BUB+'return T.state==="open" && /LIBROS/.test(a.value) && f.value==="es"',t=20); m.pic('32'); m.key('Escape'); m.wait(BUB+'return T.state==="closed"')
    assert not [k for k in set(out.get('seen',{}))-before if 'google' in k]
NT='const D=gBrowser.contentDocument; '
def ntab(m): m.js('gBrowser.selectedTab=gBrowser.addTrustedTab("about:newtab")'); m.wait('return gBrowser.currentURI.spec==="about:newtab"&&!gBrowser.selectedTab.hasAttribute("busy")'); tab(m); time.sleep(.5)
def at(m,sel,k=0): r=page(m,'const r=document.querySelectorAll(arguments[0])[arguments[1]].getBoundingClientRect(); return [r.left+r.width/2,r.top+r.height/2]',sel,k); x,y=m.js('const r=gBrowser.selectedBrowser.getBoundingClientRect(); return [r.left,r.top]'); m.click(int(x+r[0]),int(y+r[1])); time.sleep(.3)
@test('new tab and start page are completely empty')
def _():
    m.key('ctrl+t'); time.sleep(.8); assert m.js('return [gBrowser.currentURI.spec,gURLBar.value,document.activeElement===gURLBar.inputField||gURLBar.focused,gBrowser.selectedTab.label]')==['chrome://browser/content/wren/start.html','',True,'New Tab'],m.js('return [gBrowser.currentURI.spec,gURLBar.value,gURLBar.focused,gBrowser.selectedTab.label]'); m.pic('21'); assert m.js('return gBrowser.contentDocument.body.childNodes.length+gBrowser.contentDocument.body.textContent.trim()')=='0'; m.type('localhost:%d/4'%port); m.key('Return'); m.wait('return gBrowser.currentURI.spec===args[0]',U('/4'))
    m.js('window.Nw=OpenBrowserWindow()'); v=m.wait('return Nw.gBrowser?.currentURI?.spec&&Nw.gBrowser.currentURI.spec!=="about:blank"&&Nw.Wren?.core&&[Nw.gBrowser.currentURI.spec,Nw.gBrowser.selectedTab.label]',t=15); m.js('Nw.close()'); assert v==['chrome://browser/content/wren/start.html','New Tab'],v; time.sleep(.5); m.focus()
@test('no gaps around the address bar')
def _():
    fresh(m,'/2'); v=m.js('return [...document.querySelectorAll("#nav-bar-customization-target > *, #PanelUI-button")].map(x=>x.getBoundingClientRect()).filter(r=>r.width).map(r=>[r.left,r.right])'); g=[round(b[0]-a[1],1) for a,b in zip(v,v[1:])]; W=m.js('return [document.getElementById("urlbar").getBoundingClientRect().width,innerWidth]'); print('       address bar %d of %d, gaps %s'%(*W,g)); assert max(g)<=1 and v[0][0]<=3 and W[1]-v[-1][1]<=3,(g,v[0],v[-1])
@test('websites may ask for notifications, and the connection starts only then')
def _():
    fresh(m,'/1'); tab(m); assert page(m,'return Notification.permission')=='default'; A='const p=Services.scriptSecurityManager.createContentPrincipal(Services.io.newURI("https://chat.example"),{}); '; C='return Services.prefs.getBoolPref("dom.push.connection.enabled")'; assert m.js(C)==False; m.js(A+'Services.perms.addFromPrincipal(p,"desktop-notification",1)'); m.wait(C); m.js(A+'Services.perms.removeFromPrincipal(p,"desktop-notification")'); m.wait('return !Services.prefs.getBoolPref("dom.push.connection.enabled")')
@test('a protected video offers to switch on playback')
def _():
    fresh(m,'/1'); tab(m); page(m,'navigator.requestMediaKeySystemAccess("com.widevine.alpha",[{initDataTypes:["cenc"],videoCapabilities:[{contentType:\'video/mp4; codecs="avc1.42E01E"\'}]}]).catch(()=>{})'); v=m.wait('const n=gBrowser.getNotificationBox().currentNotification; return n&&[n.getAttribute("value"),[...n.querySelectorAll("button,moz-button")].map(b=>b.label||b.textContent)]',t=6); print('      ',v); assert v[0]=='drmContentDisabled'; m.pic('45'); m.js('gBrowser.getNotificationBox().removeAllNotifications(true)')
@test('right-click menus on the bars, no customize mode')
def _():
    fresh(m,'/3'); G='const m=document.getElementById(args[0]); return m.state==="open"&&[...m.children].filter(x=>x.getBoundingClientRect().height).map(x=>x.localName==="menuseparator"?"-":(x.getAttribute("label")||x.label))'
    def menu(sel,want,pic,id='wren-bar-menu',dx=None):
        x,y=m.js('const r=document.querySelector(args[0]).getBoundingClientRect(); return [Math.round(r.left+(args[1]??r.width/2)),Math.round(r.top+r.height/2)]',sel,dx); m.click(x,y,3); v=m.wait(G,id); m.pic(pic); m.js('document.getElementById(args[0]).hidePopup()',id); time.sleep(.3); assert v==want,v
    manage=['Bookmark manager','Show bookmarks bar']; add=['Add page…','Add folder…','-']; bar=['New tab','Reopen closed tab','Bookmark all tabs…','-','Show bookmarks bar','-','Task manager']
    menu('#wren-history',bar,'24'); menu('#nav-bar [id^=ublock0_]',['Ad blocker settings','-']+bar,'25'); menu('#PlacesToolbarItems > .bookmark-item:nth-child(3)',['Open in new tab','Open in new window','Open in private window','-','Edit…','Copy link','Delete','-']+add+manage,'26'); menu('#PlacesToolbarItems > .bookmark-item',['Open all (0)','Open all in new window','-','Rename…','Delete','-']+add+manage,'27'); menu('#PlacesToolbarItems',add+manage,'28',dx=900)
    x,y=m.js('const r=gBrowser.selectedTab.getBoundingClientRect(); return [Math.round(r.left+30),Math.round(r.top+15)]'); m.click(x,y,3); v=m.wait(G,'tabContextMenu'); m.pic('29'); m.js('document.getElementById("tabContextMenu").hidePopup()'); print('       tab menu:',v); assert v[0].startswith('New Tab') and v[-1].startswith('Close Tabs') or 'Close' in v[-1],v
    m.js('gCustomizeMode.enter()'); time.sleep(.8); assert m.js('return !document.documentElement.hasAttribute("customizing") && !gBrowser.tabs.some(t=>/customizing/.test(t.linkedBrowser.currentURI.spec))')
@test('the window buttons keep the Windows icon font')
def _():
    f=m.js('const s=document.createElement("style"); s.textContent=args[0]; document.documentElement.append(s); const b=document.querySelector("#TabsToolbar .titlebar-close"), c=getComputedStyle(b); const o=[c.fontFamily,c.fontSize,c.paddingTop,c.paddingLeft]; s.remove(); return o','.titlebar-button{appearance:none;padding:8px 18px;font:10px / 1 "Segoe Fluent Icons","Segoe MDL2 Assets"}'); assert [f[0].replace('"','')]+f[1:]==['Segoe Fluent Icons, Segoe MDL2 Assets','10px','8px','18px'],f
@test('screenshot: choose, whole page, saved')
def _():
    fresh(m,'/tall'); click(m,'#wren-shot'); m.wait('return !!document.querySelector("screenshots-buttons")?.getBoundingClientRect().height'); m.pic('15'); env={**os.environ,'DISPLAY':m.disp}; X=lambda *a: subprocess.run(['xdotool',*map(str,a)],env=env); X('mousemove',200,300,'mousedown',1)
    for i in range(1,8): X('mousemove',200+i*50,300+i*25); time.sleep(.04)
    X('mouseup',1); time.sleep(.6); m.pic('16'); m.key('Escape'); m.js('ScreenshotsUtils?.cancel?.(gBrowser.selectedBrowser,"x")') if 0 else None
    n=len(os.listdir(T+'/dl')); time.sleep(.5); click(m,'#wren-shot') if not m.js('const b=document.querySelector("screenshots-buttons"); return !!b?.getBoundingClientRect().height') else 0; m.wait('return !!document.querySelector("screenshots-buttons")?.getBoundingClientRect().height'); m.js('document.querySelector("screenshots-buttons").shadowRoot.getElementById("full-page").click()'); time.sleep(2.5); m.key('Return'); e=time.time()+10
    while time.time()<e and not [f for f in os.listdir(T+'/dl') if f.endswith('.png')]: time.sleep(.2)
    time.sleep(1); f=[f for f in os.listdir(T+'/dl') if f.endswith('.png')]; assert f; b=open(T+'/dl/'+f[0],'rb').read(); h=int.from_bytes(b[20:24],'big'); assert h>=3000,h; m.js('Wren.hide()')
@test('split screen')
def _():
    fresh(m,'/1'); click(m,'#wren-split'); m.wait('return !!gBrowser.selectedTab.splitview'); time.sleep(1); m.pic('17'); assert m.js('return document.getElementById("wren-split").hasAttribute("on")'); click(m,'#wren-split'); m.wait('return !gBrowser.selectedTab.splitview')
@test('choosing what to share')
def _():
    fresh(m,'/share'); x,y=m.js('const r=gBrowser.selectedBrowser.getBoundingClientRect(); return [r.left+100,r.top+110]'); m.click(int(x),int(y)); m.wait('return document.querySelectorAll("#wren-share .pick").length>1',t=12); time.sleep(1); m.pic('18'); m.js('document.querySelector("#wren-share .pick").click(); document.querySelector("#wren-share .yes").click()'); m.wait('return /^ok 1/.test(gBrowser.selectedTab.label)')
@test('unused tabs go to sleep, the last five stay, typed text comes back')
def _():
    fresh(m,'/login?s'); tab(m); page(m,'document.getElementById("u").value="half a sentence"; document.getElementById("u").dispatchEvent(new Event("input",{bubbles:true}))'); m.js('window.Tq=gBrowser.selectedTab'); time.sleep(.5); m.js('for(let i=0;i<6;i++) gBrowser.addTrustedTab(args[0]+i); gBrowser.selectedTab=gBrowser.tabs.at(-1)',U('/')); time.sleep(2); m.js('for(const t of gBrowser.tabs) if(!t.selected) Object.defineProperty(t,"lastAccessed",{configurable:true,get:()=>t===Tq?1:1000+t.linkedPanel.length}); Wren.core.sleep()')
    m.wait('return !Tq.linkedPanel'); n=m.js('const l=gBrowser.tabs.filter(t=>t.linkedPanel).length; for(const t of gBrowser.tabs) delete t.lastAccessed; return l'); assert n>=5,n; m.js('gBrowser.selectedTab=Tq'); m.wait('return Tq.linkedPanel&&!Tq.hasAttribute("busy")'); time.sleep(1); tab(m); assert page(m,'return document.getElementById("u").value')=='half a sentence'; m.js('for(const t of [...gBrowser.tabs]) if(t!==Tq) gBrowser.removeTab(t,{skipPermitUnload:true})'); assert m.js('Wren.core.tidied=0; return Wren.core.tidy()')==True; assert m.js('return Wren.core.tidy()')==False
@test('private window keeps to itself')
def _():
    m.js('OpenBrowserWindow({private:true})'); m.wait('const w=[...Services.wm.getEnumerator("navigator:browser")].find(w=>w.PrivateBrowsingUtils?.isWindowPrivate(w)); if(!w?.Wren?.core) return false; w.moveTo(0,0); w.resizeTo(1280,820); w.focus(); return true',t=15); time.sleep(1.5); m.pic('19'); assert m.js('const w=[...Services.wm.getEnumerator("navigator:browser")].find(w=>w.PrivateBrowsingUtils.isWindowPrivate(w)); const v=[w.Wren.priv,!!w.document.getElementById("ublock0_raymondhill_net-browser-action"),w.gBrowser.currentURI.spec]; w.close(); return v')==[True,True,'about:privatebrowsing']; time.sleep(.5); m.focus()
@test('speed: twelve tabs, switching between them')
def _():
    ms=m.js('const l=[]; for(let i=0;i<12;i++) l.push(gBrowser.addTrustedTab(args[0]+i)); await Promise.all(l.map(t=>new Promise(r=>{const f=()=>t.hasAttribute("busy")||t.linkedBrowser.currentURI.spec==="about:blank"?setTimeout(f,20):r(); f()}))); const S=[]; for(const t of l){const a=performance.now(),p=new Promise(r=>addEventListener("TabSwitched",r,{once:true})); gBrowser.selectedTab=t; await p; S.push(performance.now()-a);} gBrowser.removeTabs(l); return Math.round(S.reduce((x,y)=>x+y)/12)',U('/')); print('       one switch: %d ms'%ms); assert ms<250,ms
@test('Mac shortcuts: Command, not Control')
def _():
    m.js('Wren.wasMac=Wren.MAC; Wren.MAC=true; Wren.tips()'); fresh(m,'/1'); K='const e=o=>window.dispatchEvent(new KeyboardEvent("keydown",{bubbles:true,cancelable:true,...o})); '
    try:
        assert m.js('return document.getElementById("wren-history").getAttribute("tooltiptext")')=='History (⌘Y)'
        m.js(K+'e({key:"d",ctrlKey:true}); e({key:"h",metaKey:true})'); time.sleep(.6); assert not m.js('return Wren.type'); m.js(K+'e({key:"y",metaKey:true})'); panel(m,'history'); m.js('Wren.hide()'); time.sleep(.4); m.js('Wren.show("menu")'); panel(m,'menu'); m.pic('30'); t=m.js(OV+'return D.body.textContent'); assert '⌘T' in t and '⇧⌘N' in t and 'Quit Hush' in t and 'Ctrl' not in t,t
    finally: m.js('Wren.hide(); Wren.MAC=false; Wren.tips()')
@test('the engine menus open Wren pages')
def _():
    for c,u in (('Browser:ShowAllHistory','about:history'),('Browser:ShowAllBookmarks','about:bookmarks')): m.js('document.getElementById(args[0]).doCommand()',c); m.wait('return gBrowser.currentURI.spec===args[0]',u)
    m.js('document.getElementById("Tools:Downloads").doCommand()'); panel(m,'downloads'); m.js('Wren.hide()')
@test('Alt+Tab moves through the tabs, and can be switched off')
def _():
    m.js('gBrowser.removeAllTabsBut(gBrowser.selectedTab)'); go(m,'/0'); m.js('for(const i of [1,2]) gBrowser.addTrustedTab(args[0]+i)',U('/')); m.wait('return gBrowser.tabs.length===3'); T='return gBrowser.tabs.indexOf(gBrowser.selectedTab)'
    for k,w in (('alt+Tab',1),('alt+Tab',2),('alt+Tab',0),('alt+shift+Tab',2)): m.key(k); time.sleep(.3); assert m.js(T)==w,(k,w,m.js(T))
    m.js('await Wren.core.set({k:"altTab",v:false})'); m.key('alt+Tab'); time.sleep(.3); assert m.js(T)==2; m.js('await Wren.core.set({k:"altTab",v:true})')
@test('Alt+Tab on Windows: asks for the keys only in front, with more than one tab')
def _():
    so=T+'/keys.so'; subprocess.run(['gcc','-shared','-fPIC',os.path.dirname(os.path.abspath(__file__))+'/keys.c','-o',so],check=True)
    F='const {ctypes:c}=ChromeUtils.importESModule("resource://gre/modules/ctypes.sys.mjs"),{WrenKeys:K}=ChromeUtils.importESModule("resource:///modules/WrenKeys.sys.mjs"),L=c.open(args[0]),held=L.declare("Held",c.default_abi,c.int),refuse=L.declare("Refuse",c.default_abi,c.void_t,c.int),press=L.declare("Press",c.default_abi,c.intptr_t,c.int),nap=(n)=>new Promise(r=>setTimeout(r,n)); '
    v=m.js(F+'const o=[]; Services.prefs.setBoolPref("wren.test.keys",true); Services.prefs.setStringPref("wren.test.user32",args[0]); K.go=b=>Wren.turn(b); Wren.core.keys(); o.push(K.state,held()); gBrowser.selectedTab=gBrowser.tabs[0]; press(1); await nap(300); o.push(gBrowser.tabs.indexOf(gBrowser.selectedTab)); press(2); await nap(300); o.push(gBrowser.tabs.indexOf(gBrowser.selectedTab)); while(gBrowser.tabs.length>1) gBrowser.removeTab(gBrowser.tabs.at(-1)); await nap(200); o.push(held()); refuse(1); gBrowser.addTrustedTab("about:blank"); await nap(200); o.push(K.state,held(),Services.prefs.prefHasUserValue("wren.alttab.trying")); refuse(0); Wren.core.keys(); o.push(held()); K.hold(false); o.push(held()); Services.prefs.clearUserPref("wren.test.keys"); return o',so)
    assert v==['ready',3,1,0,0,'refused',0,False,3,0],v
@test('resting on a tab shows its memory')
def _():
    go(m,'/7'); fresh(m,'/8'); x,y=m.js('const r=gBrowser.selectedTab.getBoundingClientRect(); return [Math.round(r.left+40),Math.round(r.top+14)]'); m.click(x,y); env={**os.environ,'DISPLAY':m.disp}; subprocess.run(['xdotool','mousemove','300','500'],env=env); time.sleep(.4)
    for i in range(6): subprocess.run(['xdotool','mousemove',str(x+i),str(y)],env=env); time.sleep(.05)
    v=m.wait('const t=document.getElementById("tabbrowser-tab-tooltip"); return t.state==="open"&&/\\d (MB|GB)/.test(t.label)&&t.label',t=5); m.pic('40'); print('      ',repr(v)); assert v.startswith('Photos\nMemory: '),v; subprocess.run(['xdotool','mousemove','300','500'],env=env)
@test('translating with Google, Microsoft or DeepL, and falling back')
def _():
    m.js(MOCK); assert m.js('return Wren.core.translator.on')==False; m.js('Services.prefs.setStringPref("wren.tr.test",args[0])',U('/tr/')); fresh(m,'/es'); O='SelectTranslationsPanel.open(new Event("x"),300,300,"La casa <b> & más",true,Promise.resolve({sourceLanguage:"es",targetLanguage:"en"}))'; B='return document.getElementById("wren-by")?.textContent'
    for s,name,head in (('google','Google Translate','x-goog-api-key'),('microsoft','Microsoft Translator','ocp-apim-subscription-key'),('deepl','DeepL','authorization')):
        posts.clear(); v=m.js('await Wren.core.set({k:"trService",v:args[0]}); return await Wren.cmd("trKey","good-key")',s); assert v=={'ok':True,'name':name},v; assert 'good-key' not in m.js('return Services.prefs.getStringPref("wren.tr.key."+args[0])',s)
        m.js(O); m.wait(BUB+'return T.state==="open"&&a.value==="The house <b> & more"',t=10); assert m.js(B)==name,m.js(B); assert 'good-key' in posts[-1][1].get(head,''),posts[-1]; m.pic('41') if s=='google' else 0; m.key('Escape'); m.wait(BUB+'return T.state==="closed"')
    print('       sent:',[p[2] for p in posts][-1]); assert m.js('return await Wren.cmd("trKey","bad-key")')=={'ok':False,'name':'DeepL','why':'did not accept the key'}
    m.js(O); m.wait(BUB+'return T.state==="open"&&/LA CASA/.test(a.value)',t=10); assert m.js(B)=='DeepL did not accept the key, so this was translated on this computer',m.js(B); m.pic('42'); m.key('Escape'); m.wait(BUB+'return T.state==="closed"')
    m.js('Wren.own("settings")'); D='const D=gBrowser.contentDocument; '; m.wait(D+'return !!D.querySelector("#trkey")'); m.js(D+'D.querySelector("#trkey").scrollIntoView({block:"center"})'); m.pic('43')
    m.js(D+'const e=D.querySelector("#trkey"); e.value="good-key"; e.dispatchEvent(new D.defaultView.Event("change",{bubbles:true}))'); m.wait(D+'return /The key works. DeepL is on/.test(D.querySelector("#note").textContent)'); m.js(D+'D.querySelector("[data-act=trdrop]").click()'); m.wait('return !Wren.core.translator.on'); m.js('await Wren.core.set({k:"trService",v:"local"}); Services.prefs.clearUserPref("wren.tr.test")')
@test('an added extension gets a button beside the shield, and may act as a proxy')
def _():
    import zipfile
    z=zipfile.ZipFile(T+'/x.xpi','w'); z.writestr('manifest.json',json.dumps({'manifest_version':2,'name':'Test VPN','version':'1','browser_specific_settings':{'gecko':{'id':'vpn@test'}},'permissions':['proxy','<all_urls>'],'browser_action':{'default_title':'Test VPN','default_popup':'p.html'},'background':{'scripts':['b.js']}})); z.writestr('p.html','<body style="width:200px;height:80px">Quick connect'); z.writestr('b.js','browser.proxy.onRequest.addListener(()=>({type:"direct"}),{urls:["<all_urls>"]})'); z.close()
    m.js('const {AddonManager:A}=ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs"); const f=Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile); f.initWithPath(args[0]); window.Xa=await A.installTemporaryAddon(f)',T+'/x.xpi'); v=m.wait('const b=document.getElementById("vpn_test-browser-action"),s=document.getElementById("ublock0_raymondhill_net-browser-action"),r=b?.getBoundingClientRect(); return r?.width&&[b.parentNode.id,Math.round(r.left-s.getBoundingClientRect().right),Math.round(r.height)]'); assert v[0]=='nav-bar-customization-target' and 0<=v[1]<9,v
    click(m,'#vpn_test-browser-action'); m.wait('return !!document.querySelector("#customizationui-widget-panel, .webextension-popup-browser")',t=5); m.pic('44'); m.key('Escape'); m.js('await Xa.uninstall()')
def errors(): return [x[:400] for x in m.js('return Services.console.getMessageArray().map(x=>x.message||String(x)).filter(x=>/content\\/wren|WrenCore|WrenPage|WrenStart|"Wren /.test(x))')]
LISTS='''const {ExtensionStorageIDB:S}=ChromeUtils.importESModule("resource://gre/modules/ExtensionStorageIDB.sys.mjs"); const x=WebExtensionPolicy.getByID("uBlock0@raymondhill.net").extension; const d=await S.open(S.getStoragePrincipal(x),false); return (await d.get("selectedFilterLists")).selectedFilterLists||null'''
before=m.js(LISTS); m.js('await Wren.core.phishing()'); before=[x for x in before if x!='curben-phishing']; assert 'easylist' in before
E1=errors(); n=m.js('return gBrowser.tabs.length')
def quit_():
    try: m.c('Marionette:Quit',{'flags':['eAttemptQuit']})
    except Exception: pass
    try: m.p.wait(20)
    except Exception: print('  FAIL slow to close')
    m.p.kill(); m.x.kill(); m.p.wait(); m.x.wait(); time.sleep(1)
m.js('Wren.own("settings")'); time.sleep(1); fresh(m,'/5'); m.js('gBrowser.selectedTab=gBrowser.tabs.find(t=>t.linkedBrowser.currentURI.spec==="about:settings")'); time.sleep(.5); import zipfile
z=zipfile.ZipFile(T+'/v.xpi','w'); z.writestr('manifest.json',json.dumps({'manifest_version':2,'name':'Proton VPN: Fast & Secure','version':'1','browser_specific_settings':{'gecko':{'id':'vpn2@test'}},'permissions':['proxy','<all_urls>'],'browser_action':{'default_title':'x'}})); z.close()
A='const {AddonManager:A}=ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs"); '
assert m.wait('return Services.prefs.getIntPref("wren.version")===36')
v=m.js(A+'const f=Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile); f.initWithPath(args[0]); await A.installTemporaryAddon(f); Services.prefs.setBoolPref("wren.vpn.done",true); const n=async()=>(await A.getAddonsByTypes(["extension"])).filter(a=>/proton/i.test(a.name)).length; const o=[await n()]; await Wren.core.vpnOut(); o.push(await n(),Services.prefs.getChildList("wren.vpn.").length,!!(await A.getAddonByID("uBlock0@raymondhill.net"))); return o',T+'/v.xpi'); print('       Proton before, after, settings left, blocker kept:',v); assert v==[1,0,0,True]
quit_(); f=P+'/prefs.js'; x=open(f).read(); x=x.replace(chr(92)+'"wren-downloads'+chr(92)+'"',chr(92)+'"wren-vpn'+chr(92)+'",'+chr(92)+'"wren-downloads'+chr(92)+'"'); assert 'wren-vpn' in x; open(f,'w').write(x); m=start(); print('second start %.1f s'%m.took)
@test('tabs, bookmarks and toolbar are back after a restart')
def _():
    m.wait('return gBrowser.tabs.some(t=>t.label==="Music")'); assert m.js('return (await Wren.core.marks()).bookmarks.length')==4; x=m.js('return ["wren-history","wren-split","wren-save","urlbar-container","ublock0_raymondhill_net-browser-action","wren-downloads","wren-shot"].map(i=>document.getElementById(i)?.getBoundingClientRect().left||-1)'); assert x==sorted(x) and x[0]>0,x; assert m.js('return Services.prefs.getStringPref("wren.moved")').startswith('4 bookmarks'); m.pic('20')
E1+=errors()
@test('the phishing list is on after a restart, and only added once')
def _(): v=m.wait('const l=await (async()=>{'+LISTS+'})(); return l&&l.includes("curben-phishing")&&l',t=15); assert set(before)<set(v),v; assert m.js('await Wren.core.phishing(); return Services.prefs.getBoolPref("wren.blocker.phishing")')==True; m.js('gBrowser.selectedTab=gBrowser.addTrustedTab(WebExtensionPolicy.getByID("uBlock0@raymondhill.net").getURL("dashboard.html#3p-filters.html"))'); time.sleep(3); m.pic("46"); m.js("gBrowser.removeCurrentTab(); gBrowser.selectedTab=gBrowser.tabs.find(t=>t.linkedBrowser.currentURI.spec===\"about:settings\")")
@test('the VPN button is gone after an update, and the toolbar is whole')
def _(): assert m.js('return [!!document.getElementById("wren-vpn"),...["wren-history","ublock0_raymondhill_net-browser-action","wren-downloads","wren-shot"].map(i=>document.getElementById(i).getBoundingClientRect().width)]')==[False,26,26,26,26]; m.pic('47')
@test('starting on the settings page shows Wren\'s own')
def _(): assert m.js('return [gBrowser.currentURI.spec,gBrowser.contentDocument.querySelector("#main h2")?.textContent,Wren.core.pages.size]')==['about:settings','Start',1]
@test('no errors from Wren itself')
def _(): assert not E1,json.dumps(E1,indent=1)
print('servers the program asked for by itself:',sorted({re.sub(r'^\w+://','',k).split('/')[0].split(':')[0] for k in out.get('seen',{})}))
quit_(); print(f'{ok} passed, {bad} failed'); sys.exit(bool(bad))
