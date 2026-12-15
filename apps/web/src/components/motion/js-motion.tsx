"use client";

import { useEffect } from "react";

/**
 * Enables Hallmark-safe scroll reveals and Dose ambient light pause.
 * Content stays visible without JS; with JS, [data-reveal] settles in view.
 */
export function JsMotion() {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("js");

    const revealIo = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("is-in");
          revealIo.unobserve(entry.target);
        }
      },
      { threshold: 0.14, rootMargin: "0px 0px -6% 0px" },
    );

    const lightIo = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          entry.target.classList.toggle("is-light-paused", !entry.isIntersecting);
        }
      },
      { threshold: 0.05 },
    );

    const bindReveals = () => {
      document.querySelectorAll<HTMLElement>("[data-reveal]").forEach((el) => {
        if (el.dataset.revealBound === "1") return;
        el.dataset.revealBound = "1";
        revealIo.observe(el);
      });
      document
        .querySelectorAll<HTMLElement>(".doctor-landing-hero-wash")
        .forEach((el) => {
          if (el.dataset.lightBound === "1") return;
          el.dataset.lightBound = "1";
          lightIo.observe(el);
        });
    };

    bindReveals();
    const mo = new MutationObserver(bindReveals);
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      revealIo.disconnect();
      lightIo.disconnect();
      mo.disconnect();
      root.classList.remove("js");
    };
  }, []);

  return null;
}
