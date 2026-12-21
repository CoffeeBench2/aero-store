// GitHub Pages cannot send frame-ancestors; refuse to run inside someone else's frame.
if (window.top !== window.self) {
  document.documentElement.hidden = true;
  try { window.top.location = window.self.location.href; } catch { /* sandboxed frame: stay hidden */ }
}
