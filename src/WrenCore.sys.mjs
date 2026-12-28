// Wren's shared part, one per program: bookmarks, history, passwords, downloads, settings and the move from Wren 2.
const lazy = {};
ChromeUtils.defineESModuleGetters(lazy, {
  PlacesUtils: "resource://gre/modules/PlacesUtils.sys.mjs", Downloads: "resource://gre/modules/Downloads.sys.mjs", DownloadHistory: "resource://gre/modules/DownloadHistory.sys.mjs", AddonManager: "resource://gre/modules/AddonManager.sys.mjs",
  PrivateBrowsingUtils: "resource://gre/modules/PrivateBrowsingUtils.sys.mjs", BookmarkHTMLUtils: "resource://gre/modules/BookmarkHTMLUtils.sys.mjs", Sanitizer: "resource:///modules/Sanitizer.sys.mjs", FileUtils: "resource://gre/modules/FileUtils.sys.mjs",
});
ChromeUtils.defineESModuleGetters(lazy, { WrenTranslate: "resource:///modules/WrenTranslate.sys.mjs", WrenKeys: "resource:///modules/WrenKeys.sys.mjs", WrenUpdate: "resource:///modules/WrenUpdate.sys.mjs" });
const P = Services.prefs, UBO = "uBlock0@raymondhill.net";
const web = (u) => /^https?:/.test(u || "");
export const TEAMS = /^https:\/\/teams\.(microsoft\.com|live\.com|cloud\.microsoft)\//;
const bool = (k, d = false) => P.getBoolPref(k, d);

export const WrenCore = {
  started: false, pages: new Set(), windows: new Set(),
  start() {
    if (this.started) return; this.started = true;
    ChromeUtils.registerWindowActor("WrenPage", { parent: { esModuleURI: "resource:///actors/WrenPageParent.sys.mjs" }, child: { esModuleURI: "resource:///actors/WrenPageChild.sys.mjs", events: { contextmenu: { capture: true, mozSystemGroup: true } } }, safeForUntrustedWebProcess: true, allFrames: true });
    ChromeUtils.importESModule("resource:///modules/AboutNewTab.sys.mjs").AboutNewTab.newTabURL = "chrome://browser/content/wren/start.html"; // an empty page of Wren itself, which needs no process of its own
    this.letters(); P.addObserver("wren.text", () => this.letters());
    this.theme(); P.addObserver("wren.theme", () => this.theme());
    lazy.PlacesUtils.observers.addListener(["bookmark-added", "bookmark-removed", "bookmark-moved", "bookmark-title-changed", "bookmark-url-changed", "page-visited", "page-removed", "page-title-changed", "history-cleared"], (ev) => { const marks = ev.some((e) => e.type.startsWith("bookmark")); if (marks) this.tree = null; this.tell(marks); });
    Services.obs.addObserver(() => this.tell(), "passwordmgr-storage-changed");
    this.sleeper = Cc["@mozilla.org/timer;1"].createInstance(Ci.nsITimer); this.sleeper.initWithCallback(() => this.sleep(), 60000, Ci.nsITimer.TYPE_REPEATING_SLACK);
    if (P.getIntPref("wren.version", 0) < 33) { const to = P.getStringPref("wren.translate.to", ""); if (to && !P.getStringPref("browser.translations.mostRecentTargetLanguages", "")) P.setStringPref("browser.translations.mostRecentTargetLanguages", to === "zh-CN" ? "zh-Hans" : to); P.clearUserPref("wren.translate.to"); P.setIntPref("wren.version", 33); if (P.getIntPref("wren.sleep", 0) === 30) P.clearUserPref("wren.sleep"); } // tabs no longer go to sleep on a timer unless you ask for it
    if (P.getIntPref("wren.version", 0) < 34) { for (const h of ["teams.microsoft.com", "teams.live.com", "teams.cloud.microsoft"]) Services.perms.addFromPrincipal(Services.scriptSecurityManager.createContentPrincipal(Services.io.newURI("https://" + h), {}), "autoplay-media", Services.perms.ALLOW_ACTION); P.setIntPref("wren.version", 34); } // so a call in Teams can ring
    if (Services.appinfo.OS === "WINNT") { lazy.WrenKeys.go = (back) => Services.wm.getMostRecentBrowserWindow()?.Wren.turn(back); P.addObserver("wren.alttab", () => this.keys()); }
    this.extensions();
    if (P.getIntPref("wren.version", 0) < 35) { for (const k of P.getChildList("wren.weather.")) P.clearUserPref(k); P.setIntPref("wren.version", 35); }
    const drm = () => { if (bool("media.eme.enabled")) P.setBoolPref("media.gmp-widevinecdm.allow-chromium-update", true); else P.clearUserPref("media.gmp-widevinecdm.allow-chromium-update"); }; drm(); P.addObserver("media.eme.enabled", drm); // Google is contacted for the video component only after you switch protected video on
    try { lazy.WrenUpdate.start(() => this.tell()); } catch (e) { console.error("Wren update:", e); }
    Services.tm.idleDispatchToMainThread(() => ChromeUtils.importESModule("resource:///modules/WrenMove.sys.mjs").clearOld().catch((e) => console.error("Wren folders:", e)), 20000);
    if (P.getIntPref("wren.version", 0) < 36) this.vpnOut().then(() => P.setIntPref("wren.version", 36)).catch((e) => console.error("Wren VPN:", e));
    this.push(); Services.obs.addObserver((s) => { try { if (s?.QueryInterface(Ci.nsIPermission).type === "desktop-notification") this.push(); } catch {} }, "perm-changed"); this.tidyLater();
    this.blocker(); Services.tm.idleDispatchToMainThread(() => this.watchDownloads().catch(console.error), 3000); this.ready = this.move().catch((e) => console.error("Wren move:", e));
  },
  tell(marks = true) { this.tm ||= marks; if (this.t) return; this.t = Cc["@mozilla.org/timer;1"].createInstance(Ci.nsITimer); this.t.initWithCallback(() => { this.t = null; for (const p of this.pages) p.wren?.H.page?.(); const m = this.tm; this.tm = false; for (const w of this.windows) if (m || w.Wren.type === "history") w.Wren.refresh(); }, 60, Ci.nsITimer.TYPE_ONE_SHOT); },

  /* ---- look ---- */
  // Windows draws text lighter than Linux does. "linux" and "strong" ask for darker edges; "windows" leaves everything as Windows has it.
  LETTERS: { linux: [100, 1800], strong: [180, 2000], windows: [-1, -1] },
  letters() { if (Services.appinfo.OS !== "WINNT") return; const D = P.getDefaultBranch(""), [c, g] = this.LETTERS[P.getStringPref("wren.text", "linux")] || this.LETTERS.linux; D.setIntPref("gfx.font_rendering.cleartype_params.enhanced_contrast", c); D.setIntPref("gfx.font_rendering.cleartype_params.gamma", g); },
  theme() { const t = P.getStringPref("wren.theme", "system"); if (t === "system") P.clearUserPref("ui.systemUsesDarkTheme"); else P.setIntPref("ui.systemUsesDarkTheme", t === "dark" ? 1 : 0); },

  /* ---- Alt+Tab, on Windows ---- */
  keys() { if (Services.appinfo.OS !== "WINNT" && !P.getBoolPref("wren.test.keys", false)) return; const w = Services.focus.activeWindow, want = bool("wren.alttab", true) && !!w?.gBrowser && w.gBrowser.visibleTabs.length > 1; if (want) lazy.WrenKeys.start(P.getStringPref("wren.test.user32", "user32.dll")); lazy.WrenKeys.hold(want); },
  get updater() { return lazy.WrenUpdate; },
  get translator() { return lazy.WrenTranslate; },
  /* ---- the button of an extension you add goes beside the shield, since Wren has no extensions menu ---- */
  extensions() {
    const { CustomizableUI: C } = ChromeUtils.importESModule("moz-src:///browser/components/customizableui/CustomizableUI.sys.mjs"), put = (id) => { if (!/-browser-action$/.test(id)) return; const at = C.getPlacementOfWidget("ublock0_raymondhill_net-browser-action"); C.addWidgetToArea(id, C.AREA_NAVBAR, at?.area === C.AREA_NAVBAR ? at.position + 1 : undefined); };
    C.addListener({ onWidgetAdded: (id, area) => { if (area === C.AREA_ADDONS) Services.tm.dispatchToMainThread(() => { if (C.getPlacementOfWidget(id)?.area === C.AREA_ADDONS) put(id); }); } }); for (const id of C.getWidgetIdsInArea(C.AREA_ADDONS)) put(id);
  },

  push() { const on = P.getIntPref("permissions.default.desktop-notification", 0) !== 2 && Services.perms.all.some((p) => p.type === "desktop-notification" && p.capability === Services.perms.ALLOW_ACTION); if (on !== bool("dom.push.connection.enabled")) P.setBoolPref("dom.push.connection.enabled", on); }, // the notification connection exists only when a site may use it

  async vpnOut() { for (const a of await lazy.AddonManager.getAddonsByTypes(["extension"])) if (/proton/i.test(a.name) && /vpn/i.test(a.name)) await a.uninstall(); for (const k of P.getChildList("wren.vpn.")) P.clearUserPref(k); }, // 3.5 offered Proton VPN; this takes it out again, once

  /* ---- ads ---- */
  async blocker() { // uBlock Origin is part of Wren: always there, also in private windows
    try {
      let a = await lazy.AddonManager.getAddonByID(UBO);
      if (!bool("wren.blocker.set")) { const { ExtensionPermissions } = ChromeUtils.importESModule("resource://gre/modules/ExtensionPermissions.sys.mjs"); await ExtensionPermissions.add(UBO, { permissions: ["internal:privateBrowsingAllowed"], origins: [] }); P.setBoolPref("wren.blocker.set", true); }
      if (!a) { const f = Services.dirsvc.get("GreD", Ci.nsIFile); for (const n of ["blocker", "ublock-origin.xpi"]) f.append(n); const i = await lazy.AddonManager.getInstallForFile(f, "application/x-xpinstall", { source: "wren" }); await i.install(); }
    } catch (e) { console.error("Wren blocker:", e); }
  },

  // Adds uBlock Origin's own phishing list to the lists it already uses, once. After that the choice is yours, in its settings.
  async phishing() {
    if (bool("wren.blocker.phishing")) return;
    const { ExtensionStorageIDB: S } = ChromeUtils.importESModule("resource://gre/modules/ExtensionStorageIDB.sys.mjs"), x = WebExtensionPolicy.getByID(UBO)?.extension; if (!x) return; const db = await S.open(S.getStoragePrincipal(x), false), l = (await db.get("selectedFilterLists")).selectedFilterLists;
    if (!Array.isArray(l) || !l.includes("ublock-filters")) return; if (l.includes("curben-phishing")) P.setBoolPref("wren.blocker.phishing", true); else await db.set({ selectedFilterLists: [...l, "curben-phishing"] }); // it reads this the next time Wren starts
  },
  async blockerPage(win) { const a = await lazy.AddonManager.getAddonByID(UBO); if (a?.optionsURL) win.openTrustedLinkIn(a.optionsURL, "tab"); },

  /* ---- tabs that have not been used for a while give their memory back ---- */
  KEEP: 5, // the tabs used last always stay awake
  sleep() {
    const mins = P.getIntPref("wren.sleep", 15); if (!mins) return; const old = Date.now() - mins * 60000, all = [...this.windows].flatMap((w) => [...(w.gBrowser?.tabs || [])].filter((t) => t.linkedPanel)).sort((a, b) => b.lastAccessed - a.lastAccessed);
    for (const t of all.slice(this.KEEP)) if (!t.selected && !t.splitview && !t.pinned && !t.undiscardable && !t.soundPlaying && !t.hasAttribute("busy") && !t._sharingState?.webRTC?.sharing && !t.pictureinpicture && t.lastAccessed < old && web(t.linkedBrowser.currentURI?.spec)) try { t.ownerDocument.defaultView.gBrowser.discardBrowser(t); } catch (e) { console.error("Wren sleep:", e); }
  },
  /* ---- memory that pages and the ad blocker no longer need goes back, while you are not doing anything ---- */
  quiet() { for (const w of this.windows) for (const t of w.gBrowser?.tabs || []) if (t.soundPlaying || t._sharingState?.webRTC?.sharing) return false; return true; },
  tidy() { if (Date.now() - (this.tidied || 0) < 300000 || !this.quiet()) return false; this.tidied = Date.now(); Services.obs.notifyObservers(null, "child-mmu-request"); return true; },
  tidyLater() {
    const I = Cc["@mozilla.org/widget/useridleservice;1"].getService(Ci.nsIUserIdleService); I.addIdleObserver({ observe: (s, topic) => { if (topic === "idle") this.tidy(); } }, 60);
    const T = (this.tidyTimer = Cc["@mozilla.org/timer;1"].createInstance(Ci.nsITimer)); let n = 0; T.initWithCallback(() => { let still = 9999; try { still = I.idleTime; } catch {} if (n === 7) this.phishing().catch((e) => console.error("Wren lists:", e)); if (++n >= 8 && still > 2500 && this.tidy()) T.cancel(); }, 5000, Ci.nsITimer.TYPE_REPEATING_SLACK); // once, soon after starting: the ad blocker has just finished reading its lists
  },

  /* ---- bookmarks. The top level is the bookmarks bar. ---- */
  async sql(q, a) { return (await (await lazy.PlacesUtils.promiseDBConnection()).executeCached(q, a)); },
  async marks() {
    if (this.tree) return this.tree;
    const B = lazy.PlacesUtils.bookmarks, rows = (await this.sql("SELECT b.id, b.guid, b.type, b.parent, b.position, b.title, h.url FROM moz_bookmarks b LEFT JOIN moz_places h ON h.id = b.fk ORDER BY b.parent, b.position")).map((r) => ({ id: r.getResultByIndex(0), guid: r.getResultByIndex(1), type: r.getResultByIndex(2), p: r.getResultByIndex(3), pos: r.getResultByIndex(4), t: r.getResultByIndex(5) || "", u: r.getResultByIndex(6) }));
    const kids = new Map(), root = (g) => rows.find((r) => r.guid === g); for (const r of rows) { if (!kids.has(r.p)) kids.set(r.p, []); kids.get(r.p).push(r); }
    const folders = [], bookmarks = [], ids = new Map([[0, { guid: B.toolbarGuid }]]);
    const walk = (from, as) => { for (const r of kids.get(from) || []) if (r.type === 2) { folders.push({ id: r.id, t: r.t || "Folder", p: as }); ids.set(r.id, r); walk(r.id, r.id); } else if (r.type === 1 && r.u && !r.u.startsWith("place:")) { bookmarks.push({ id: r.id, t: r.t || r.u, u: r.u, f: as, i: "page-icon:" + r.u }); ids.set(r.id, r); } };
    walk(root(B.toolbarGuid).id, 0);
    for (const [g, t] of [[B.menuGuid, "More bookmarks"], [B.unfiledGuid, "Other bookmarks"]]) { const r = root(g); if (r && kids.get(r.id)?.some((x) => x.type !== 3)) { folders.push({ id: r.id, t, p: 0, fixed: true }); ids.set(r.id, r); walk(r.id, r.id); } }
    const flat = [], down = (p, d) => { for (const f of folders) if (f.p === p) { flat.push({ id: f.id, t: f.t, d }); down(f.id, d + 1); } }; flat.push({ id: 0, t: "Bookmarks", d: 0 }); down(0, 1);
    return (this.tree = { folders, bookmarks, flat, ids });
  },
  async guid(id) { return (await this.marks()).ids.get(id)?.guid; },
  async markOf(url) { const t = await this.marks(); if (!t.byUrl) { t.byUrl = new Map(); for (const b of t.bookmarks) if (!t.byUrl.has(b.u)) t.byUrl.set(b.u, b); } return t.byUrl.get(url) || null; },
  async bookmark(url, title) {
    const have = await this.markOf(url); if (have) return { mark: have, fresh: false }; const last = await this.guid(P.getIntPref("wren.folder", 0)), B = lazy.PlacesUtils.bookmarks;
    await B.insert({ parentGuid: last || B.toolbarGuid, url, title: title || url }); this.tree = null; return { mark: await this.markOf(url), fresh: true };
  },
  async editMark({ id, t, u, f, newFolder }) {
    const B = lazy.PlacesUtils.bookmarks, guid = await this.guid(id); if (!guid) return null; const up = { guid };
    if (t !== undefined) up.title = t; if (u !== undefined) { const x = /^[a-z][\w+.-]*:/i.test(u) ? u : "https://" + u; try { up.url = new URL(x).href; } catch { return { bad: true }; } if (!web(up.url)) return { bad: true }; }
    if (newFolder) { const n = await B.insert({ parentGuid: B.toolbarGuid, type: B.TYPE_FOLDER, title: newFolder }); up.parentGuid = n.guid; up.index = -1; this.tree = null; for (const [k, v] of (await this.marks()).ids) if (v.guid === n.guid) P.setIntPref("wren.folder", k); }
    else if (f !== undefined) { const g = await this.guid(f); if (g && (await B.fetch(guid)).parentGuid !== g) { up.parentGuid = g; up.index = -1; } P.setIntPref("wren.folder", f); }
    await B.update(up); this.tree = null; return { ok: true };
  },
  async folder({ id, p = 0, t }) {
    const B = lazy.PlacesUtils.bookmarks; if (id) { await B.update({ guid: await this.guid(id), title: t || "Folder" }); this.tree = null; return id; }
    const n = await B.insert({ parentGuid: (await this.guid(p)) || B.toolbarGuid, type: B.TYPE_FOLDER, title: t || "New folder", index: 0 }); this.tree = null; for (const [k, v] of (await this.marks()).ids) if (v.guid === n.guid) return k; return 0;
  },
  async unmark(list) {
    const B = lazy.PlacesUtils.bookmarks, tree = await this.marks(); this.gone = [];
    for (const id of [].concat(list)) { const guid = tree.ids.get(id)?.guid; if (!guid || tree.folders.some((f) => f.id === id && f.fixed)) continue; const at = await B.fetch(guid); if (!at) continue; this.gone.push({ parentGuid: at.parentGuid, index: at.index, node: await lazy.PlacesUtils.promiseBookmarksTree(guid) }); await B.remove(guid); }
    this.tree = null;
  },
  async undoMarks() {
    const B = lazy.PlacesUtils.bookmarks, make = async (n, parentGuid, index) => { const f = n.type === lazy.PlacesUtils.TYPE_X_MOZ_PLACE_CONTAINER; if (!f && !n.uri) return; const x = await B.insert(f ? { parentGuid, index, type: B.TYPE_FOLDER, title: n.title } : { parentGuid, index, url: n.uri, title: n.title }); if (f) for (const [i, k] of (n.children || []).entries()) await make(k, x.guid, i); };
    for (const g of (this.gone || []).reverse()) await make(g.node, (await B.fetch(g.parentGuid)) ? g.parentGuid : B.toolbarGuid, g.index); this.gone = []; this.tree = null;
  },
  async moveMarks({ ids, f = 0, before }) {
    const B = lazy.PlacesUtils.bookmarks, t = await this.marks(), to = t.ids.get(f)?.guid, guids = ids.filter((i) => !t.folders.some((x) => x.id === i && x.fixed)).map((i) => t.ids.get(i)?.guid).filter(Boolean); if (!to || !guids.length) return null;
    for (let x = f; x; x = t.folders.find((y) => y.id === x)?.p) if (ids.includes(x)) return { bad: true };
    await B.moveToFolder(guids, to, before > 0 ? t.ids.get(before).pos : -1); this.tree = null; return { ok: true };
  },
  async exportHtml(win) { const f = await this.pick(win, "save", "Hush bookmarks.html", "*.html"); if (!f) return null; await lazy.BookmarkHTMLUtils.exportToFile(f.path); return { ok: true }; },
  async importHtml(win) { const f = await this.pick(win, "open", "", "*.html; *.htm"); if (!f) return null; try { return { n: await lazy.BookmarkHTMLUtils.importFromFile(f.path, { replace: false, source: lazy.PlacesUtils.bookmarks.SOURCES.IMPORT }) }; } catch (e) { console.error("Wren import:", e); return { n: -1 }; } finally { this.tree = null; } },
  pick(win, mode, name, filter) { const p = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker); p.init(win.browsingContext, mode === "save" ? "Save" : mode === "folder" ? "Choose a folder" : "Choose a file", { save: p.modeSave, open: p.modeOpen, folder: p.modeGetFolder }[mode]); if (name) p.defaultString = name; if (filter) { p.appendFilter(filter, filter); p.appendFilters(p.filterAll); } return new Promise((done) => p.open((r) => done(r === p.returnCancel ? null : p.file))); },

  /* ---- history ---- */
  async history(n) { return (await this.sql("SELECT url, title, last_visit_date / 1000 FROM moz_places WHERE last_visit_date NOT NULL AND hidden = 0 AND url >= 'http' AND url < 'httpt' ORDER BY last_visit_date DESC LIMIT :n", { n })).map((r) => ({ u: r.getResultByIndex(0), t: r.getResultByIndex(1) || "", d: r.getResultByIndex(2), i: "page-icon:" + r.getResultByIndex(0) })); },
  unvisit(u) { return lazy.PlacesUtils.history.remove(u); },
  async clearRecent(hours) { const S = lazy.Sanitizer, now = Date.now() * 1000; await S.sanitize(["browsingHistoryAndDownloads"], { range: hours ? [now - hours * 36e8, now] : null, ignoreTimespan: !hours }); await S.sanitize(["cookiesAndStorage", "cache"], { range: null, ignoreTimespan: true }); this.tell(); },

  /* ---- downloads ---- */
  async watchDownloads() {
    this.down = new Map(); let id = 0;
    for (const [key, type] of [[false, lazy.Downloads.PUBLIC], [true, lazy.Downloads.PRIVATE]]) {
      const list = key ? await lazy.Downloads.getList(type) : await lazy.DownloadHistory.getList({ type, maxHistoryResults: 60 }); let loading = true;
      await list.addView({
        onDownloadAdded: (d) => { this.down.set(d, { id: ++id, priv: key, at: +(d.startTime || Date.now()), d }); if (!loading && !d.stopped) this.arrived(key); this.toldDown(); },
        onDownloadChanged: () => this.toldDown(), onDownloadRemoved: (d) => { this.down.delete(d); this.toldDown(); },
      }); loading = false;
    }
  },
  arrived(priv) { if (!bool("wren.downloads.show", true)) return; const w = Services.wm.getMostRecentBrowserWindow(); if (w?.Wren && lazy.PrivateBrowsingUtils.isWindowPrivate(w) === priv) w.Wren.show("downloads", { quiet: true }); },
  toldDown() { if (this.td) return; this.td = Cc["@mozilla.org/timer;1"].createInstance(Ci.nsITimer); this.td.initWithCallback(() => { this.td = null; for (const w of this.windows) w.Wren.downloadsChanged(); }, 120, Ci.nsITimer.TYPE_ONE_SHOT); },
  downloads(priv) {
    return [...(this.down?.values() || [])].filter((x) => x.priv === priv).sort((a, b) => b.at - a.at || b.id - a.id).slice(0, 100).map((x) => {
      const d = x.d, held = d.hasBlockedData || d.error?.becauseBlockedByReputationCheck, state = d.succeeded ? "completed" : !d.stopped || (d.canceled && d.hasPartialData) ? "progressing" : d.canceled ? "cancelled" : "interrupted";
      return { id: x.id, name: d.target?.path ? PathUtils.filename(d.target.path) : d.source.url, url: d.source.url, got: d.succeeded ? d.target.size || d.totalBytes || 0 : d.currentBytes || 0, total: d.hasProgress ? d.totalBytes : 0, state, held, paused: state === "progressing" && d.stopped, stalled: false, missing: d.succeeded && (d.deleted || d.target.exists === false), end: d.stopped ? +(d.endTime || d.startTime || 0) : 0 };
    });
  },
  dl(id) { for (const x of this.down.values()) if (x.id === id) return x.d; return null; },
  async clearDownloads(priv) { const L = await lazy.Downloads.getList(priv ? lazy.Downloads.PRIVATE : lazy.Downloads.PUBLIC); await L.removeFinished(); for (const d of await L.getAll()) if (d.stopped && !(d.canceled && d.hasPartialData)) { await L.remove(d); d.finalize(true).catch(() => {}); } if (!priv) await lazy.PlacesUtils.history.removeVisitsByFilter({ transition: lazy.PlacesUtils.history.TRANSITIONS.DOWNLOAD }).catch(console.error); },
  async dropDownload(id) { const d = this.dl(id); if (!d) return; if (!d.stopped) await d.cancel().catch(() => {}); else if (d.canceled && d.hasPartialData) await d.removePartialData().catch(() => {}); const priv = !!d.source.isPrivate, L = await lazy.Downloads.getList(priv ? lazy.Downloads.PRIVATE : lazy.Downloads.PUBLIC), all = await L.getAll(), real = all.find((x) => x === d || (x.target.path === d.target?.path && x.source.url === d.source.url)); if (real) { await L.remove(real); real.finalize(true).catch(() => {}); } if (!priv) await lazy.PlacesUtils.history.remove(d.source.url).catch(() => {}); for (const [k, x] of this.down) if (x.id === id) this.down.delete(k); this.toldDown(); },
  async pauseDownload(id) { const d = this.dl(id); if (d) d.stopped ? d.start().catch(() => {}) : await d.cancel().catch(() => {}); },
  openDownload(id, folder) { const d = this.dl(id); if (!d?.target?.path) return; const { DownloadsCommon } = ChromeUtils.importESModule("moz-src:///browser/components/downloads/DownloadsCommon.sys.mjs"); if (folder) DownloadsCommon.showDownloadedFile(new lazy.FileUtils.File(d.target.path)); else DownloadsCommon.openDownload(d); },
  async openDownloadsFolder() { const { DownloadsCommon } = ChromeUtils.importESModule("moz-src:///browser/components/downloads/DownloadsCommon.sys.mjs"); DownloadsCommon.showDirectory(new lazy.FileUtils.File(await lazy.Downloads.getPreferredDownloadsDirectory())); },

  /* ---- passwords: kept by the engine, encrypted, on this computer only ---- */
  async logins() { return (await Services.logins.getAllLogins()).filter((l) => web(l.origin)); },
  async login(id) { return (await this.logins()).find((l) => l.QueryInterface(Ci.nsILoginMetaInfo).guid === id); },
  async pwList() { const l = (await this.logins()).map((x) => ({ id: x.QueryInterface(Ci.nsILoginMetaInfo).guid, k: x.displayOrigin.replace(/^https?:\/\//, "").replace(/^www\./, ""), url: x.origin, u: x.username })); return { ok: true, list: l.sort((a, b) => a.k.localeCompare(b.k)), never: (await Services.logins.getAllDisabledHosts()) }; },
  async pwShow(id) { return (await this.login(id))?.password; },
  async pwCopy({ id, what }) { const l = await this.login(id); if (!l) return; const v = what === "u" ? l.username : l.password, H = Cc["@mozilla.org/widget/clipboardhelper;1"].getService(Ci.nsIClipboardHelper); H.copyString(v, null, what === "u" ? undefined : H.SENSITIVE); if (what === "u") return; this.wipe = Cc["@mozilla.org/timer;1"].createInstance(Ci.nsITimer); this.wipe.initWithCallback(() => this.wipeClipboard(v), 60000, Ci.nsITimer.TYPE_ONE_SHOT); },
  wipeClipboard(v) { const t = Cc["@mozilla.org/widget/transferable;1"].createInstance(Ci.nsITransferable); t.init(null); t.addDataFlavor("text/plain"); Services.clipboard.getData(t, Services.clipboard.kGlobalClipboard); const o = {}; try { t.getTransferData("text/plain", o); if (o.value.QueryInterface(Ci.nsISupportsString).data === v) Services.clipboard.emptyClipboard(Services.clipboard.kGlobalClipboard); } catch {} },
  async pwEdit({ id, u, p }) { const l = await this.login(id); if (!l || !p) return; const n = l.clone(); n.username = u; n.password = p; await Services.logins.modifyLoginAsync(l, n); },
  async pwRemove(id) { const l = await this.login(id); if (l) await Services.logins.removeLoginAsync(l); },
  pwAllow(h) { Services.logins.setLoginSavingEnabled(h, true); this.tell(); },
  async pwAdd(rows) { // adds what is new, replaces the password where it changed, keeps the rest
    const have = await this.logins(); let n = 0; for (const { url, u, p, at } of rows) { let o; try { o = new URL(url).origin; } catch { continue; } if (!web(o) || !p) continue; const old = have.find((l) => l.origin === o && l.username === (u || "")); if (old?.password === p) continue; try { if (old) { const m = old.clone(); m.password = p; await Services.logins.modifyLoginAsync(old, m); } else { const l = Cc["@mozilla.org/login-manager/loginInfo;1"].createInstance(Ci.nsILoginInfo); l.init(o, "", null, u || "", p, "", ""); if (at) { l.QueryInterface(Ci.nsILoginMetaInfo); l.timeLastUsed = l.timeCreated = l.timePasswordChanged = at; } have.push(await Services.logins.addLoginAsync(l)); } n++; } catch (e) { console.error("Wren password:", e.message); } } return n;
  },
  csv(t) { const rows = []; let row = [], cell = "", q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; } else if (c === '"') q = true; else if (c === ",") { row.push(cell); cell = ""; } else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; row.push(cell); cell = ""; if (row.some(Boolean)) rows.push(row); row = []; } else cell += c; } row.push(cell); if (row.some(Boolean)) rows.push(row); return rows; },
  async pwImport(win) { const f = await this.pick(win, "open", "", "*.csv"); return f && this.pwRead(f.path); },
  async pwRead(path) { const rows = this.csv(await IOUtils.readUTF8(path)), head = (rows.shift() || []).map((h) => h.trim().toLowerCase().replace(/^\ufeff/, "")), col = (...n) => head.findIndex((h) => n.includes(h)), cu = col("url", "login_uri", "website", "origin"), cn = col("username", "login_username", "user"), cp = col("password", "login_password"); if (cu < 0 || cp < 0) return { n: -1 }; this.csvFile = path; return { f: 1, n: await this.pwAdd(rows.map((r) => { let url = (r[cu] || "").split(",")[0].trim(); if (url && !/^\w+:\/\//.test(url)) url = "https://" + url; return { url, u: r[cn] || "", p: r[cp] }; })) }; },
  async pwTrash() { const f = this.csvFile; this.csvFile = null; if (!f) return { ok: false }; try { await IOUtils.remove(f); return { ok: true }; } catch { return { ok: false }; } },
  async pwExport(win) { const f = await this.pick(win, "save", "Hush passwords.csv", "*.csv"); if (!f) return null; const q = (s) => '"' + String(s).replace(/"/g, '""') + '"'; await IOUtils.writeUTF8(f.path, "name,url,username,password\r\n" + (await this.logins()).map((x) => [x.displayOrigin, x.origin, x.username, x.password].map(q).join(",")).join("\r\n") + "\r\n"); return { ok: true }; },

  /* ---- settings ---- */
  SET: {
    theme: ["wren.theme", "system"], update: ["wren.update.on", true], altTab: ["wren.alttab", true], trService: ["wren.tr.service", "local"], trRegion: ["wren.tr.region", ""], winSso: ["network.http.windows-sso.enabled", true], text: ["wren.text", "linux"], sleepMins: ["wren.sleep", 15], https: ["dom.security.https_only_mode", true], strip: ["privacy.query_stripping.enabled", true], showDownloads: ["wren.downloads.show", true], savePw: ["wren.pw.offer", true], fillPw: ["signon.autofillForms", true],
    restore: { get: () => P.getIntPref("browser.startup.page", 3) === 3, set: (v) => P.setIntPref("browser.startup.page", v ? 3 : 1) },
    bar: { get: () => P.getStringPref("browser.toolbars.bookmarks.visibility", "always") !== "never", set: (v) => { P.setStringPref("browser.toolbars.bookmarks.visibility", v ? "always" : "never"); for (const w of WrenCore.windows) w.setToolbarVisibility(w.document.getElementById("PersonalToolbar"), v, false); } },
    cookies: { get: () => P.getIntPref("network.cookie.cookieBehavior", 5) !== 0, set: (v) => P.setIntPref("network.cookie.cookieBehavior", v ? 5 : 0) },
    notifications: { get: () => P.getIntPref("permissions.default.desktop-notification", 0) !== 2, set: (v) => { P.setIntPref("permissions.default.desktop-notification", v ? 0 : 2); WrenCore.push(); } },
    askSave: { get: () => !bool("browser.download.useDownloadDir", true), set: (v) => P.setBoolPref("browser.download.useDownloadDir", !v) },
    clearOnQuit: { get: () => bool("privacy.sanitize.sanitizeOnShutdown"), set: (v) => { for (const k of ["browsingHistoryAndDownloads", "cookiesAndStorage", "cache", "formdata"]) P.setBoolPref("privacy.clearOnShutdown_v2." + k, v); P.setBoolPref("privacy.sanitize.sanitizeOnShutdown", v); } },
    shields: { get: async () => (await lazy.AddonManager.getAddonByID(UBO))?.isActive !== false, set: async (v) => { const a = await lazy.AddonManager.getAddonByID(UBO); await (v ? a?.enable() : a?.disable()); } },
  },
  async settings() { const o = {}; for (const [k, s] of Object.entries(this.SET)) o[k] = Array.isArray(s) ? this.read(...s) : await s.get(); return o; },
  read(k, d) { return typeof d === "boolean" ? P.getBoolPref(k, d) : typeof d === "number" ? P.getIntPref(k, d) : P.getStringPref(k, d); },
  async set({ k, v }) { const s = this.SET[k]; if (!s) return; if (!Array.isArray(s)) return void (await s.set(v)); const [p, d] = s; typeof d === "boolean" ? P.setBoolPref(p, v) : typeof d === "number" ? P.setIntPref(p, v) : P.setStringPref(p, String(v)); },
  get shell() { return ChromeUtils.importESModule("moz-src:///browser/components/shell/ShellService.sys.mjs").ShellService; },
  async xdg(...a) { const { Subprocess } = ChromeUtils.importESModule("resource://gre/modules/Subprocess.sys.mjs"), p = await Subprocess.call({ command: await Subprocess.pathSearch("xdg-settings"), arguments: a, stderr: "ignore" }); let out = "", s; while ((s = await p.stdout.readString())) out += s; await p.wait(); return out.trim(); },
  async isDefault() { try { if (Services.appinfo.OS === "Linux") return (await this.xdg("get", "default-web-browser")) === "hush.desktop"; if (Services.appinfo.OS === "WINNT") { const k = Cc["@mozilla.org/windows-registry-key;1"].createInstance(Ci.nsIWindowsRegKey); k.open(k.ROOT_KEY_CURRENT_USER, "Software\\Microsoft\\Windows\\Shell\\Associations\\UrlAssociations\\https\\UserChoice", k.ACCESS_READ); const v = k.readStringValue("ProgId"); k.close(); return v === "WrenURL"; } return this.shell.isDefaultBrowser(false, false); } catch { return false; } },
  async makeDefault() { if (Services.appinfo.OS === "Linux") { try { await this.xdg("set", "default-web-browser", "hush.desktop"); } catch (e) { console.error("Wren default:", e); } this.tell(); return; } if (Services.appinfo.OS === "WINNT") Cc["@mozilla.org/uriloader/external-protocol-service;1"].getService(Ci.nsIExternalProtocolService).loadURI(Services.io.newURI("ms-settings:defaultapps?registeredAppUser=Hush")); else try { this.shell.setDefaultBrowser(true); } catch (e) { console.error(e); } },
  async pageData(name) {
    if (name === "bookmarks") { const { folders, bookmarks } = await this.marks(); return { folders, bookmarks, from: [] }; } if (name === "history") return { history: await this.history(4000) }; if (name === "passwords") return this.pwList();
    return { settings: await this.settings(), isDefault: await this.isDefault(), folder: await lazy.Downloads.getPreferredDownloadsDirectory(), win: Services.appinfo.OS === "WINNT", os: Services.appinfo.OS, keys: lazy.WrenKeys.state, trKey: lazy.WrenTranslate.hasKey, version: this.version, up: lazy.WrenUpdate.state, upNext: lazy.WrenUpdate.next?.version || "", engine: Services.appinfo.platformVersion };
  },
  version: "@VERSION@",
  async pickFolder(win) { const f = await this.pick(win, "folder"); if (!f) return; P.setComplexValue("browser.download.dir", Ci.nsIFile, f); P.setIntPref("browser.download.folderList", 2); this.tell(); },
  report() {
    const said = Services.console.getMessageArray().map((m) => m.message || String(m)).filter((m) => /error/i.test(m) && !/moz-extension:|https?:\/\//.test(m)).slice(-40), g = Services.wm.getMostRecentBrowserWindow(), gfx = (() => { try { const i = Cc["@mozilla.org/gfx/info;1"].getService(Ci.nsIGfxInfo); return [i.adapterDescription, i.adapterDriverVersion, g.windowUtils.layerManagerType].join(", "); } catch { return ""; } })();
    return [`Hush ${this.version}, Gecko ${Services.appinfo.platformVersion}`, `${Services.appinfo.OS} ${Services.sysinfo.getProperty("version")} ${Services.sysinfo.getProperty("build")}`, "Graphics: " + gfx, "Moved from Wren 2: " + P.getStringPref("wren.moved", "not yet"), "", ...said].join("\n");
  },

  /* ---- moving in from Wren 2, whose files stay as they are ---- */
  oldHome() { const e = Services.env.get("WREN_OLD"); if (e) return e; try { return PathUtils.join(Services.dirsvc.get("AppData", Ci.nsIFile).path, "Wren", "Chromium"); } catch { return null; } },
  placesReady() { return new Promise((done) => { const T = "places-browser-init-complete", ob = () => { try { Services.obs.removeObserver(ob, T); } catch {} this.pt.cancel(); done(); }; this.pt = Cc["@mozilla.org/timer;1"].createInstance(Ci.nsITimer); this.pt.initWithCallback(ob, 20000, Ci.nsITimer.TYPE_ONE_SHOT); Services.obs.addObserver(ob, T); Services.obs.notifyObservers(null, "browser-glue-test", T); }); }, // a new profile is filled with its (empty) starting bookmarks first
  async move() {
    if (P.getStringPref("wren.moved", "")) return; const dir = this.oldHome(), file = dir && PathUtils.join(dir, "wren.json"); if (!file || !(await IOUtils.exists(file))) { P.setStringPref("wren.moved", "nothing to move"); return; }
    await this.placesReady(); const d = await IOUtils.readJSON(file), B = lazy.PlacesUtils.bookmarks, done = [];
    try { // bookmarks, with folders
      const kids = (f, deep = 0) => deep > 20 ? [] : [...(d.folders || []).filter((x) => (x.p || 0) === f).map((x) => ({ type: B.TYPE_FOLDER, title: x.t || "Folder", children: kids(x.id, deep + 1) })), ...(d.bookmarks || []).filter((x) => (x.f || 0) === f && web(x.u) && URL.canParse(x.u)).map((x) => ({ url: x.u, title: x.t || x.u }))], children = kids(0);
      if (children.length) await B.insertTree({ guid: B.toolbarGuid, children }); this.tree = null; done.push((d.bookmarks || []).length + " bookmarks");
    } catch (e) { console.error("Wren move, bookmarks:", e); done.push("bookmarks failed"); }
    try {
      const pages = (d.history || []).filter((x) => web(x.u) && URL.canParse(x.u) && x.d > 0 && x.d <= Date.now()).map((x) => ({ url: x.u, title: x.t || undefined, visits: [{ date: new Date(x.d) }] })); for (let i = 0; i < pages.length; i += 300) await lazy.PlacesUtils.history.insertMany(pages.slice(i, i + 300)); done.push(pages.length + " pages of history");
    } catch (e) { console.error("Wren move, history:", e); done.push("history failed"); }
    try { // site icons, so the bookmarks bar has them right away
      const F = lazy.PlacesUtils.favicons, host = (u) => new URL(u).host; for (const b of d.bookmarks || []) { if (!web(b.u) || !URL.canParse(b.u)) continue; const i = b.i || d.icons?.[host(b.u)] || d.icons?.[host(b.u).replace(/^www\./, "")]; if (/^data:image\//.test(i || "")) await F.setFaviconForPage(Services.io.newURI(b.u), Services.io.newURI(new URL("/favicon.ico", b.u).href), Services.io.newURI(i)).catch(() => {}); }
    } catch (e) { console.error("Wren move, icons:", e); }
    try { const s = d.settings || {}; for (const k of ["theme", "text", "https", "strip", "showDownloads", "savePw", "fillPw", "restore", "bar", "cookies", "notifications", "askSave", "clearOnQuit"]) if (k in s) await this.set({ k, v: s[k] }); if (s.dlDir && (await IOUtils.exists(s.dlDir))) { P.setStringPref("browser.download.dir", s.dlDir); P.setIntPref("browser.download.folderList", 2); } } catch (e) { console.error("Wren move, settings:", e); }
    try { const v = await this.oldPasswords(dir); if (v) { done.push((await this.pwAdd(v.list)) + " passwords"); for (const h of v.never) try { Services.logins.setLoginSavingEnabled(web(h) ? h : "https://" + h, false); } catch {} } } catch (e) { console.error("Wren move, passwords:", e); done.push("passwords failed"); }
    P.setStringPref("wren.moved", done.join(", ")); this.tell();
  },
  async oldPasswords(dir) {
    const f = PathUtils.join(dir, "passwords.dat"); if (!(await IOUtils.exists(f))) return null; const data = await IOUtils.read(f), dec = new TextDecoder(); let text;
    if (Services.env.get("WREN_OLD_PLAIN")) text = dec.decode(data); // the test machine has no Windows key store
    else {
      const { OSCrypto } = ChromeUtils.importESModule("resource://gre/modules/OSCrypto_win.sys.mjs"), key64 = (await IOUtils.readJSON(PathUtils.join(dir, "Local State"))).os_crypt.encrypted_key, c = new OSCrypto(); // the key is locked to this Windows account
      const raw = atob(key64).slice(5), key = Uint8Array.from(c.decryptData(raw, null, "bytes")); c.finalize(); text = await this.unlock(data, key);
    }
    const d = JSON.parse(text); return { list: d.list || [], never: d.never || [] };
  },
  async unlock(data, key) { // "v10", 12 bytes of nonce, then AES-GCM
    if (new TextDecoder().decode(data.slice(0, 3)) !== "v10") throw new Error("unknown format"); const k = await crypto.subtle.importKey("raw", key, "AES-GCM", false, ["decrypt"]); return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: data.slice(3, 15), tagLength: 128 }, k, data.slice(15)));
  },
};
