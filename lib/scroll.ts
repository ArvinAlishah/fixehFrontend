export function scrollToTop(behavior: ScrollBehavior = "smooth") {
  const main = document.getElementById("main");
  if (main && main.scrollHeight > main.clientHeight) {
    main.scrollTo({ top: 0, behavior });
    return;
  }
  window.scrollTo({ top: 0, behavior });
}
