(() => {
  const names = {
    "sample logo 1": "Magnimont",
    "sample logo 2": "Larpix",
    "sample logo 3": "AIdaptics",
    "sample logo 4": "NovaFlow",
  };

  function syncMarquee() {
    const strip = document.querySelector('section[data-framer-name="Logos"]');
    if (!strip) return;

    const caption = strip.querySelector("p.framer-text");
    if (caption && caption.textContent !== "Trusted by 50+ businesses") {
      caption.textContent = "Trusted by 50+ businesses";
    }

    for (const logo of strip.querySelectorAll('[data-framer-name^="sample logo"]')) {
      const name = names[logo.getAttribute("data-framer-name")];
      const item = logo.closest("li");
      if (name && item && item.getAttribute("aria-label") !== name) {
        item.setAttribute("aria-label", name);
      }
    }
  }

  syncMarquee();
  const main = document.getElementById("main");
  if (main) new MutationObserver(syncMarquee).observe(main, { childList: true, subtree: true });
})();
