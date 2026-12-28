"""Checks that every library and function the Windows build needs is present.   checkdeps.py <folder>"""
import lief,os,sys
lief.logging.disable(); root=sys.argv[1]
have={f.lower():os.path.join(r,f) for r,_,fs in os.walk(root) for f in fs if f.lower().endswith(('.dll','.exe'))}
B={n:lief.PE.parse(p) for n,p in have.items()}; ex={n:{e.name for e in b.exported_functions} for n,b in B.items()}
outside=set(); bad=0
for n,b in B.items():
    for l in list(b.imports)+list(b.delay_imports):
        d=l.name.lower()
        if d not in B: outside.add(d); continue
        for e in l.entries:
            if not e.is_ordinal and e.name not in ex[d]: bad+=1; print('missing function:',n,'needs',d,e.name)
lost=[d for d in outside if d.startswith(('msvc','vcruntime','concrt','moz','nss','vccorlib'))]
print('expected from Windows itself:',' '.join(sorted(d for d in outside if not d.startswith(('api-ms','ext-ms')))))
print('missing libraries:',lost or 'none','| missing functions:',bad); sys.exit(bool(lost or bad))
