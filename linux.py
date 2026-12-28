"""Linux: program name, icons, menu entry and install script."""
import os,shutil,glob,subprocess
def finish(out,W,src):
    os.rename(out+'/firefox-bin',out+'/hush-bin')
    for f in glob.glob(out+'/*.sig')+[out+'/firefox',out+'/icons']:
        shutil.rmtree(f) if os.path.isdir(f) else os.remove(f)
    for n in (16,32,48,64,128): shutil.copy(f'{W}/i{n}.png',f'{out}/browser/chrome/icons/default/default{n}.png')
    os.makedirs(out+'/icons'); shutil.copy(src+'/branding/icon.svg',out+'/icons/hush.svg')
    for n in (16,32,48,64,128,256): shutil.copy(f'{W}/i{n}.png',f'{out}/icons/{n}.png')
    here=os.path.dirname(os.path.abspath(__file__))
    for f in ('hush','install.sh','uninstall.sh','hush.desktop'): shutil.copy(f'{here}/linux/{f}',out+'/'+f)
    for f in ('hush','install.sh','uninstall.sh','hush-bin'): os.chmod(out+'/'+f,0o755)
