# Reads and writes the engine's archives (omni.ja) the way Mozilla lays them out: index first, files uncompressed,
# files needed at start first, and a hint how much to read ahead. Wren 1.3 squeezed them instead, which made every start and every new tab slower.
import os,struct,zlib
def unjar(src,dst):
    d=open(src,'rb').read(); e=d.rfind(b'PK\5\6'); n,size,off=struct.unpack('<HII',d[e+10:e+20]); p=off; L=[]
    ahead=struct.unpack('<I',d[:4])[0] if d[4:8]==b'PK\1\2' else 0
    for _ in range(n):
        assert d[p:p+4]==b'PK\1\2'
        comp,csz,usz,nl,xl,cl,lo=struct.unpack('<H8xIIHHH8xI',d[p+10:p+46]); name=d[p+46:p+46+nl].decode(); p+=46+nl+xl+cl
        ln,lx=struct.unpack('<HH',d[lo+26:lo+30]); s=lo+30+ln+lx; raw=d[s:s+csz]
        if comp==8: raw=zlib.decompress(raw,-15)
        elif comp: raise Exception(comp)
        assert len(raw)==usz,name
        if name.endswith('/'): continue
        assert '..' not in name.split('/'); L.append((lo,name)); t=os.path.join(dst,name); os.makedirs(os.path.dirname(t),exist_ok=True); open(t,'wb').write(raw)
    L.sort(); return {'order':[x[1] for x in L],'early':sum(x[0]<ahead for x in L)}
def jar(src,dst,plan):
    have={os.path.relpath(os.path.join(r,f),src) for r,_,fs in os.walk(src) for f in fs}; old=[n for n in plan['order'] if n in have]; early=[n for n in plan['order'][:plan['early']] if n in have]
    mine=sorted(have-set(old)); names=early+mine+old[len(early):]; cut=len(early)+len(mine)
    data=[open(os.path.join(src,n),'rb').read() for n in names]; cd=sum(46+len(n.encode()) for n in names); at=4+cd+22; C=[]; body=[]; ahead=0
    for i,(n,b) in enumerate(zip(names,data)):
        nb=n.encode(); crc=zlib.crc32(b); head=struct.pack('<HHHHHIIIHH',20,0,0,0,(2010-1980)<<9|1<<5|1,crc,len(b),len(b),len(nb),0)
        body+= [b'PK\3\4'+head+nb,b]; C.append(b'PK\1\2'+struct.pack('<H',20)+head[:-2]+struct.pack('<HHHHII',0,0,0,0,0o644<<16,at)+nb); at+=30+len(nb)+len(b)
        if i+1==cut: ahead=at
    end=b'PK\5\6'+struct.pack('<HHHHIIH',0,0,len(names),len(names),cd,4,0)
    with open(dst,'wb') as f: f.write(struct.pack('<I',ahead)+b''.join(C)+end); f.writelines(body); f.write(end)
if __name__=='__main__':
    import sys,tempfile; t=tempfile.mkdtemp(); p=unjar(sys.argv[1],t); print(len(p['order']),p['early'])
