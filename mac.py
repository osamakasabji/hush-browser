"""macOS: turns the official bundle into Hush.app and signs it for local use (no Apple account behind it)."""
import os,re,shutil,struct,subprocess,plistlib,glob,io
here=os.path.dirname(os.path.abspath(__file__)); RC=os.environ.get('RCODESIGN') or here+'/../tools/rcodesign'
def identity(path,stamp):
    """Name table in the program: vendor, name, build stamp, user agent, no crash or update server. Both chip types."""
    raw=bytearray(open(path,'rb').read()); assert raw[:4]==b'\xca\xfe\xba\xbe'
    for i in range(struct.unpack('>I',raw[4:8])[0]):
        off,size=struct.unpack('>II',raw[16+20*i:24+20*i]); b=raw[off:off+size]; seg={}; p=32
        for _ in range(struct.unpack('<I',b[16:20])[0]):
            c,l=struct.unpack('<II',b[p:p+8])
            if c==0x19: seg[bytes(b[p+8:p+24]).rstrip(b'\0')]=struct.unpack('<4Q',b[p+24:p+56])
            if c==0x80000022: ro,rs=struct.unpack('<II',b[p+8:p+16])
            p+=l
        base=seg[b'__TEXT'][0]; m=re.search(rb'https://crash-reports[^\0]*buildid=(\d{14})\0',b); bid=b.find(b'\0'+m.group(1)+b'\0')+1; t=b.find(struct.pack('<Q',base+bid))-32
        P=lambda k: struct.unpack('<Q',b[t+k:t+k+8])[0]; S=lambda k: bytes(b[P(k)-base:]).split(b'\0',1)[0]
        assert (S(0),S(8),S(16),P(88),P(96))==(b'Mozilla',b'Firefox',b'firefox',0,0) and S(120).startswith(b'https://aus5')
        o,n=m.start(),len(m.group(0)); new=[b'',b'Hush',b'hush',b'Firefox',stamp.encode()]; at={}; q=o
        for w in new: at[w]=base+q; q+=len(w)+1
        assert q-o<=n; b[o:o+n]=b'\0'.join(new).ljust(n,b'\0')
        def setp(k,v): b[t+k:t+k+8]=struct.pack('<Q',v)
        setp(0,at[b'Hush']); setp(8,at[b'Hush']); setp(16,at[b'hush']); setp(32,at[stamp.encode()]); setp(80,at[b'']); setp(96,at[b'Firefox']); setp(104,at[b'']); setp(112,at[b'']); setp(120,0)
        b[t+56:t+60]=struct.pack('<I',struct.unpack('<I',b[t+56:t+60])[0]&~8)  # crash reporter off
        # The loader moves these addresses by a list. Entry 96 was empty and not on it: shift one group from 104..120 to 96..112.
        a=ro+rs; r=bytes(b[ro:a]); assert r.count(bytes.fromhex('57425342534253425e'))==1; b[ro:a]=r.replace(bytes.fromhex('57425342534253425e'),bytes.fromhex('57425341534353425e'))
        raw[off:off+size]=b
    open(path,'wb').write(raw)
def check(path):
    """Reads the table back the way the loader does."""
    raw=open(path,'rb').read(); out=[]
    for i in range(struct.unpack('>I',raw[4:8])[0]):
        off,size=struct.unpack('>II',raw[16+20*i:24+20*i]); b=raw[off:off+size]; segs=[]; p=32
        for _ in range(struct.unpack('<I',b[16:20])[0]):
            c,l=struct.unpack('<II',b[p:p+8])
            if c==0x19: segs.append((b[p+8:p+24].rstrip(b'\0'),)+struct.unpack('<4Q',b[p+24:p+56]))
            if c==0x80000022: ro,rs=struct.unpack('<II',b[p+8:p+16])
            p+=l
        def ul(q):
            r=s=0
            while 1:
                x=b[q]; q+=1; r|=(x&127)<<s; s+=7
                if x<128: return r,q
        q=ro; slots=set(); s=o=0
        while q<ro+rs:
            op,im=b[q]&0xf0,b[q]&15; q+=1
            if op==0: break
            if op==0x20: s=im; o,q=ul(q)
            elif op==0x30: a,q=ul(q); o+=a
            elif op==0x40: o+=im*8
            elif op in(0x50,0x60):
                if op==0x60: im,q=ul(q)
                for _ in range(im): slots.add(segs[s][3]+o); o+=8
            elif op==0x70: a,q=ul(q); slots.add(segs[s][3]+o); o+=8+a
            elif op==0x80:
                n,q=ul(q); k,q=ul(q)
                for _ in range(n): slots.add(segs[s][3]+o); o+=8+k
        base=segs[1][1]; end=base+segs[1][2]; t=[x for x in range(segs[2][3],segs[2][3]+segs[2][4]-128,8) if b[struct.unpack('<Q',b[x:x+8])[0]-base:][:5]==b'Hush\0' and x+8 in slots] if 0 else None
        tab=next(x for x in sorted(slots) if base<=(v:=struct.unpack('<Q',b[x:x+8])[0])<end and b[v-base:v-base+5]==b'Hush\0'); d={}
        for k in range(0,128,8):
            v=struct.unpack('<Q',b[tab+k:tab+k+8])[0]
            if base<=v<end: assert tab+k in slots,('address the loader would miss',k); d[k]=b[v-base:].split(b'\0',1)[0].decode()
            else: assert tab+k not in slots,('loader would change a plain value',k)
        out.append(d)
    return out
def icns(W,src,to):
    """Apple's icon shape has a margin around it."""
    kinds=[(b'icp4',16),(b'icp5',32),(b'ic11',32),(b'ic12',64),(b'ic07',128),(b'ic13',256),(b'ic08',256),(b'ic14',512),(b'ic09',512),(b'ic10',1024)]; body=b''
    for k,n in kinds:
        inner=round(n*824/1024); f=f'{W}/m{n}.png'; subprocess.run(['rsvg-convert','-w',str(inner),'-h',str(inner),src+'/branding/icon.svg','-o',f],check=True); subprocess.run(['convert',f,'-background','none','-gravity','center','-extent',f'{n}x{n}','PNG32:'+f],check=True)
        d=open(f,'rb').read(); body+=k+struct.pack('>I',len(d)+8)+d
    open(to,'wb').write(b'icns'+struct.pack('>I',len(body)+8)+body)
def finish(app,W,ver,stamp,src):
    C=app+'/Contents'; X=C+'/MacOS'
    for f in ('MacOS/crashreporter.app','MacOS/updater.app','MacOS/crashhelper','MacOS/pingsender','MacOS/nmhproxy','MacOS/libonnxruntime.dylib','MacOS/libmozinference.dylib','Library','embedded.provisionprofile','CodeResources','_CodeSignature','Resources/Assets.car','Resources/updater.ini','Resources/precomplete','Resources/removed-files','Resources/firefox.sig','Resources/XUL.sig','Resources/firefox.icns'):
        p=C+'/'+f
        if os.path.isdir(p): shutil.rmtree(p)
        elif os.path.exists(p): os.remove(p)
    for d,_,fs in os.walk(C):
        for f in fs:
            if f.endswith('.sig'): os.remove(d+'/'+f)
    os.rename(X+'/firefox',X+'/hush'); identity(X+'/hush',stamp); print(check(X+'/hush'))
    icns(W,src,C+'/Resources/hush.icns'); shutil.copy(C+'/Resources/hush.icns',C+'/Resources/document.icns')
    q=plistlib.load(open(C+'/Info.plist','rb'))
    for k in ('CFBundleIconName','SMPrivilegedExecutables'): q.pop(k,None)
    q.update(CFBundleExecutable='hush',CFBundleIdentifier='app.wren.browser',CFBundleName='Hush',CFBundleDisplayName='Hush',CFBundleGetInfoString='Hush '+ver,CFBundleShortVersionString=ver,CFBundleVersion=ver,CFBundleIconFile='hush.icns',CFBundleSignature='WREN')
    for k,v in q.items():
        if isinstance(v,str): q[k]=v.replace('Firefox','Hush')
    for d in q['CFBundleDocumentTypes']: d['CFBundleTypeIconFile']='document.icns'
    plistlib.dump(q,open(C+'/Info.plist','wb')); open(C+'/PkgInfo','w').write('APPLWREN')
    for f in glob.glob(C+'/**/InfoPlist.strings',recursive=True):
        d=open(f,'rb').read(); enc='utf-16' if d[:2] in(b'\xff\xfe',b'\xfe\xff') else 'utf-8'; open(f,'wb').write(d.decode(enc).replace('Firefox','Hush').replace('Nightly','Hush').encode(enc))
    for h in ('plugin-container','gpu-helper','media-plugin-helper'):
        f=f'{X}/{h}.app/Contents/Info.plist'; q=plistlib.load(open(f,'rb')); q['CFBundleIdentifier']='app.wren.browser.'+h.replace('-',''); plistlib.dump(q,open(f,'wb'))
    sign(app)
MAIN={k:True for k in ('com.apple.security.cs.disable-library-validation','com.apple.security.cs.allow-jit','com.apple.security.device.audio-input','com.apple.security.device.camera','com.apple.security.personal-information.location')}
def sign(app):
    e=os.path.dirname(app.rstrip('/'))+'/'; a=e+'.main.plist'; b=e+'.child.plist'; plistlib.dump(MAIN,open(a,'wb')); plistlib.dump({'com.apple.security.cs.allow-jit':True,'com.apple.security.cs.disable-library-validation':True},open(b,'wb'))
    kids=sum((['-e',f'Contents/MacOS/{h}.app:{b}'] for h in ('plugin-container','gpu-helper','media-plugin-helper')),[])
    r=subprocess.run([RC,'sign','-e',a,*kids,app],capture_output=True,text=True); os.remove(a); os.remove(b)
    if r.returncode: raise SystemExit(r.stdout[-3000:]+r.stderr[-3000:])
