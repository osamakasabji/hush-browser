"""Installs a published version and lets it find, download and install the newest one from GitHub, closing it the ordinary way.   real_update.py <package> <its version> <folder for the report>"""
import sys,os
pk,old,rp=sys.argv[1:4]; sys.argv=['x',pk,old,'',rp]; src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'smoke.py'),encoding='utf-8').read(); exec(src[:src.index("MINE='const c=")])
Q='return [Wren.core.version,Wren.core.updater.stamp,Wren.core.updater.state,Wren.core.updater.next?.version||""]'
install(pkg); m=M(); a=m.js(Q); say('before',a); assert a[0]==old
m.js('await PlacesUtils.bookmarks.insert({parentGuid:PlacesUtils.bookmarks.toolbarGuid,url:"https://a.example/",title:"Keep me"}); Wren.core.updater.check()'); t=time.time()
try: m.wait('return Wren.core.updater.state==="ready"',240)
finally: say('found and downloaded, %.0fs'%(time.time()-t),m.js(Q),m.js('return Cc["@mozilla.org/consoleAPI-storage;1"].getService(Ci.nsIConsoleAPIStorage).getEvents().map(e=>(e.arguments||[]).map(String).join(" ")).filter(x=>/Hush/.test(x))'))
mark=(home+'/Contents/' if X else home+os.sep)+'old-version.txt'; open(mark,'w').write('x'); m.quit(); t=time.time(); say('closed the ordinary way')
while os.path.exists(mark) or not os.path.exists(exe):
    time.sleep(.5); running()
    if time.time()-t>200: say('FAIL not replaced'); sys.exit(1)
say('replaced after %.0fs'%(time.time()-t)); time.sleep(8); assert not running(),'it should stay closed'
m=M(); b=m.js(Q); say('after',b,m.js('return (await Wren.core.marks()).bookmarks.map(b=>b.t)')); m.js('await Wren.core.updater.check()'); c=m.js(Q); say('and now',c); m.quit(); assert b[1]>a[1] and c[2]=='current'; say('ok')
