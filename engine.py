#!/usr/bin/env python3
"""Gets the official Firefox release from Mozilla, and checks that Mozilla signed it.
   engine.py latest                      the newest release
   engine.py get <version> <win|lin|mac> <folder>   unpacks it"""
import sys,json,urllib.request,urllib.parse,subprocess,hashlib,os,tempfile,shutil
A='https://archive.mozilla.org/pub/firefox/releases/'; KEY='14F26682D0916CDD81E37B6D61B7B526D98F0353'  # Mozilla Software Releases
def raw(dmg,to): # Apple's disk image to a plain disk: a list of blocks, each compressed in its own way
    import plistlib,struct,zlib,bz2,lzma
    b=open(dmg,'rb').read(); k=b[-512:]; assert k[:4]==b'koly'; start=struct.unpack('>Q',k[24:32])[0]; xo,xl=struct.unpack('>QQ',k[216:232]); seen=set()
    parts=plistlib.loads(b[xo:xo+xl])['resource-fork']['blkx']; print([p['Name'] for p in parts])
    with open(to,'wb') as f:
        for p in parts:
            d=p['Data']; first,_,off=struct.unpack('>QQQ',d[8:32]); n=struct.unpack('>I',d[200:204])[0]
            for i in range(n):
                kind,_,s,c,o,l=struct.unpack('>IIQQQQ',d[204+40*i:244+40*i]); seen.add(hex(kind)); z=b[start+off+o:start+off+o+l]; f.seek((first+s)*512)
                if kind in (0,2): f.write(bytes(c*512))
                elif kind==1: f.write(z)
                elif kind==0x80000005: f.write(zlib.decompress(z))
                elif kind==0x80000006: f.write(bz2.decompress(z))
                elif kind==0x80000008: f.write(lzma.decompress(z))
                elif kind not in (0x7ffffffe,0xffffffff): raise SystemExit('unknown block '+hex(kind))
    print('blocks',seen)
def get(u,to=None):
    r=urllib.request.urlopen(urllib.request.Request(u,headers={'user-agent':'hush-build'}),timeout=300)
    if not to: return r.read()
    h=hashlib.sha256()
    with open(to,'wb') as f:
        while b:=r.read(1<<20): f.write(b); h.update(b)
    return h.hexdigest()
if sys.argv[1]=='latest': print(json.loads(get('https://product-details.mozilla.org/1.0/firefox_versions.json'))['LATEST_FIREFOX_VERSION']); sys.exit()
v,plat,out=sys.argv[2:5]; name={'win':f'win64/en-US/Firefox Setup {v}.exe','lin':f'linux-x86_64/en-US/firefox-{v}.tar.xz','mac':f'mac/en-US/Firefox {v}.dmg'}[plat]
t=tempfile.mkdtemp(); home=t+'/g'; os.mkdir(home,0o700); g=['gpg','--homedir',home,'--batch','--status-fd','1']
for f,u in (('sums',A+v+'/SHA256SUMS'),('sums.asc',A+v+'/SHA256SUMS.asc'),('key',A+v+'/KEY')): open(f'{t}/{f}','wb').write(get(u))
subprocess.run(g+['--import',t+'/key'],check=True,capture_output=True); r=subprocess.run(g+['--verify',t+'/sums.asc',t+'/sums'],capture_output=True,text=True)
ok=[l.split() for l in r.stdout.splitlines() if 'VALIDSIG' in l]
if r.returncode or not ok or ok[0][-1]!=KEY: raise SystemExit('Mozilla\'s signature does not check out:\n'+r.stdout+r.stderr)
want=[l.split(None,1)[0] for l in open(t+'/sums') if l.rstrip('\n').split(None,1)[1]==name]; assert len(want)==1,name
p=t+'/'+name.split('/')[-1].replace(' ','_'); have=get(A+v+'/'+urllib.parse.quote(name),p)
if have!=want[0]: raise SystemExit('The download is not what Mozilla signed')
print('verified',name,have); shutil.rmtree(out,ignore_errors=True)
if plat=='win': subprocess.run(['7z','x','-y','-o'+t+'/x',p],check=True,stdout=subprocess.DEVNULL); shutil.move(t+'/x/core',out)
elif plat=='lin': os.mkdir(t+'/x'); subprocess.run(['tar','-xJf',p,'-C',t+'/x'],check=True); shutil.move(t+'/x/firefox',out)
else:
    raw(p,t+'/disk.img'); r=subprocess.run(['7z','x','-y','-o'+t+'/x',t+'/disk.img'],capture_output=True,text=True); print(r.stdout[-600:],r.stderr[-300:])
    f=max((os.path.join(d,f) for d,_,fs in os.walk(t+'/x') for f in fs),key=os.path.getsize); print(os.listdir(t+'/x'),f)
    r=subprocess.run(['7z','x','-y','-o'+t+'/x/in',f],capture_output=True,text=True); print(r.stdout[-500:],r.stderr[-900:]); print([os.path.join(d,x)[len(t):] for d,ds,fs in os.walk(t+'/x/in') for x in ds+fs][:12])
    a=[os.path.join(r,d) for r,ds,_ in os.walk(t+'/x') for d in ds if d=='Firefox.app'][0]
    for r,_,fs in os.walk(a+'/Contents'): # programs lose their "may run" mark on the way out of the image
        for f in fs:
            if ':' in f: os.remove(os.path.join(r,f)); continue  # the image's hidden attributes
            if open(os.path.join(r,f),'rb').read(4) in (b'\xca\xfe\xba\xbe',b'\xcf\xfa\xed\xfe'): os.chmod(os.path.join(r,f),0o755)
    shutil.move(a,out)
