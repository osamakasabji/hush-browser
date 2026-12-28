// Alt+Tab between tabs on Windows. Windows keeps these keys for itself, so Wren asks for them, only while one of its windows is in front and has more than one tab.
const P = Services.prefs, WM_HOTKEY = 0x312, MOD_ALT = 1, MOD_SHIFT = 4, VK_TAB = 9;
export const WrenKeys = {
  state: "off", held: false,
  start(path = "user32.dll") {
    if (this.lib || this.state === "failed") return;
    // If Wren ever stops while setting this up, it leaves the keys alone from then on.
    if (P.getBoolPref("wren.alttab.trying", false)) { this.state = "failed"; return; } P.setBoolPref("wren.alttab.trying", true); P.savePrefFile(null);
    try {
      const { ctypes: c } = ChromeUtils.importESModule("resource://gre/modules/ctypes.sys.mjs"), win = path === "user32.dll", abi = win ? c.winapi_abi : c.default_abi, call = win ? c.winapi_abi : c.default_abi, L = c.open(path), n = c.intptr_t, u = c.uint32_t, z = c.jschar.ptr;
      const Proc = c.FunctionType(call, n, [n, u, c.uintptr_t, n]).ptr, Class = new c.StructType("WNDCLASSW", [{ style: u }, { proc: Proc }, { a: c.int32_t }, { b: c.int32_t }, { inst: n }, { icon: n }, { cursor: n }, { brush: n }, { menu: n }, { name: z }]);
      const def = L.declare("DefWindowProcW", abi, n, n, u, c.uintptr_t, n), reg = L.declare("RegisterClassW", abi, c.uint16_t, Class.ptr), make = L.declare("CreateWindowExW", abi, n, u, z, z, u, c.int, c.int, c.int, c.int, n, n, n, n);
      this.grab = L.declare("RegisterHotKey", abi, c.int, n, c.int, u, u); this.drop = L.declare("UnregisterHotKey", abi, c.int, n, c.int);
      this.proc = Proc((h, m, w, l) => { if (m === WM_HOTKEY) { const back = Number(w) === 2; Services.tm.dispatchToMainThread(() => this.go?.(back)); return 0; } return def(h, m, w, l); }, null, 0);
      this.name = c.jschar.array()("WrenKeys"); this.cls = new Class(); this.cls.proc = this.proc; this.cls.name = this.name.addressOfElement(0);
      if (!reg(this.cls.address())) throw new Error("class"); this.win = make(0, this.name.addressOfElement(0), this.name.addressOfElement(0), 0, 0, 0, 0, 0, n(-3), n(0), n(0), n(0)); if (String(this.win) === "0" || Number(this.win.value ?? this.win) === 0) throw new Error("window"); this.lib = L; this.state = "ready";
    } catch (e) { this.state = "failed"; console.error("Wren keys:", e); }
    P.clearUserPref("wren.alttab.trying");
  },
  hold(want) { // take the keys, or give them back
    if (!this.lib || want === this.held) return; if (want) { const ok = this.grab(this.win, 1, MOD_ALT, VK_TAB); if (ok) this.grab(this.win, 2, MOD_ALT | MOD_SHIFT, VK_TAB); this.state = ok ? "ready" : "refused"; this.held = !!ok; }
    else { this.drop(this.win, 1); this.drop(this.win, 2); this.held = false; }
  },
};
