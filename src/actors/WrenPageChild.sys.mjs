// Finds the word under the pointer when the page is right-clicked. Nothing is read at any other time.
export class WrenPageChild extends JSWindowActorChild {
  handleEvent(e) {
    if (e.defaultPrevented || !e.isTrusted) return; let word = "", inside = false; const X = e.clientX, Y = e.clientY, on = (l) => [...l].some((q) => X >= q.left - 3 && X <= q.right + 3 && Y >= q.top - 3 && Y <= q.bottom + 3);
    try {
      const sel = this.contentWindow.getSelection(); inside = !!sel?.rangeCount && !sel.isCollapsed && on(sel.getRangeAt(0).getClientRects());
      const d = this.document, at = d.caretPositionFromPoint(e.clientX, e.clientY), n = at?.offsetNode;
      if (n?.nodeType === 3) { const r = d.createRange(); r.selectNodeContents(n); if (on(r.getClientRects())) word = [...new Intl.Segmenter(undefined, { granularity: "word" }).segment(n.data)].find((s) => s.isWordLike && s.index <= at.offset && at.offset <= s.index + s.segment.length)?.segment || ""; }
    } catch {}
    this.sendAsyncMessage("word", { word: word.slice(0, 200), inside });
  }
}
