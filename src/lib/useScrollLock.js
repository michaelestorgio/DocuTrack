import { useEffect } from "react";

// stops the page behind a pop-up from scrolling while the pop-up is open
// a counter keeps it locked when two pop-ups are open at once
let locks = 0;
let saved = null;

export function useScrollLock(active) {
  useEffect(() => {
    if (!active) return;
    const html = document.documentElement;
    const body = document.body;
    if (locks === 0) {
      saved = { htmlOverflow: html.style.overflow, bodyPadding: body.style.paddingRight };
      // keep the page from jumping sideways when the scrollbar disappears
      const bar = window.innerWidth - html.clientWidth;
      // only html is locked. locking body too would make it a scroll container
      // and the sticky sidebar would scroll away with the page
      html.style.overflow = "hidden";
      if (bar > 0) body.style.paddingRight = `${bar}px`;
    }
    locks += 1;
    return () => {
      locks -= 1;
      if (locks === 0 && saved) {
        html.style.overflow = saved.htmlOverflow;
        body.style.paddingRight = saved.bodyPadding;
        saved = null;
      }
    };
  }, [active]);
}