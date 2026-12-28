// Where Hush kept its data while it was called Wren.
const at = (base, ...n) => { const f = base.clone(); for (const x of n) f.append(x); return f; }, home = () => Services.dirsvc.get("Home", Ci.nsIFile), xdg = (k, d) => { const v = Services.env.get(k); if (!v) return at(home(), d); const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile); f.initWithPath(v); return f; };
export function oldData() {
  if (Services.appinfo.OS === "WINNT") { const r = at(Services.dirsvc.get("AppData", Ci.nsIFile), "Wren Browser"); return { root: r, profiles: at(r, "Wren", "Profiles"), cache: at(Services.dirsvc.get("LocalAppData", Ci.nsIFile), "Wren Browser") }; }
  if (Services.appinfo.OS === "Darwin") { const r = at(home(), "Library", "Application Support", "Wren"); return { root: r, profiles: at(r, "Profiles"), cache: at(home(), "Library", "Caches", "Wren") }; }
  const r = at(xdg("XDG_CONFIG_HOME", ".config"), "wren"); return { root: r, profiles: at(r, "wren"), cache: at(xdg("XDG_CACHE_HOME", ".cache"), "wren") };
}
// After the move, the empty old folders go. Nothing is deleted while any profile with data is still in there.
export async function clearOld() {
  const o = oldData(); if (await IOUtils.exists(o.profiles.path)) for (const d of await IOUtils.getChildren(o.profiles.path)) for (const f of ["places.sqlite", "logins.json", "prefs.js"]) if (await IOUtils.exists(PathUtils.join(d, f))) { if (f !== "prefs.js" || (await IOUtils.readUTF8(PathUtils.join(d, f))).includes('"wren.version"')) return false; }
  if (Services.appinfo.OS !== "Darwin" || !(await IOUtils.exists(PathUtils.join(o.root.path, "Chromium")))) await IOUtils.remove(o.root.path, { recursive: true, ignoreAbsent: true }); await IOUtils.remove(o.cache.path, { recursive: true, ignoreAbsent: true }); return true;
}
