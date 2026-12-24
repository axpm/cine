export function createScrollReveal(className) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !("IntersectionObserver" in window)) {
    return () => {};
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -35px 0px" });

  return (element, index) => {
    element.classList.add(className);
    element.style.setProperty("--reveal-delay", `${(index % 6) * 65}ms`);
    observer.observe(element);
  };
}
