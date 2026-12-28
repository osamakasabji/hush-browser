export class WrenPageParent extends JSWindowActorParent {
  receiveMessage({ name, data }) { const w = this.browsingContext?.topChromeWindow; if (name === "word" && w?.Wren) { w.Wren.word = String(data.word); w.Wren.inside = !!data.inside; w.Wren.wordReady?.(); } }
}
