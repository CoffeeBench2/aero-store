// Stops the animations of anything that isn't on screen (css: .unseen) and starts them again when it comes back.
export function pauseUnseen(selector) {
  const o = new IntersectionObserver((es) => {
    for (const e of es) e.target.classList.toggle('unseen', !e.isIntersecting);
  }, { rootMargin: '60px' });
  document.querySelectorAll(selector).forEach((x) => o.observe(x));
}
