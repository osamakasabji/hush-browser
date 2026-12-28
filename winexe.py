"""Gives the Windows program its own identity: name table, icon, version details, file name."""
import struct,os,subprocess,re,shutil
import lief
def patch_identity(path,stamp):
    raw=bytearray(open(path,'rb').read()); pe=lief.parse(bytes(raw)); base=pe.optional_header.imagebase
    def off(va):
        for s in pe.sections:
            a=s.virtual_address+base
            if a<=va<a+s.virtual_size: return s.offset+va-a
    def va(o):
        for s in pe.sections:
            if s.offset<=o<s.offset+s.size: return s.virtual_address+base+o-s.offset
    def cs(v): o=off(v); return bytes(raw[o:raw.index(0,o)])
    bid=re.search(rb'https://crash-reports[^\0]*buildid=(\d{14})\0',raw).group(1); t=None
    for m in re.finditer(re.escape(bid)+rb'\0',raw):
        j=raw.find(struct.pack('<Q',va(m.start())))
        if j>0 and cs(struct.unpack('<Q',raw[j-32:j-24])[0])==b'Mozilla': t=j-32
    assert t,'name table not found'
    P=lambda k: struct.unpack('<Q',raw[t+k:t+k+8])[0]
    def setp(k,v): raw[t+k:t+k+8]=struct.pack('<Q',v)
    crash=P(80); o=off(crash); n=len(cs(crash)); assert n>60
    assert raw.count(struct.pack('<Q',crash))==1,'string is shared'
    assert len(stamp)==14; new=b'\0Hush\0Hush\0hush\0Firefox\0'+stamp.encode()+b'\0'; raw[o:o+n]=new.ljust(n,b'\0')
    setp(0,crash+1); setp(8,crash+6); setp(16,crash+11); setp(32,crash+24); setp(80,crash); setp(120,crash)  # vendor, name, remoting name; no crash server, no update server
    raw[t+56:t+60]=struct.pack('<I',struct.unpack('<I',raw[t+56:t+60])[0]&~8)             # crash reporter off
    # Sites need to see a normal "Firefox/162.0" user agent. That field was empty, so it has no relocation entry; reuse the one for the source revision.
    rva=lambda k: va(t+k)-base
    d=pe.data_directory(lief.PE.DataDirectory.TYPES.BASE_RELOCATION_TABLE); r=off(d.rva+base); end=r+d.size; done=False
    while r<end:
        page,size=struct.unpack('<II',raw[r:r+8])
        if not size: break
        if page==rva(112)&~0xfff:
            assert page==rva(96)&~0xfff
            for q in range(r+8,r+size,2):
                if struct.unpack('<H',raw[q:q+2])[0]==(10<<12)|(rva(112)&0xfff): raw[q:q+2]=struct.pack('<H',(10<<12)|(rva(96)&0xfff)); done=True
        r+=size
    assert done,'relocation not found'
    setp(112,0); setp(96,crash+16)
    # unsigned now: drop Mozilla's signature, which no longer applies
    lf=struct.unpack('<I',raw[0x3c:0x40])[0]; sec=lf+24+112+4*8; so,ss=struct.unpack('<II',raw[sec:sec+8])
    if ss: raw[sec:sec+8]=b'\0'*8; del raw[so:so+ss]
    open(path,'wb').write(raw)
    return {k:cs(P(k)) for k in (0,8,16,24,32,40,80,96,120)}
def finish(out,W,ver,stamp):
    os.rename(out+'/firefox.exe',out+'/hush.exe'); print(patch_identity(out+'/hush.exe',stamp))
    here=os.path.dirname(os.path.abspath(__file__))
    subprocess.run(['node',here+'/winres.js',out+'/hush.exe',W+'/wren.ico',ver],check=True)
    s=open(out+'/firefox.VisualElementsManifest.xml').read() ; os.remove(out+'/firefox.VisualElementsManifest.xml'); open(out+'/hush.VisualElementsManifest.xml','w').write(re.sub(r"BackgroundColor='[^']*'","BackgroundColor='#176545'",s))
    for f in os.listdir(out+'/browser/VisualElements'):
        n=re.search(r'_(\d+)',f).group(1); subprocess.run(['rsvg-convert','-w',n,'-h',n,here+'/src/branding/icon.svg','-o',out+'/browser/VisualElements/'+f],check=True)
