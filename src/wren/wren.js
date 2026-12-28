/* Runs in every browser window. */
"use strict";
var Wren = {
  MAC: AppConstants.platform === "macosx" || Services.prefs.getBoolPref("wren.test.mac", false),
  K(k) { return this.MAC ? k.replace("Ctrl+H", "Ctrl+Y").replace("Ctrl+Shift+", "⇧⌘").replace("Ctrl+Alt+", "⌥⌘").replace("Ctrl+", "⌘").replace("Shift+Esc", "⇧⎋") : k; }, // how a shortcut is written on this system
  get core() { return ChromeUtils.importESModule("resource:///modules/WrenCore.sys.mjs").WrenCore; },
  init() {
    const WrenCore = this.core; WrenCore.windows.add(window); WrenCore.start();
    addEventListener("unload", () => WrenCore.windows.delete(window), { once: true }); this.priv = PrivateBrowsingUtils.isWindowPrivate(window); this.root = document.documentElement;
    for (const e of ["TabSelect", "SplitViewCreated", "SplitViewRemoved", "TabSplitViewActivate", "TabSplitViewDeactivate"]) gBrowser.tabContainer.addEventListener(e, () => this.later());
    gBrowser.tabContainer.addEventListener("TabAttrModified", () => { if (this.type === "tabs") this.later(); });
    gBrowser.addTabsProgressListener(this);
    document.addEventListener("command", (e) => this.command(e), true); addEventListener("keydown", (e) => this.key(e), true);
    const menu = document.getElementById("PanelUI-menu-button"); menu.addEventListener("mousedown", (e) => { if (e.button || (this.MAC && e.ctrlKey)) return; e.preventDefault(); e.stopImmediatePropagation(); this.show("menu"); }, true); menu.addEventListener("keypress", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopImmediatePropagation(); this.show("menu"); } }, true);
    document.getElementById("contentAreaContextMenu").addEventListener("popupshowing", (e) => this.pageMenu(e));
    this.ring = document.createElement("i"); this.ring.id = "wren-ring"; this.ring.append(document.createElement("i")); document.getElementById("wren-downloads")?.append(this.ring);
    for (const e of ["activate", "deactivate"]) addEventListener(e, (x) => { if (x.target === window) setTimeout(() => this.core.keys(), 0); }); for (const e of ["TabOpen", "TabClose", "TabShow", "TabHide"]) gBrowser.tabContainer.addEventListener(e, () => setTimeout(() => this.core.keys(), 0)); this.core.keys();
    this.tips(); this.tabMenu(); this.barMenus(); this.refresh(); this.downloadsChanged(); requestIdleCallback(() => this.panel(), { timeout: 4000 });
  },
  later() { if (!this.soon) this.soon = requestAnimationFrame(() => { this.soon = 0; this.refresh(); }); },
  turn(back) { if (gBrowser.visibleTabs.length > 1) gBrowser.tabContainer.advanceSelectedTab(back ? -1 : 1, true); },
  /* ---- how much memory a tab uses, in the box that shows when the pointer rests on it ---- */
  size(n) { const mb = n / 1048576; return mb >= 1000 ? (mb / 1024).toFixed(1) + " GB" : Math.max(1, Math.round(mb)) + " MB"; },
  pids(t) { const s = new Set(); try { for (const c of t.linkedBrowser.browsingContext.getAllBrowsingContextsInSubtree()) { const p = c.currentWindowGlobal?.osPid; if (p > 0) s.add(p); } } catch {} return s; },
  async memory(t) {
    if (!t.linkedPanel) return "Asleep, using no memory"; const mine = this.pids(t); if (!mine.size || !t.linkedBrowser.isRemoteBrowser) return "Part of Hush itself";
    const info = await ChromeUtils.requestProcInfo(), n = info.children.filter((c) => mine.has(c.pid)).reduce((a, c) => a + c.memory, 0); if (!n) return "";
    let others = 0; for (const w of Services.wm.getEnumerator("navigator:browser")) for (const o of w.gBrowser?.tabs || []) if (o !== t && o.linkedPanel) for (const p of this.pids(o)) if (mine.has(p)) { others++; break; }
    return "Memory: " + this.size(n) + (others ? `, shared with ${others} other ${others === 1 ? "tab" : "tabs"}` : "");
  },
  tabTip(t, tip) {
    const title = tip.label, show = (s) => { if (this.tipFor === t) tip.label = s ? title + "\n" + s : title; }; this.tipFor = t; clearInterval(this.tipTimer); show(t.linkedPanel ? "Memory: …" : "Asleep, using no memory");
    const ask = () => this.memory(t).then(show).catch(() => show("")); ask(); this.tipTimer = setInterval(ask, 2000); tip.addEventListener("popuphidden", () => { clearInterval(this.tipTimer); this.tipFor = null; }, { once: true });
  },
  /* ---- the bubble asks the service from Settings, and falls back to this computer ---- */
  by(s) { let b = this.$("wren-by"); if (!b) { b = document.createElement("div"); b.id = "wren-by"; this.$("select-translations-panel-text-area")?.after(b); } b.textContent = s; },
  translator(pair, local) {
    const T = this.core.translator, here = async (text, why) => { const x = await local(); try { const r = await x.translate(text); this.by(why || "Translated on this computer"); return r; } finally { x.destroy(); } }; this.by("");
    return { destroy() {}, translate: async (text) => { if (!T.on || pair.sourceLanguage === pair.targetLanguage) return here(text); let r; try { r = await T.ask(pair.sourceLanguage, pair.targetLanguage, text); } catch (e) { return here(text, `${T.name} ${e.why || "did not answer"}, so this was translated on this computer`); } this.by(T.name); return r; } };
  },
  onLocationChange(b, p) { if (p.isTopLevel) { const t = gBrowser.getTabForBrowser(b), teams = /^https:\/\/teams\.(microsoft\.com|live\.com|cloud\.microsoft)\//.test(b.currentURI?.spec); if (t && (teams || t.wrenTeams)) t.undiscardable = t.wrenTeams = teams; } // Teams stays awake in the background, or messages and calls would be missed
    if (p.isTopLevel && b === gBrowser.selectedBrowser) this.later(); },
  get url() { return gBrowser.currentURI.spec; }, get web() { return /^https?:/.test(this.url); },
  $: (id) => document.getElementById(id),
  async refresh() {
    if (window.closed) return; const { $ } = this, split = !!gBrowser.selectedTab?.splitview; if (split !== this.wasSplit) { this.wasSplit = split; $("wren-split")?.toggleAttribute("on", split); $("wren-split")?.setAttribute("tooltiptext", split ? "Close split screen" : `Split screen (${this.K("Ctrl+Shift+S")})`); }
    const s = $("wren-save"), url = this.url, web = this.web, mark = web && (await this.core.markOf(url)); if (url !== this.url || window.closed) return;
    s?.toggleAttribute("on", !!mark); s?.toggleAttribute("disabled", !web); s?.setAttribute("tooltiptext", (mark ? "Edit this bookmark" : "Bookmark this page") + ` (${this.K("Ctrl+D")})`); $("wren-shot")?.toggleAttribute("disabled", !web && !/^(file|about):/.test(url)); if (this.type && this.type !== "suggest") this.redraw();
  },
  tips() { for (const [id, t, k] of [["wren-history", "History", "Ctrl+H"], ["wren-downloads", "Downloads", "Ctrl+J"], ["wren-shot", "Screenshot", "Ctrl+Shift+U"], ["PanelUI-menu-button", "Menu"]]) this.$(id)?.setAttribute("tooltiptext", t + (k ? ` (${this.K(k)})` : "")); },
  command(e) {
    const id = e.target.id, go = { "wren-split": () => this.split(), "wren-history": () => this.show("history"), "wren-save": () => this.save(), "wren-downloads": () => this.show("downloads"), "wren-shot": () => this.cmd("shot"), menu_preferences: () => this.own("settings"), menu_settings: () => this.own("settings"), "Browser:ShowAllHistory": () => this.own("history"), "Browser:ShowAllBookmarks": () => this.own("bookmarks"), "Tools:Downloads": () => this.show("downloads") }[id]; if (go) { e.stopPropagation(); go(); }
  },
  key(e) {
    if (e.key === "Tab" && e.altKey && !e.ctrlKey && !e.metaKey && gBrowser.visibleTabs.length > 1 && Services.prefs.getBoolPref("wren.alttab", true)) { e.preventDefault(); e.stopPropagation(); this.turn(e.shiftKey); return; }
    const main = this.MAC ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey; // Control moves the cursor on a Mac, so only Command counts there
    if (!main || e.altKey) { if (e.key === "Escape" && e.shiftKey && !e.altKey && !e.ctrlKey) { e.preventDefault(); e.stopPropagation(); switchToTabHavingURI("about:processes", true); return; } if (e.key === "Escape" && this.shareBox) { e.preventDefault(); e.stopPropagation(); this.endShare(null); } return; }
    const k = (e.shiftKey ? "+" : "") + e.key.toLowerCase(), go = { [this.MAC ? "y" : "h"]: () => this.show("history"), j: () => this.show("downloads"), "+y": () => this.show("downloads"), d: () => this.save(), "+o": () => this.cmd("own", "bookmarks"), "+a": () => this.show("tabs"), "+s": () => this.split(), "+u": () => this.cmd("shot"), "+b": () => this.core.set({ k: "bar", v: Services.prefs.getStringPref("browser.toolbars.bookmarks.visibility", "always") === "never" }), ",": () => this.cmd("own", "settings"), "+n": () => OpenBrowserWindow({ private: true }) }[k];
    if (go) { e.preventDefault(); e.stopPropagation(); go(); }
  },
  split() { const t = gBrowser.selectedTab; if (t.splitview) BrowserCommands.separateTabSplitView(); else { if (t.pinned) gBrowser.unpinTab(t); BrowserCommands.addTabSplitView(); } this.later(); },
  async save() { if (!this.web) return; const { mark, fresh } = await this.core.bookmark(this.url, gBrowser.selectedTab.label); this.show("bookmark", { mark, fresh }); this.refresh(); },

  /* ---- right-click menus on the tabs, toolbar and bookmarks bar, in Chromium's order ---- */
  fill(menu, list) { // [label, action, {key, checked, disabled}] or null for a line
    menu.replaceChildren(); for (const x of list) { if (!x) { if (menu.lastChild && menu.lastChild.localName !== "menuseparator") menu.append(document.createXULElement("menuseparator")); continue; } const [label, fn, o = {}] = x, i = document.createXULElement("menuitem"); i.setAttribute("label", label); if (o.key) i.setAttribute("acceltext", o.key); if ("checked" in o) { i.setAttribute("type", "checkbox"); i.toggleAttribute("checked", o.checked); } if (o.disabled) i.setAttribute("disabled", "true"); i.addEventListener("command", (e) => { e.stopPropagation(); Promise.resolve(fn()).catch(console.error); }); menu.append(i); }
  },
  barMenus() {
    const m = document.createXULElement("menupopup"); m.id = "wren-bar-menu"; this.$("mainPopupSet").append(m); this.$("PlacesToolbar")?.setAttribute("context", m.id);
    m.addEventListener("popupshowing", (e) => { if (e.target === m) this.fill(m, this.barItems(m.triggerNode)); });
  },
  barItems(at) {
    const c = this.core, prefs = Services.prefs, bar = prefs.getStringPref("browser.toolbars.bookmarks.visibility", "always") !== "never", n = at?.closest?.(".bookmark-item, menuitem, menu")?._placesNode, inBar = !!at?.closest?.("#PersonalToolbar"), clean = PlacesUtils.bookmarks;
    const name = (title, old = "") => { const v = { value: old }; return Services.prompt.prompt(window, title, "Name", v, null, {}) && v.value.trim() ? v.value.trim() : null; }, parent = n && PlacesUtils.nodeIsFolderOrShortcut(n) ? n.bookmarkGuid : n?.parent?.bookmarkGuid || clean.toolbarGuid;
    const add = [["Add page…", () => this.save(), { disabled: !this.web }], ["Add folder…", async () => { const t = name("New folder"); if (t) await clean.insert({ parentGuid: parent, type: clean.TYPE_FOLDER, title: t }); }]], manage = [["Bookmark manager", () => this.own("bookmarks"), { key: this.K("Ctrl+Shift+O") }], ["Show bookmarks bar", () => c.set({ k: "bar", v: !bar }), { checked: bar, key: this.K("Ctrl+Shift+B") }]];
    if (n && PlacesUtils.nodeIsFolderOrShortcut(n)) { const urls = PlacesUtils.getURLsForContainerNode(n).filter((x) => /^https?:/.test(x.uri)).map((x) => x.uri), all = (w) => { if (urls.length > 15 && !Services.prompt.confirm(window, "Open all", `Open ${urls.length} tabs?`)) return; if (w) window.openDialog(AppConstants.BROWSER_CHROME_URL, "_blank", "chrome,all,dialog=no", urls.join("|")); else gBrowser.loadTabs(urls, { inBackground: true, replace: false, triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() }); };
      return [[`Open all (${urls.length})`, () => all(), { disabled: !urls.length }], ["Open all in new window", () => all(true), { disabled: !urls.length }], null, ["Rename…", async () => { const t = name("Rename folder", n.title); if (t) await clean.update({ guid: n.bookmarkGuid, title: t }); }], ["Delete", () => this.drop(n.bookmarkGuid)], null, ...add, null, ...manage]; }
    if (n?.uri) return [["Open in new tab", () => openTrustedLinkIn(n.uri, "tabshifted")], ["Open in new window", () => openTrustedLinkIn(n.uri, "window")], ["Open in private window", () => openTrustedLinkIn(n.uri, "window", { private: true })], null, ["Edit…", async () => { const t = await c.marks(), mark = t.bookmarks.find((b) => t.ids.get(b.id).guid === n.bookmarkGuid); if (mark) this.show("bookmark", { mark }); }], ["Copy link", () => Cc["@mozilla.org/widget/clipboardhelper;1"].getService(Ci.nsIClipboardHelper).copyString(n.uri)], ["Delete", () => this.drop(n.bookmarkGuid)], null, ...add, null, ...manage];
    if (inBar) return [...add, null, ...manage];
    const shut = SessionStore.getClosedTabCount?.(window) || 0, block = at?.closest?.('[id^="ublock0_"]');
    return [...(block ? [["Ad blocker settings", () => c.blockerPage(window)], null] : []), ["New tab", () => BrowserCommands.openTab(), { key: this.K("Ctrl+T") }], ["Reopen closed tab", () => SessionStore.undoCloseTab(window, 0, window), { key: this.K("Ctrl+Shift+T"), disabled: !shut }], ["Bookmark all tabs…", () => this.saveAll()], null, ["Show bookmarks bar", () => c.set({ k: "bar", v: !bar }), { checked: bar, key: this.K("Ctrl+Shift+B") }], null, ["Task manager", () => switchToTabHavingURI("about:processes", true), { key: this.K("Shift+Esc") }]];
  },
  async drop(guid) { const t = await this.core.marks(); for (const [id, v] of t.ids) if (v.guid === guid) return this.core.unmark(id); },
  async saveAll() {
    const v = { value: new Date().toLocaleDateString(undefined, { dateStyle: "medium" }) }, B = PlacesUtils.bookmarks, tabs = gBrowser.visibleTabs.filter((t) => /^https?:/.test(t.linkedBrowser.currentURI.spec)); if (!tabs.length || !Services.prompt.prompt(window, "Bookmark all tabs", `Folder for ${tabs.length} ${tabs.length === 1 ? "tab" : "tabs"}`, v, null, {}) || !v.value.trim()) return;
    await B.insertTree({ guid: B.toolbarGuid, children: [{ type: B.TYPE_FOLDER, title: v.value.trim(), children: tabs.map((t) => ({ url: t.linkedBrowser.currentURI.spec, title: t.label })) }] });
  },
  tabMenu() { // the engine's own items, only the useful ones, in Chromium's order
    const m = this.$("tabContextMenu"), line = () => { const l = document.createXULElement("menuseparator"); l.className = "wren-line"; return l; };
    const order = ["context_openANewTab", null, "context_moveTabToSplitView", "context_separateSplitView", "context_reverseSplitView", "context_addTabToGroup", "context_moveTabToNewGroup", "context_moveSplitViewToNewGroup", "context_moveTabToGroup", "context_ungroupTab", "context_ungroupSplitView", "context_openTabInWindow", null, "context_reloadTab", "context_reloadSelectedTabs", "context_duplicateTab", "context_duplicateTabs", "context_pinTab", "context_unpinTab", "context_pinSelectedTabs", "context_unpinSelectedTabs", "context_toggleMuteTab", "context_toggleMuteSelectedTabs", null, "context_closeTab", "context_closeOtherTabs", "context_closeTabsToTheEnd"];
    const keep = order.map((id) => (id === null ? line() : this.$(id))).filter(Boolean), inside = new Set(keep), rest = () => { for (const k of m.children) if (!inside.has(k)) k.classList.add("wren-out"); }; rest(); m.append(...keep); const top = this.$("context_closeOtherTabs"), end = this.$("context_closeTabsToTheEnd");
    m.addEventListener("popupshowing", (e) => { if (e.target !== m) return; rest(); for (const i of [top, end]) if (i) i.hidden = false; let seen = false, last = null; for (const k of keep) { if (k.className === "wren-line") { k.hidden = !seen; if (seen) last = k; seen = false; } else if (!k.hidden) { seen = true; last = null; } } if (last) last.hidden = true; });
  },

  /* ---- right-click: translate, in a small bubble beside the text. The work is done on this computer. ---- */
  pageMenu(e) {
    const m = e.currentTarget; if (e.target !== m) return; let i = this.$("wren-translate"); if (!i) { i = document.createXULElement("menuitem"); i.id = "wren-translate"; i.addEventListener("command", (ev) => this.translate(ev, this.toTranslate, this.spot)); (this.$("context-searchselect") || m.lastElementChild).after(i); }
    const c = window.gContextMenu, at = c?.contentData?.context, picked = (c?.selectedText || c?.selectionInfo?.fullText || "").trim(); this.spot = at ? [at.screenXDevPx / devicePixelRatio, at.screenYDevPx / devicePixelRatio] : null;
    const fill = () => { const w = ((this.word && !this.inside && !c?.onTextInput ? "" : picked) || (c?.onTextInput || c?.onImage || c?.onVideo ? "" : this.word) || "").trim(); this.toTranslate = w; i.hidden = !w || !this.canTranslate; const short = w.replace(/\s+/g, " "); i.setAttribute("label", `Translate “${short.length > 26 ? short.slice(0, 26) + "…" : short}”`); }; fill(); this.wordReady = m.state === "closed" ? null : fill; m.addEventListener("popuphidden", (x) => { if (x.target === m) { this.wordReady = null; this.word = ""; this.inside = false; } });
  },
  get translations() { return ChromeUtils.importESModule("resource://gre/actors/TranslationsParent.sys.mjs").TranslationsParent; },
  get canTranslate() { try { return this.translations.getIsTranslationsEngineSupported(); } catch { return false; } },
  async languages(text) { // a few words are too short to recognize a language by, so there the page's own language decides
    const T = this.translations, pair = await SelectTranslationsPanel.getLangPairPromise(text); if (pair.sourceLanguage && text.split(/\s+/).length > 4) return pair;
    let page = ""; try { page = T.getTranslationsActor(gBrowser.selectedBrowser).languageState?.detectedLanguages?.docLangTag || ""; } catch {} const sourceLanguage = (page && (await T.findCompatibleSourceLangTag(page))) || pair.sourceLanguage;
    return sourceLanguage === pair.sourceLanguage ? pair : { sourceLanguage, targetLanguage: await T.getTopPreferredSupportedToLang({ excludeLangTags: [sourceLanguage] }) };
  },
  translate(e, text, at) { if (!text || !at) return; return SelectTranslationsPanel.open(e, at[0], at[1] + 6, text.slice(0, 5000), true, this.languages(text)).catch((x) => console.error("Wren translate:", x)); },

  /* ---- one drop-down panel for everything ---- */
  WIDE: { menu: 280, downloads: 360, history: 360, bookmark: 300, tabs: 340 }, AT: { menu: "PanelUI-menu-button", downloads: "wren-downloads", history: "wren-history", bookmark: "wren-save", tabs: "PanelUI-menu-button" }, LEFT: new Set(["history", "bookmark"]),
  panel() {
    if (this.pop) return this.pop; const p = (this.pop = document.createXULElement("panel")); p.id = "wren-panel"; p.setAttribute("role", "group"); p.setAttribute("flip", "slide"); p.setAttribute("consumeoutsideclicks", "never"); p.setAttribute("noautofocus", "true");
    const v = (this.view = document.createXULElement("browser")); v.id = "wren-view"; v.setAttribute("disablehistory", "true"); v.setAttribute("disableglobalhistory", "true"); v.setAttribute("src", "chrome://browser/content/wren/overlay.html"); this.box = document.createXULElement("vbox"); this.box.id = "wren-box"; this.box.append(v); p.append(this.box); this.$("mainPopupSet").append(p);
    p.addEventListener("popuphidden", (e) => { if (e.target !== p) return; this.hidden = [this.type, Date.now()]; this.type = null; for (const b of document.querySelectorAll("[wren-open]")) b.removeAttribute("wren-open"); this.barMark = null; }); return p;
  },
  overlay() { return this.view.contentWindow?.wren?.ready ? Promise.resolve(this.view.contentWindow.wren) : new Promise((r) => { const t = setInterval(() => { const w = this.view.contentWindow?.wren; if (w?.ready) { clearInterval(t); r(w); } }, 15); }); },
  async show(type, o = {}) {
    if (this.hidden?.[0] === type && Date.now() - this.hidden[1] < 300 && !o.quiet) return; const p = this.panel(); if (this.type === type) { if (!o.quiet) p.hidePopup(); return; } if (this.type || p.state !== "closed") { await new Promise((r) => { const t = setTimeout(r, 400); p.addEventListener("popuphidden", () => { clearTimeout(t); r(); }, { once: true }); p.hidePopup(); }); }
   
    this.opts = o; this.type = type; const data = await this.data(); if (this.type !== type) return; const w = this.WIDE[type]; this.view.style.width = w + "px"; this.view.style.height = "60px"; p.toggleAttribute("wren-wait", true); p.setAttribute("aria-label", { menu: "Menu", downloads: "Downloads", history: "History", bookmark: "Bookmark", tabs: "Search tabs" }[type]);
    let at = this.$(this.AT[type]); if (!at?.getBoundingClientRect().width) at = this.$("PanelUI-menu-button"); this.$(this.AT[type])?.setAttribute("wren-open", "true");
    p.openPopup(at, this.LEFT.has(type) ? "bottomleft topleft" : "bottomright topright", 0, 2, false, false); const v = await this.overlay(); if (this.type !== type) return; v.H.show(data);
    if (!o.quiet) { this.view.focus(); v.H.focus?.(); }
  },
  sized(type, h) { if (type !== this.type) return; this.view.style.height = h + "px"; this.pop.removeAttribute("wren-wait"); },
  hide() { this.pop?.hidePopup(); },
  async redraw() { const t = this.type; if (!t || !this.view.contentWindow?.wren?.ready) return; const d = await this.data(); if (t === this.type) this.view.contentWindow.wren.H.state(d); },
  async data() {
    const type = this.type, c = this.core, tabs = gBrowser.visibleTabs.map((t) => ({ id: t.linkedPanel || t._tPos, title: t.label, url: t.linkedBrowser.currentURI.spec, favicon: gBrowser.getIcon(t) || "" })), d = { type, state: { mac: this.MAC, up: c.updater.state, priv: this.priv, tabs, active: null }, web: this.web, reader: !!gBrowser.selectedBrowser.isArticle || /^about:reader/.test(this.url) };
    if (type === "menu") d.zoom = Math.round(ZoomManager.zoom * 100); if (type === "downloads") d.downloads = c.downloads(this.priv); if (type === "history") d.history = await c.history(60);
    if (type === "bookmark") { const t = await c.marks(); d.mark = t.bookmarks.find((b) => b.id === this.opts.mark?.id); d.folders = t.flat; d.fresh = this.opts.fresh; }
    if (type === "tabs") { d.state.tabs = [...Services.wm.getEnumerator("navigator:browser")].filter((w) => w.gBrowser && PrivateBrowsingUtils.isWindowPrivate(w) === this.priv).flatMap((w) => w.gBrowser.visibleTabs.map((t) => [w, t])).sort((a, b) => b[1].lastAccessed - a[1].lastAccessed).map(([w, t], i) => ((this.found ||= new Map()).set(i, [w, t]), { id: i, title: t.label, url: t.linkedBrowser.currentURI.spec, favicon: w.gBrowser.getIcon(t) || "" })); let shut = []; try { shut = SessionStore.getClosedTabData({ sourceWindow: window }); } catch {} d.closed = shut.slice(0, 8).map((x) => { const n = x.state?.entries?.[(x.state.index || x.state.entries.length) - 1]; return { t: x.title || n?.title || "", u: n?.url || "" }; }); }
    return d;
  },
  downloadsChanged() {
    const l = this.core.downloads(this.priv), live = l.filter((x) => x.state === "progressing"), sized = live.filter((x) => x.total), all = sized.reduce((a, x) => a + x.total, 0), got = sized.reduce((a, x) => a + x.got, 0); this.ring.hidden = !live.length; this.ring.firstChild.style.width = (all ? Math.round((got / all) * 100) : 30) + "%";
    if (this.type === "downloads") this.redraw(); if (this.hadLive && !live.length) { this.$("wren-downloads")?.setAttribute("wren-done", "true"); setTimeout(() => this.$("wren-downloads")?.removeAttribute("wren-done"), 4000); } this.hadLive = live.length;
  },

  /* ---- everything the panels and pages can ask for ---- */
  own(name) { switchToTabHavingURI("about:" + name, true, {}); },
  async cmd(n, a) {
    const c = this.core, away = () => this.hide();
    switch (n) {
      case "size": return this.sized(a.type, a.h); case "hide": away(); return gBrowser.selectedBrowser.focus();
      case "newTab": away(); return BrowserCommands.openTab(); case "newWindow": away(); return void OpenBrowserWindow(); case "newPrivate": away(); return void OpenBrowserWindow({ private: true }); case "own": away(); return this.own(a); case "panel": away(); return void setTimeout(() => this.show(a.type), 0);
      case "zoom": if (a > 0) FullZoom.enlarge(); else if (a < 0) FullZoom.reduce(); else await FullZoom.reset(); return void setTimeout(() => this.redraw(), 60);
      case "find": away(); return void gLazyFindCommand("onFindCommand"); case "print": away(); return this.$("cmd_print").doCommand(); case "reader": away(); return this.$("View:ReaderView").doCommand(); case "pip": away(); return this.$("View:PictureInPicture").doCommand(); case "shot": away(); return Services.obs.notifyObservers(window, "menuitem-screenshot", "ContextMenu"); case "quit": away(); return goQuitApplication({});
      case "dlFolder": if (a === undefined) return c.openDownloadsFolder(); return c.openDownload(a, true); case "dlOpen": away(); return c.openDownload(a); case "dlClear": return c.clearDownloads(this.priv); case "dlPause": case "dlRetry": return c.pauseDownload(a); case "dlRemove": return c.dropDownload(a);
      case "openUrl": if (!/^https?:/.test(a.u)) return; if (this.type) away(); return openTrustedLinkIn(a.u, a.tab ? "tabshifted" : "current"); case "clearHistory": return PlacesUtils.history.clear(); case "unvisit": return c.unvisit(a);
      case "editMark": return c.editMark(a); case "unmark": return c.unmark(a); case "undoMarks": return c.undoMarks(); case "folder": return c.folder(a); case "moveMarks": return c.moveMarks(a); case "exportHtml": return c.exportHtml(window); case "importHtml": return c.importHtml(window);
      case "activate": { away(); const [w, t] = this.found.get(a) || []; if (t) { w.gBrowser.selectedTab = t; w.focus(); } return; } case "close": { const [w, t] = this.found.get(a) || []; if (t) w.gBrowser.removeTab(t); return void setTimeout(() => this.redraw(), 60); } case "reopen": away(); return void SessionStore.undoCloseTab(window, a, window);

      case "pageData": return c.pageData(a); case "set": return c.set(a); case "trKey": c.translator.setKey(a); return c.translator.tryKey(); case "upCheck": return void c.updater.check(); case "upNow": return c.updater.restart(); case "makeDefault": return c.makeDefault(); case "pickFolder": return c.pickFolder(window); case "clearRecent": return c.clearRecent(a); case "more": return openPreferences(); case "about": return openAboutDialog(); case "report": return Cc["@mozilla.org/widget/clipboardhelper;1"].getService(Ci.nsIClipboardHelper).copyString(c.report());
      case "pwShow": return c.pwShow(a); case "pwCopy": return c.pwCopy(a); case "pwEdit": return c.pwEdit(a); case "pwRemove": return c.pwRemove(a); case "pwImport": return c.pwImport(window); case "pwExport": return c.pwExport(window); case "pwTrash": return c.pwTrash(); case "pwAllow": return c.pwAllow(a);
    }
    console.error("Wren: unknown command", n);
  },

  /* ---- choosing what to share ---- */
  // Resolves to the chosen device, or null when cancelled.
  async pickShare(browser, callID, site, devices) {
    this.endShare(null);
    const tab = gBrowser.getTabForBrowser(browser); if (!tab) return null;
    if (!tab.selected) { // never pop up over another tab; wait until the asking tab is looked at
      const ok = await new Promise((done) => { const c = gBrowser.tabContainer, end = (v) => { c.removeEventListener("TabSelect", a); c.removeEventListener("TabClose", b); this.shareWait = null; done(v); }, a = () => { if (tab.selected) end(true); }, b = (e) => { if (e.target === tab) end(false); }; c.addEventListener("TabSelect", a); c.addEventListener("TabClose", b); this.shareWait = { callID, end }; }); if (!ok) return null;
    }
    const h = (t, p = {}, ...k) => { const e = document.createElement(t); Object.assign(e, p); e.append(...k); return e; };
    const kinds = [["browser", "Browser tab"], ["window", "Window"], ["screen", "Entire screen"]], streams = new Set(); let chosen = null, still = true, ready = false;
    const yes = h("button", { className: "yes", textContent: "Share", disabled: true }), no = h("button", { textContent: "Cancel" }), grid = h("div", {}), tabs = h("div", {}); tabs.setAttribute("role", "tablist"); grid.setAttribute("role", "radiogroup");
    const title = h("h2", { id: "wren-share-title", textContent: "Choose what to share with " + site }), box = h("div", { className: "box" }, title, h("p", { textContent: "The site will be able to see what you pick until you stop sharing." }), tabs, grid, h("footer", {}, no, yes)), over = h("div", { id: "wren-share" }, box);
    box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-labelledby", "wren-share-title");
    const stop = () => { for (const s of streams) s.getTracks().forEach((t) => t.stop()); streams.clear(); };
    const allow = () => { yes.disabled = !(chosen && ready); };
    const capture = async (d, spot) => { // a single still picture of a window or screen
      if (!still || !spot.isConnected) return; let s;
      try {
        Services.perms.addFromPrincipal(Services.scriptSecurityManager.getSystemPrincipal(), "MediaManagerVideo", Services.perms.ALLOW_ACTION, Services.perms.EXPIRE_SESSION);
        s = await navigator.mediaDevices.getUserMedia({ video: { mediaSource: d.mediaSource, deviceId: { exact: d.rawId }, frameRate: 5, width: 640, height: 400 } }); if (!still) { s.getTracks().forEach((t) => t.stop()); return; } streams.add(s);
        const v = document.createElement("video"); v.muted = true; v.srcObject = s; await Promise.race([v.play().then(() => new Promise((r) => v.requestVideoFrameCallback ? v.requestVideoFrameCallback(r) : setTimeout(r, 200))), new Promise((_, r) => setTimeout(() => r(new Error("slow")), 3000))]);
        if (v.videoWidth) { const c = document.createElement("canvas"); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext("2d").drawImage(v, 0, 0); spot.replaceChildren(c); }
      } catch {} finally { if (s) { s.getTracks().forEach((t) => t.stop()); streams.delete(s); } }
    };
    let round = 0;
    const show = async (kind) => {
      const mine = ++round; chosen = null; allow(); for (const b of tabs.children) { const on = b.dataset.kind === kind; b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1; }
      const list = devices.filter((d) => d.mediaSource === kind); grid.className = "grid" + (kind === "screen" ? " big" : ""); let n = 0; const work = [];
      grid.replaceChildren(...list.map((d) => {
        const t = kind === "browser" ? this.tabForDevice(d) : null, icon = h("img", { alt: "", src: kind === "browser" ? (t && gBrowser.getIcon(t)) || "chrome://global/skin/icons/defaultFavicon.svg" : "chrome://browser/skin/notification-icons/screen.svg" }), thumb = h("div", { className: "thumb" }, icon);
        const name = kind === "screen" ? (list.length > 1 ? "Screen " + ++n : "Your whole screen") : t?.label || d.name || "Untitled", b = h("button", { className: "pick", title: name }, thumb, h("span", { className: "nm", textContent: name })); b.setAttribute("role", "radio"); b.setAttribute("aria-checked", "false");
        b.addEventListener("click", () => { chosen = d; for (const x of grid.children) x.setAttribute("aria-checked", x === b); allow(); }); b.addEventListener("dblclick", () => { if (ready) this.endShare(d); });
        work.push(async () => { if (t) { this.shots = new WeakMap(); await this.shoot(t, thumb); } else await capture(d, thumb); }); return b;
      }));
      if (!list.length) grid.append(h("div", { className: "none", textContent: kind === "window" ? "No other windows are open." : "Nothing to share here." }));
      for (const w of work) { if (mine !== round || !still) return; await w(); }
    };
    for (const [k, n] of kinds) { const b = h("button", { textContent: n }); b.dataset.kind = k; b.setAttribute("role", "tab"); b.addEventListener("click", () => show(k)); tabs.append(b); }
    tabs.addEventListener("keydown", (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; const l = [...tabs.children], i = l.findIndex((x) => x.tabIndex === 0), b = l[(i + d + l.length) % l.length]; show(b.dataset.kind); b.focus(); });
    over.addEventListener("keydown", (e) => { if (e.key !== "Tab") return; const f = [...over.querySelectorAll("button:not(:disabled)")].filter((x) => x.tabIndex >= 0), i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length]?.focus(); });
    return new Promise((done) => {
      const away = () => { if (!tab.selected) this.endShare(null); }; gBrowser.tabContainer.addEventListener("TabSelect", away);
      this.shareBox = { callID, end: (d) => { still = false; stop(); over.remove(); gBrowser.tabContainer.removeEventListener("TabSelect", away); this.shareBox = null; done(d); } };
      no.addEventListener("click", () => this.endShare(null)); yes.addEventListener("click", () => { if (chosen && ready) this.endShare(chosen); });
      document.body.append(over); tabs.firstChild.focus(); show("browser"); setTimeout(() => { ready = true; allow(); }, 600); // so a click meant for the page cannot share something by accident
    });
  },
  endShare(d, callID) { if (this.shareWait && (!callID || this.shareWait.callID === callID)) this.shareWait.end(false); if (this.shareBox && (!callID || this.shareBox.callID === callID)) this.shareBox.end(d); },
  tabForDevice(d) { const id = Number(d.rawId); for (const w of Services.wm.getEnumerator("navigator:browser")) for (const t of w.gBrowser?.tabs || []) if (t.linkedBrowser?.browserId === id) return t; return null; },

  h(t, p = {}, ...k) { const e = document.createElement(t); Object.assign(e, p); e.append(...k); return e; },
  async shoot(tab, box) {
    try {
      let c = this.shots.get(tab);
      if (!c) { const g = tab.linkedPanel && tab.linkedBrowser.browsingContext?.currentWindowGlobal; if (!g || !/^https?$/.test(tab.linkedBrowser.currentURI.scheme)) return;
        const { width, height } = gBrowser.selectedBrowser.getBoundingClientRect(), b = await g.drawSnapshot(new DOMRect(0, 0, width, height), Math.min(1, 520 / width), "white");
        c = document.createElement("canvas"); c.width = b.width; c.height = b.height; c.getContext("2d").drawImage(b, 0, 0); b.close(); this.shots.set(tab, c); }
      box.replaceChildren(c);
    } catch {}
  },
};
if (window.gBrowserInit?.delayedStartupFinished) Wren.init();
else { const ob = (s) => { if (s === window) { Services.obs.removeObserver(ob, "browser-delayed-startup-finished"); Wren.init(); } }; Services.obs.addObserver(ob, "browser-delayed-startup-finished"); }
