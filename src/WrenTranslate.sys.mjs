// Translating a selection with a service of your choice, with your own key. Nothing here runs until a service and a key are set in Settings.
const P = Services.prefs, crypt = () => Cc["@mozilla.org/login-manager/crypto/SDR;1"].getService(Ci.nsILoginManagerCrypto);
const base = (l) => l.split("-")[0], no = (l) => (/^(no|nb|nn)$/.test(base(l)) ? "nb" : "");
const S = {
  google: { name: "Google Translate", url: () => "https://translation.googleapis.com/language/translate/v2", lang: (l) => ({ "zh-Hans": "zh-CN", "zh-Hant": "zh-TW", nb: "no", nn: "no" })[l] || l,
    ask: (k, f, t, q) => [{ "X-goog-api-key": k }, { q: [q], source: f, target: t, format: "text" }], read: (r) => r.data.translations[0].translatedText },
  microsoft: { name: "Microsoft Translator", url: (k, f, t) => `https://api.cognitive.microsofttranslator.com/translate?api-version=3.0&from=${f}&to=${t}`, lang: (l) => no(l) || { zh: "zh-Hans", sr: "sr-Cyrl" }[l] || l,
    ask: (k, f, t, q) => { const r = P.getStringPref("wren.tr.region", "").trim().toLowerCase().replace(/\s/g, ""); return [{ "Ocp-Apim-Subscription-Key": k, ...(r && r !== "global" ? { "Ocp-Apim-Subscription-Region": r } : {}) }, [{ Text: q }]]; }, read: (r) => r[0].translations[0].text },
  deepl: { name: "DeepL", url: (k) => (k.endsWith(":fx") ? "https://api-free.deepl.com" : "https://api.deepl.com") + "/v2/translate", lang: (l, to) => (no(l) || (to ? { en: "en-US", pt: "pt-BR", zh: "zh-Hans" }[l] || l : base(l))).toUpperCase(),
    ask: (k, f, t, q) => [{ Authorization: "DeepL-Auth-Key " + k }, { text: [q], source_lang: f, target_lang: t }], read: (r) => r.translations[0].text },
};
export const WrenTranslate = {
  get service() { const s = P.getStringPref("wren.tr.service", "local"); return S[s] ? s : "local"; },
  get key() { const v = P.getStringPref("wren.tr.key." + this.service, ""); if (!v) return ""; try { return crypt().decrypt(v); } catch { return ""; } },
  get hasKey() { return P.prefHasUserValue("wren.tr.key." + this.service); },
  get on() { return this.service !== "local" && this.hasKey; },
  get name() { return S[this.service]?.name || ""; },
  setKey(v) { const k = "wren.tr.key." + this.service; if (this.service === "local") return; v = String(v || "").trim(); if (v) P.setStringPref(k, crypt().encrypt(v)); else P.clearUserPref(k); }, // kept encrypted, like the saved passwords
  async ask(from, to, text) {
    const s = S[this.service], key = this.key, f = s.lang(from, false), t = s.lang(to, true), [headers, body] = s.ask(key, f, t, text), test = P.getStringPref("wren.tr.test", ""), c = new AbortController(), T = Cc["@mozilla.org/timer;1"].createInstance(Ci.nsITimer); T.initWithCallback(() => c.abort(), 12000, Ci.nsITimer.TYPE_ONE_SHOT);
    try {
      const r = await fetch(test ? test + this.service : s.url(key, f, t), { method: "POST", credentials: "omit", cache: "no-store", signal: c.signal, headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
      if (!r.ok) { const e = new Error("HTTP " + r.status); e.why = r.status === 401 || r.status === 403 ? "did not accept the key" : r.status === 429 || r.status === 456 ? "says the limit is reached" : r.status === 400 ? "did not accept the request" : "had a problem"; throw e; }
      const out = s.read(await r.json()); if (typeof out !== "string") throw new Error("empty"); return out;
    } finally { T.cancel(); }
  },
  async tryKey() { if (!this.on) return null; try { await this.ask("en", "es", "Good morning"); return { ok: true, name: this.name }; } catch (e) { return { ok: false, name: this.name, why: e.why || "did not answer" }; } },
};
