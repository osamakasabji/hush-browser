#!/bin/sh
# Builds Wren-Setup.exe on Linux.   sh windows.sh <unpacked official Windows build> <output file>
set -e; cd "$(dirname "$0")"; python3 build.py "$1" out-win win
python3 - <<'P'
import os
o='out-win'; f=open('unlist.nsh','w')
for r,d,fs in os.walk(o,topdown=False):
    rel=os.path.relpath(r,o).replace('/','\\')
    for x in fs: f.write('Delete "$INSTDIR\\%s"\n'%(x if rel=='.' else rel+'\\'+x))
    if rel!='.': f.write('RMDir "$INSTDIR\\%s"\n'%rel)
P
V=${HUSH_VERSION:-4.2.0}; makensis -V2 -DVER=$V -DSRC=$PWD/out-win -DICO=$PWD/work-win/wren.ico -DUNLIST=$PWD/unlist.nsh -DOUT="$2" installer.nsi
