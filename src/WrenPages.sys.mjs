// Loaded as the program starts, before the first tab is restored, so that these addresses always show Wren's own pages.
const PAGES = ["settings", "bookmarks", "history", "passwords"];
/* about:settings, about:bookmarks, about:history and about:passwords */
class Page {
  constructor(name, id) { this.name = name; this.classID = Components.ID(id); this.contractID = "@mozilla.org/network/protocol/about;1?what=" + name; }
  QueryInterface = ChromeUtils.generateQI([Ci.nsIAboutModule]);
  get uri() { return Services.io.newURI("chrome://browser/content/wren/page.html"); }
  newChannel(_u, info) { return Services.io.newChannelFromURIWithLoadInfo(this.uri, info); }
  getURIFlags() { return Ci.nsIAboutModule.ALLOW_SCRIPT | Ci.nsIAboutModule.IS_SECURE_CHROME_UI; }
  getChromeURI() { return this.uri; }
}

    const reg = Components.manager.QueryInterface(Ci.nsIComponentRegistrar);
    PAGES.forEach((n, i) => { const p = new Page(n, `{7d0c1f3e-5b0a-4c1e-9a57-2f6e0b9d4a1${i}}`); reg.registerFactory(p.classID, "Wren " + n, p.contractID, { createInstance: (iid) => p.QueryInterface(iid) }); });

// Hush was called Wren before 4.0, with another data folder and another program folder. On its first start it takes the data over: bookmarks, passwords, history, open tabs, settings.
if (Services.appinfo.processType === Services.appinfo.PROCESS_TYPE_DEFAULT) {
  const { oldData } = ChromeUtils.importESModule("resource:///modules/WrenMove.sys.mjs");
  const text = (f) => { const s = Cc["@mozilla.org/network/file-input-stream;1"].createInstance(Ci.nsIFileInputStream), t = Cc["@mozilla.org/scriptableinputstream;1"].createInstance(Ci.nsIScriptableInputStream); s.init(f, -1, 0, 0); t.init(s); let all = "", x; while ((x = t.read(65536))) all += x; t.close(); return all; };
  const adopt = () => {
    Services.obs.removeObserver(adopt, "final-ui-startup"); const P = Services.prefs, fresh = !P.prefHasUserValue("wren.version"), tries = P.getIntPref("wren.move.tries", 0); if (Services.env.get("HUSH_ADOPTED")) { P.setBoolPref("wren.move.done", true); return; } if (P.getBoolPref("wren.move.done", false) || (!fresh && tries > 4)) return;
    const leave = (then) => { const f = () => { Services.obs.removeObserver(f, "domwindowopened"); Services.tm.dispatchToMainThread(() => { try { then?.(); } catch (e) { console.error("Wren start:", e); } Services.startup.quit(Services.startup.eForceQuit); }); }; Services.obs.addObserver(f, "domwindowopened"); };
    try {
      const S = Cc["@mozilla.org/toolkit/profile-service;1"].getService(Ci.nsIToolkitProfileService), now = S.currentProfile; if (!now) return; let best = null, at = -1;
      const look = (dir, known) => { const f = dir.clone(); f.append("prefs.js"); let n = 0; for (const x of ["places.sqlite", "favicons.sqlite", "logins.json", "cookies.sqlite"]) { const y = dir.clone(); y.append(x); if (y.exists()) n += y.fileSize; } if (f.exists() && n > at && text(f).includes('"wren.version"')) { best = { dir, known }; at = n; /* the one with the most in it, when there are several */ } };
      if (fresh) for (const p of S.profiles) if (p !== now) look(p.rootDir, p);
      if (!best) { const old = oldData().profiles; if (old.exists()) for (const d of old.directoryEntries) if (d.isDirectory() && ![...S.profiles].some((p) => p.rootDir.equals(d))) look(d, null); }
      if (!best) { P.setBoolPref("wren.move.done", true); return; } P.setIntPref("wren.move.tries", tries + 1); let use = best.known;
      if (!use) {
        use = S.createProfile(best.dir, "hush", "hush"); let free = true; try { use.lock({}).unlock(); } catch { free = false; }
        if (!free) { use.remove(false); S.flush(); Services.prompt.alert(null, "Hush", "Wren is still open. Close it, then open Hush again, so that your bookmarks and passwords can move over."); leave(); return; }
        const to = now.rootDir.parent.clone(); to.append(best.dir.leafName); let moved = null; if (!to.exists()) try { best.dir.clone().moveTo(now.rootDir.parent, best.dir.leafName); moved = to; } catch (e) { console.error("Wren folder:", e); }
        if (moved) { use.remove(false); use = S.createProfile(moved, "hush", "hush"); } // otherwise the data is used where it is
      }
      S.defaultProfile = use; S.flush(); Services.env.set("HUSH_ADOPTED", "1");
      leave(() => { if (Services.appinfo.OS === "Linux") { const f = Services.dirsvc.get("GreD", Ci.nsIFile); f.append("hush"); const run = Cc["@mozilla.org/process/util;1"].createInstance(Ci.nsIProcess); run.init(f); run.startHidden = false; run.run(false, ["-P", use.name], 2); } else Services.startup.createInstanceWithProfile(use); }); // a plain restart would keep the empty profile
    } catch (e) { console.error("Wren profile:", e); }
  };
  Services.obs.addObserver(adopt, "final-ui-startup");
}
