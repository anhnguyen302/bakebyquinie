/* Clickjacking guard.
   GitHub Pages can't send the X-Frame-Options / frame-ancestors headers, so the
   page protects itself: styles.css hides everything until this script confirms
   the page is the top window. Inside another site's frame it stays blank and
   tries to break out. If the frame is sandboxed (scripts or top navigation
   blocked), the page simply stays hidden. */
(function () {
  if (window.top === window.self) {
    document.documentElement.classList.add('top-window');
    return;
  }
  try {
    window.top.location.replace(window.self.location.href);
  } catch (e) {
    /* Not allowed to navigate the top window: stay hidden. */
  }
})();
