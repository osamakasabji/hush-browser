"""Installs the finished package the way a person would, uses it, lets it update itself, and moves data from an old Wren folder.
   smoke.py <package> <version> <engine> <folder for the report>      Runs on Windows, macOS and Linux with plain Python."""
import sys,os,json,time,socket,subprocess,shutil,hashlib,threading,http.server,base64,traceback
pkg,ver,eng,rep=[os.path.abspath(sys.argv[1]),*sys.argv[2:4],os.path.abspath(sys.argv[4])]; os.makedirs(rep,exist_ok=True); W=sys.platform=='win32'; X=sys.platform=='darwin'; H=os.path.expanduser('~'); E=os.environ
if W: home=E['LOCALAPPDATA']+r'\Programs\Hush'; exe=home+r'\hush.exe'; data=E['APPDATA']+r'\Hush'; olddata=E['APPDATA']+r'\Wren Browser'; kind='win'; inner=lambda d,n: d+'\\'+n
elif X: home='/Applications/Hush.app'; exe=home+'/Contents/MacOS/hush'; data=H+'/Library/Application Support/Hush'; olddata=H+'/Library/Application Support/Wren'; kind='mac'; inner=lambda d,n: d
else: home=H+'/.local/opt/hush'; exe=home+'/hush'; data=H+'/.config/hush'; olddata=H+'/.config/wren'; kind='lin'; inner=lambda d,n: d+'/'+n.lower()
P_=[]  # started programs; looking at them lets the system clear them away once they end
log=open(rep+'/report.txt','w',encoding='utf-8'); bad=0
def say(*a): s=' '.join(map(str,a)); print(s,flush=True); log.write(s+'\n'); log.flush()
def install(p):
    if W: subprocess.run([p,'/S'],check=True,timeout=300)
    elif X: subprocess.run(['ditto','-xk',p,'/Applications'],check=True); subprocess.run(['codesign','--verify','--deep','--strict',home],check=True)
    else: t='/tmp/unp'; shutil.rmtree(t,ignore_errors=True); os.mkdir(t); subprocess.run(['tar','-xJf',p,'-C',t],check=True); subprocess.run([t+'/hush/install.sh'],check=True)
class M:
    def __init__(s,launch=True,wait=90):
        if launch: P_.append(subprocess.Popen([exe],env={**E,'MOZ_MARIONETTE':'1','MOZ_REMOTE_ALLOW_SYSTEM_ACCESS':'1','MOZ_CRASHREPORTER_DISABLE':'1'},stdout=open(rep+'/out.log','ab'),stderr=subprocess.STDOUT))
        end=time.time()+wait
        while True:
            try: s.s=socket.create_connection(('127.0.0.1',2828),timeout=3); s.s.settimeout(90); s.n=0; s._r(); s.c('WebDriver:NewSession',{'capabilities':{'alwaysMatch':{'unhandledPromptBehavior':'ignore'}}}); break
            except (OSError,EOFError):
                if time.time()>end: raise Exception('Hush did not start')
                time.sleep(1)
        s.c('Marionette:SetContext',{'value':'chrome'}); s.c('WebDriver:SetTimeouts',{'script':60000}); s.wait('return !!window.Wren?.core?.windows?.size',40)
    def _r(s):
        b=b''
        while not b.endswith(b':'):
            k=s.s.recv(1)
            if not k: raise EOFError
            b+=k
        n=int(b[:-1]); d=b''
        while len(d)<n: d+=s.s.recv(n-len(d))
        return json.loads(d)
    def c(s,cmd,p={}):
        s.n+=1; m=json.dumps([0,s.n,cmd,p]).encode(); s.s.sendall(str(len(m)).encode()+b':'+m); r=s._r()
        if r[2]: raise Exception(cmd+': '+r[2]['message'])
        return r[3]
    def js(s,code,*a):
        r=s.c('WebDriver:ExecuteAsyncScript',{'script':'const cb=arguments[arguments.length-1];const args=[...arguments];(async()=>{'+code+'})().then(v=>cb({v}),e=>cb({e:String(e)+"\\n"+e.stack}))','args':list(a),'newSandbox':True})['value']
        if 'e' in r: raise Exception(r['e'][:900])
        return r.get('v')
    def wait(s,code,t=20,*a):
        end=time.time()+t
        while True:
            try: v=s.js(code,*a)
            except Exception as e: v=None; err=e
            else: err=''
            if v: return v
            if time.time()>end: raise Exception(f'never true: {code[:160]} {err}')
            time.sleep(.4)
    def pic(s,n):
        try: open(f'{rep}/{n}.png','wb').write(base64.b64decode(s.c('WebDriver:TakeScreenshot',{'full':False})['value']))
        except Exception as e: say('  no picture',n,e)
    def quit(s):
        try: s.c('Marionette:Quit',{'flags':['eAttemptQuit']})
        except Exception: pass
        gone()
def running():
    [p.poll() for p in P_]
    if W: return 'hush.exe' in subprocess.run(['tasklist','/FI','IMAGENAME eq hush.exe'],capture_output=True,text=True).stdout
    return subprocess.run(['pgrep','-x','hush' if X else 'hush-bin'],capture_output=True).returncode==0
def gone(t=60):
    end=time.time()+t
    while running():
        if time.time()>end: raise Exception('Hush did not close')
        time.sleep(.5)
def test(n):
    def d(f):
        global bad; t=time.time()
        try: v=f(); say('ok  ',n,f'({time.time()-t:.0f}s)',v or '')
        except Exception as e: bad+=1; say('FAIL',n,'|',e); log.write(traceback.format_exc())
    return d
MINE='const c=Wren.core; return [(await c.marks()).bookmarks.map(b=>b.t),await Promise.all((await c.pwList()).list.map(async l=>l.u+" "+await c.pwShow(l.id))),Services.prefs.getStringPref("wren.theme","-")]'; WANT=[['Keep me'],['sam@x secret'],'dark']
m=None
@test('installs and starts')
def _():
    global m; install(pkg); m=M(); v=m.js('return [Wren.core.version,Services.appinfo.platformVersion,Services.appinfo.OS,navigator.userAgent,document.title,Wren.core.updater.home()]'); assert v[0]==ver and v[1]==eng,v; assert 'Firefox/'+eng.split('.')[0] in v[3],v; assert v[5],'cannot update itself from here'; return v
@test('the ad blocker runs')
def _(): m.wait('const {AddonManager:A}=ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs"); return (await A.getAddonByID("uBlock0@raymondhill.net"))?.isActive',40)
if not E.get('NO_SITES'):
  @test('real websites open')
  def _():
    out=[]
    for u in ('https://example.com/','https://github.com/','https://www.wikipedia.org/','https://www.youtube.com/','https://teams.microsoft.com/v2/'):
        t=time.time(); m.js('gBrowser.selectedTab=gBrowser.addTrustedTab(args[0])',u); v=m.wait('const b=gBrowser.selectedBrowser; return !gBrowser.selectedTab.hasAttribute("busy")&&b.currentURI.spec!=="about:blank"&&[b.currentURI.spec.slice(0,60),gBrowser.selectedTab.label.slice(0,40),b.browsingContext.currentWindowGlobal.documentURI.spec.slice(0,24)]',60); assert not v[2].startswith('about:'),v; out.append((v[0],v[1],round(time.time()-t,1)))
        m.pic('site-'+u.split('/')[2])
    return out
@test('settings, menu and memory')
def _():
    m.js('await PlacesUtils.bookmarks.insert({parentGuid:PlacesUtils.bookmarks.toolbarGuid,url:"https://a.example/",title:"Keep me"}); await Wren.core.pwAdd([{url:"https://a.example",u:"sam@x",p:"secret"}]); await Wren.core.set({k:"theme",v:"dark"}); await Wren.core.set({k:"restore",v:true}); Wren.own("settings")')
    m.wait('return /Update by itself/.test(gBrowser.contentDocument?.body.textContent)'); assert m.js(MINE)==WANT,m.js(MINE); m.pic('settings'); m.js('await Wren.show("menu"); await new Promise(r=>setTimeout(r,800)); Wren.hide()'); return m.js('const i=await ChromeUtils.requestProcInfo(); return Math.round((i.memory+i.children.reduce((a,c)=>a+c.memory,0))/1048576)+" MB, "+i.children.length+" processes"')
if W:
    @test('Alt+Tab, pressed for real')
    def _():
        import ctypes; k=ctypes.windll.user32.keybd_event; m.js('window.focus()'); time.sleep(1); m.js('Wren.core.keys()'); st=m.js('const {WrenKeys:K}=ChromeUtils.importESModule("resource:///modules/WrenKeys.sys.mjs"); return [K.state,K.held,!!Services.focus.activeWindow]'); a=m.js('return gBrowser.tabs.indexOf(gBrowser.selectedTab)')
        k(0x12,0,0,0); time.sleep(.1); k(9,0,0,0); time.sleep(.1); k(9,0,2,0); time.sleep(.1); k(0x12,0,2,0); time.sleep(1); b=m.js('return gBrowser.tabs.indexOf(gBrowser.selectedTab)'); say('   keys:',st,'tab before and after:',a,b); assert a!=b,'the tab did not change'
@test('no errors from Hush itself')
def _(): e=m.js('return Services.console.getMessageArray().map(x=>x.message||String(x)).filter(x=>/wren|hush/i.test(x)&&/error/i.test(x)&&!/moz-extension|https?:/.test(x)).map(x=>x.slice(0,300))'); assert not e,e
@test('updates itself and opens again')
def _():
    global m; b=open(pkg,'rb').read(); name=os.path.basename(pkg); man=json.dumps({'version':'99.0.0','engine':eng,'stamp':'99990101000000',kind:{'file':name,'url':name,'size':len(b),'sha256':hashlib.sha256(b).hexdigest()}}).encode()
    class S(http.server.BaseHTTPRequestHandler):
        def do_GET(s): d=man if 'json' in s.path else b; s.send_response(200); s.send_header('content-length',str(len(d))); s.end_headers(); s.wfile.write(d)
        def log_message(*a): pass
    v=http.server.ThreadingHTTPServer(('127.0.0.1',0),S); threading.Thread(target=v.serve_forever,daemon=True).start()
    mark=(home+'/Contents/' if X else home+os.sep)+'old-version.txt'; open(mark,'w').write('x'); m.js('Services.prefs.setStringPref("wren.update.url",args[0]); Wren.own("settings"); Wren.core.updater.check()',f'http://127.0.0.1:{v.server_address[1]}/latest.json'); m.wait('return Wren.core.updater.state==="ready"',120); time.sleep(1); m.pic('update-ready')
    try: m.js('setTimeout(()=>Wren.cmd("upNow"),300)')
    except Exception: pass
    t=time.time(); end=t+240
    while os.path.exists(mark) or not os.path.exists(exe):
        running()
        if time.time()>end: raise Exception('the program was not replaced')
        time.sleep(.5)
    took=time.time()-t; time.sleep(4); end=time.time()+60
    while not running():
        if time.time()>end: raise Exception('it did not open again')
        time.sleep(1)
    if X: subprocess.run(['pkill','-x','hush']); gone(); m=M()
    else: m=M(False)
    m.js('Services.prefs.clearUserPref("wren.update.url")'); assert m.js(MINE)==WANT,m.js(MINE); m.pic('after-update'); return f'replaced after {took:.0f}s, tabs back: '+str(m.js('return gBrowser.tabs.length'))
@test('data moves over from Wren')
def _():
    global m; m.quit(); time.sleep(2); shutil.rmtree(olddata,ignore_errors=True)
    if X: shutil.move(data,olddata)
    else: os.makedirs(olddata); shutil.move(inner(data,'Hush'),inner(olddata,'Wren')); shutil.rmtree(data,ignore_errors=True)
    m=M(wait=120); time.sleep(3)
    try: v=m.js(MINE)
    except Exception: m=M(False); v=m.js(MINE)
    if v!=WANT: m=M(False); v=m.js(MINE)
    assert v==WANT,v; m.quit()
if W:
    @test('uninstalls cleanly')
    def _():
        subprocess.run([home+r'\Uninstall Hush.exe','/S'],check=True); time.sleep(12); assert not os.path.exists(exe); return os.listdir(home) if os.path.exists(home) else 'nothing left'
say(bad,'failed'); log.close(); sys.exit(bool(bad))
