"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Plus, ShoppingBag } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";
import { labCart, useLabCart } from "./lab-cart";

/** Add to cart; a test from a different lab asks before it replaces the cart. */
export function AddToCart({
  id,
  lab,
  size = "sm",
}: {
  id: string;
  lab: { slug: string; name: string };
  size?: "sm" | "lg";
}) {
  const t = useT();
  const cart = useLabCart();
  const [ask, setAsk] = useState(false);
  const inCart = cart.labSlug === lab.slug && cart.ids.includes(id);
  const h = size === "lg" ? "h-11 px-5 text-[15px]" : "h-9 px-3.5 text-sm";

  if (inCart) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-xl bg-brand-soft font-medium text-brand-ink ${h}`}
        >
          <Check className="size-4" aria-hidden />
          {t("labs.inCart")}
        </span>
        <Link href="/lab-tests/cart" className={`uv-btn-secondary ${h}`}>
          <ShoppingBag className="size-4" aria-hidden />
          {t("labs.viewCart")}
        </Link>
      </div>
    );
  }

  if (ask) {
    return (
      <div
        role="alert"
        className="flex flex-col gap-2 rounded-xl border border-warning/40 bg-warning-soft px-3 py-2.5 text-sm"
      >
        <p>{t("labs.otherLabInCart", { lab: cart.labName })}</p>
        <div className="flex gap-2">
          <button
            type="button"
            className="uv-btn-primary h-8 px-3 text-sm"
            onClick={() => {
              labCart.replace({
                labSlug: lab.slug,
                labName: lab.name,
                ids: [id],
              });
              setAsk(false);
            }}
          >
            {t("labs.replaceCart")}
          </button>
          <button
            type="button"
            className="uv-btn-secondary h-8 px-3 text-sm"
            onClick={() => setAsk(false)}
          >
            {t("labs.keepCart")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      className={`uv-btn-primary ${h}`}
      onClick={() => {
        if (cart.ids.length && cart.labSlug !== lab.slug) setAsk(true);
        else labCart.add(lab, id);
      }}
    >
      <Plus className="size-4" aria-hidden />
      {t("labs.addToCart")}
    </button>
  );
}

/** Floating link to the cart while it has tests. */
export function CartBar() {
  const t = useT();
  const cart = useLabCart();
  if (!cart.ids.length) return null;
  return (
    <>
      {/* Room at the end of the page so the floating bar never covers the last lines. */}
      <div aria-hidden className="h-16" />
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-30 flex justify-center px-4 md:bottom-6">
        <Link
          href="/lab-tests/cart"
          className="pointer-events-auto inline-flex items-center gap-3 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-[0_18px_40px_-18px_rgb(10_79_76/0.7)] transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <ShoppingBag className="size-4" aria-hidden />
          {t("labs.cartCount", { count: cart.ids.length, lab: cart.labName })}
        </Link>
      </div>
    </>
  );
}
