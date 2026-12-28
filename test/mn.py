import socket,json,base64,subprocess,os,time,shutil,sys
class M:
    def __init__(s,app,prof,extra=(),size='1280x820',port=2828,w=1280,h=820):
        s.disp=':'+str(90+port%100)
        try: os.remove('/tmp/.X'+s.disp[1:]+'-lock')
        except OSError: pass
        s.x=subprocess.Popen(['Xvfb',s.disp,'-screen','0',size+'x24'],stderr=subprocess.DEVNULL); time.sleep(1); s.k=subprocess.Popen([os.environ['WREN_COMP']],env={**os.environ,'DISPLAY':s.disp},stderr=subprocess.DEVNULL) if os.environ.get('WREN_COMP') else None
        os.makedirs(prof,exist_ok=True)
        open(prof+'/user.js','a').write('user_pref("marionette.port",%d);\n'%port)
        env={**os.environ,'DISPLAY':s.disp,'HOME':'/tmp/h2','MOZ_CRASHREPORTER_DISABLE':'1','MOZ_REMOTE_ALLOW_SYSTEM_ACCESS':'1','LIBGL_ALWAYS_SOFTWARE':'1'}
        os.makedirs('/tmp/h2',exist_ok=True)
        s.log=open('/tmp/fx.log','w')
        s.p=subprocess.Popen([app+'/hush','--marionette','--profile',prof,'--no-remote',f'--width={w}',f'--height={h}',*extra],env=env,stdout=s.log,stderr=s.log)
        for _ in range(90):
            try: s.s=socket.create_connection(('127.0.0.1',port)); break
            except OSError: time.sleep(.5)
        s.n=0; s._r(); s.c('WebDriver:NewSession',{'capabilities':{'alwaysMatch':{'unhandledPromptBehavior':'ignore'}}}); s.c('Marionette:SetContext',{'value':'chrome'}); s.c('WebDriver:SetTimeouts',{'script':25000})
    def _r(s):
        b=b''
        while not b.endswith(b':'): b+=s.s.recv(1)
        n=int(b[:-1]); d=b''
        while len(d)<n: d+=s.s.recv(n-len(d))
        return json.loads(d)
    def c(s,cmd,p={}):
        s.n+=1; m=json.dumps([0,s.n,cmd,p]).encode(); s.s.sendall(str(len(m)).encode()+b':'+m); r=s._r()
        if r[2]: raise Exception(cmd+': '+r[2]['message']+'\n'+r[2].get('stacktrace','')[:300])
        return r[3]
    def js(s,code,*a): # async body; return value
        r=s.c('WebDriver:ExecuteAsyncScript',{'script':'const cb=arguments[arguments.length-1];const args=[...arguments];(async()=>{'+code+'})().then(v=>cb({v}),e=>cb({e:String(e)+"\\n"+e.stack}))','args':list(a),'newSandbox':True})['value']
        if 'e' in r: raise Exception(r['e'][:900])
        return r.get('v')
    def shot(s,f): subprocess.run(['import','-display',s.disp,'-window','root',f])
    def key(s,*k): subprocess.run(['xdotool','key',*k],env={**os.environ,'DISPLAY':s.disp})
    def type(s,t): subprocess.run(['xdotool','type','--delay','25',t],env={**os.environ,'DISPLAY':s.disp})
    def click(s,x,y,b=1): subprocess.run(['xdotool','mousemove',str(x),str(y),'click',str(b)],env={**os.environ,'DISPLAY':s.disp})
    def close(s):
        try: s.c('Marionette:Quit',{'flags':['eForceQuit']})
        except Exception: pass
        time.sleep(1); s.p.kill(); s.x.kill()
