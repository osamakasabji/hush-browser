// Keeps Hush up to date. It asks this project's own page on GitHub, downloads a newer version in the background, checks it, and puts it in place after Hush has closed.
const lazy = {}; ChromeUtils.defineESModuleGetters(lazy, { Downloads: "resource://gre/modules/Downloads.sys.mjs" });
const P = Services.prefs, OS = Services.appinfo.OS, FEED = "https://github.com/osamakasabji/hush-browser/releases/latest/download/latest.json", KEY = { WINNT: "win", Darwin: "mac", Linux: "lin" }[OS], HOUR = 3600000;
const file = (k) => Services.dirsvc.get(k, Ci.nsIFile).path;
const MAC = `n=0; while kill -0 "$1" 2>/dev/null; do n=$((n+1)); [ $n -gt 240 ] && exit 1; sleep 0.5; done
t="$(dirname "$3")/.hush-new"; rm -rf "$t"; mkdir "$t" || exit 1
if ditto -xk "$2" "$t" && codesign --verify --deep --strict "$t/Hush.app"; then
  if mv "$3" "$t/old"; then mv "$t/Hush.app" "$3" || mv "$t/old" "$3"; fi
fi
[ -d "$3" ] && rm -rf "$t"
[ "$4" = 1 ] && open "$3"; exit 0`;
const LIN = `n=0; while kill -0 "$1" 2>/dev/null; do n=$((n+1)); [ $n -gt 240 ] && exit 1; sleep 0.5; done
t=$(mktemp -d "$HOME/.local/opt/.hush-XXXXXX") || exit 1
tar -xJf "$2" -C "$t" && sh "$t/hush/install.sh"; rm -rf "$t"
[ "$4" = 1 ] && exec "$3/hush"; exit 0`;
export const WrenUpdate = {
  state: "idle", // idle, checking, current, loading, ready, failed, manual
  get on() { return P.getBoolPref("wren.update.on", true); },
  get stamp() { return Number(Services.appinfo.appBuildID); },
  get dir() { return PathUtils.join(file("UAppData"), "updates"); },
  // Only a normally installed copy updates itself. One that runs from a download folder or a disk image can't be replaced.
  home() {
    const exe = Services.dirsvc.get("XREExeF", Ci.nsIFile), test = P.getStringPref("wren.update.home", "");
    if (OS === "WINNT") return exe.parent.path.toLowerCase() === (test || PathUtils.join(file("LocalAppData"), "Programs", "Hush")).toLowerCase() ? exe.parent.path : null;
    if (OS === "Darwin") { const app = exe.parent.parent.parent; return app.leafName.endsWith(".app") && !app.path.includes("/AppTranslocation/") && !app.path.startsWith("/Volumes/") && app.parent.isWritable() ? app.path : null; }
    return exe.parent.path === PathUtils.join(Services.env.get("HOME"), ".local", "opt", "hush") ? exe.parent.path : null;
  },
  start(tell) {
    this.tell = tell; Services.obs.addObserver(this, "quit-application"); if (!this.home()) this.state = "manual";
    const T = (this.timer = Cc["@mozilla.org/timer;1"].createInstance(Ci.nsITimer)); let n = 0;
    T.initWithCallback(() => { if (n++ === 0 || Date.now() - this.last > 12 * HOUR) if (this.on) this.check().catch(() => {}); }, P.getIntPref("wren.update.wait", 90000), Ci.nsITimer.TYPE_REPEATING_SLACK);
  },
  set(s) { this.state = s; this.tell?.(); },
  check() { return (this.busy ||= this.look().finally(() => { this.busy = null; })); },
  async look() {
    this.last = Date.now(); if (this.state === "ready" && !(await IOUtils.exists(this.path))) this.next = null; const home = this.home(), was = this.state; if (was !== "ready") this.set("checking");
    try {
      const feed = P.getStringPref("wren.update.url", FEED), r = await fetch(feed, { cache: "no-store", credentials: "omit" }); if (!r.ok) throw new Error("HTTP " + r.status);
      const m = await r.json(), f = m[KEY]; if (/^\d{14}$/.test(m.stamp) && !f) return this.set("current"); /* not out for this system yet */ if (!/^\d{14}$/.test(m.stamp) || !/^[0-9a-f]{64}$/.test(f.sha256) || !/^[\w.-]+$/.test(f.file)) throw new Error("the update list is not readable");
      if (Number(m.stamp) <= this.stamp) { this.next = null; await IOUtils.remove(this.dir, { recursive: true, ignoreAbsent: true }); P.clearUserPref("wren.update.tries"); return this.set("current"); }
      if (this.next?.stamp === m.stamp && this.state === "ready") return; this.next = m; if (!home || P.getIntPref("wren.update.tries", 0) > 2) return this.set("manual");
      const url = new URL(f.url, feed); if (url.protocol !== "https:" && !P.prefHasUserValue("wren.update.url")) throw new Error("not https");
      const path = PathUtils.join(this.dir, m.stamp + "-" + f.file), good = async () => (await IOUtils.exists(path)) && (await IOUtils.stat(path)).size === f.size && (await IOUtils.computeHexDigest(path, "sha256")) === f.sha256;
      if (!(await good())) { this.set("loading"); await IOUtils.remove(this.dir, { recursive: true, ignoreAbsent: true }); await IOUtils.makeDirectory(this.dir); await lazy.Downloads.fetch(url.href, path); if (!(await good())) { await IOUtils.remove(path, { ignoreAbsent: true }); throw new Error("the download was damaged"); } }
      this.path = path; this.set("ready");
    } catch (e) { console.warn("Hush update:", String(e)); this.set(was === "ready" ? "ready" : "failed"); }
  },
  restart() { if (this.state !== "ready") return; this.again = true; P.setBoolPref("browser.sessionstore.resume_session_once", true); Services.startup.quit(Services.startup.eAttemptQuit); Services.tm.idleDispatchToMainThread(() => { if (!Services.startup.shuttingDown) this.again = false; }, 5000); },
  observe(s, topic, how) {
    if (this.state !== "ready" || (how === "restart" && !this.again)) return; const home = this.home(); if (!home) return;
    P.setIntPref("wren.update.tries", P.getIntPref("wren.update.tries", 0) + 1); // cleared once the new version runs
    const go = (exe, args) => { const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile), p = Cc["@mozilla.org/process/util;1"].createInstance(Ci.nsIProcess); f.initWithPath(exe); p.init(f); p.startHidden = true; p.noShell = true; p.runw(false, args, args.length); }, pid = String(Services.appinfo.processID), again = this.again ? "1" : "0";
    try { if (OS === "WINNT") go(this.path, ["/S", "/UPDATE", ...(this.again ? ["/AGAIN"] : [])]); else go("/bin/sh", ["-c", OS === "Darwin" ? MAC : LIN, "hush-update", pid, this.path, home, again]); } catch (e) { console.error("Hush update:", e); }
  },
};
