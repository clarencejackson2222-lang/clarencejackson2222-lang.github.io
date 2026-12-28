(function () {
  document.documentElement.classList.add("js");

  const targets = [
    ...document.querySelectorAll("main header"),
    ...document.querySelectorAll("main section"),
    ...document.querySelectorAll(".project-list article"),
    ...document.querySelectorAll(".portfolio-links")
  ];

  targets.forEach((target, index) => {
    target.classList.add("reveal");
    if (target.matches(".project-list article")) {
      target.style.setProperty("--reveal-index", index % 6);
    }
  });

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    targets.forEach((target) => target.classList.add("is-visible"));
    return;
  }

  if (!("IntersectionObserver" in window)) {
    targets.forEach((target) => target.classList.add("is-visible"));
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-visible");
      observer.unobserve(entry.target);
    });
  }, {
    threshold: 0.12,
    rootMargin: "0px 0px -8% 0px"
  });

  targets.forEach((target) => observer.observe(target));
})();
