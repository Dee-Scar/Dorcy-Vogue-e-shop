"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { ThumbImg } from "@/components/SmartImage";

/**
 * Advert shown once per visit on phones. Set up in Admin → CMS →
 * "Mobile Pop-up Advert" and stored in cms_settings.store_settings.mobileAd.
 *
 * Closing it is remembered in sessionStorage, which survives refreshes and
 * page changes but is cleared when the visitor closes the tab/browser — so the
 * advert shows again on their next visit.
 */
export interface MobileAd {
  enabled: boolean;
  image: string;
  link?: string;
}

const CLOSED_KEY = "dv_mobile_ad_closed";
const MOBILE_QUERY = "(max-width: 767px)";

export function MobileAdPopup() {
  const pathname = usePathname();
  const [ad, setAd] = useState<MobileAd | null>(null);
  const [open, setOpen] = useState(false);

  const hiddenHere = pathname?.startsWith("/admin");

  useEffect(() => {
    if (hiddenHere) return;
    if (!window.matchMedia(MOBILE_QUERY).matches) return;
    try {
      if (sessionStorage.getItem(CLOSED_KEY) === "1") return;
    } catch {
      // sessionStorage unavailable (private mode in some browsers): still show.
    }

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    (async () => {
      // Only the advert part of the settings is downloaded.
      const { data } = await supabase
        .from("cms_settings")
        .select("mobileAd:store_settings->mobileAd")
        .eq("id", 1)
        .maybeSingle();
      const next = (data as { mobileAd?: MobileAd } | null)?.mobileAd;
      if (cancelled || !next?.enabled || !next.image) return;
      setAd(next);
      // Let the page appear first, then show the advert.
      timer = setTimeout(() => !cancelled && setOpen(true), 1200);
    })();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
    // Runs once per page load; closing is remembered in sessionStorage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = () => {
    setOpen(false);
    try {
      sessionStorage.setItem(CLOSED_KEY, "1");
    } catch {
      /* ignore */
    }
  };

  // Lock page scrolling and allow Escape while the advert is open.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!open || !ad || hiddenHere) return null;

  // Both the image and the Shop Now button go here (defaults to the shop).
  const href = ad.link?.trim() || "/shop";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Advert"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 px-5 md:hidden"
      onClick={close}
    >
      <div className="relative w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={close}
          aria-label="Close advert"
          className="absolute -top-3 -right-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#1C1512] shadow-lg ring-1 ring-black/10 active:scale-95"
        >
          <X className="h-5 w-5" />
        </button>
        <div className="relative overflow-hidden rounded-2xl shadow-2xl">
          <Link href={href} onClick={close} className="block" tabIndex={-1} aria-hidden="true">
            <ThumbImg
              src={ad.image}
              width={1080}
              loading="eager"
              alt="Dorcy Vogue offer"
              className="block w-full h-auto max-h-[75vh] object-contain"
            />
          </Link>
          <div className="absolute inset-x-0 bottom-0 flex justify-center bg-gradient-to-t from-black/50 to-transparent px-4 pb-4 pt-10">
            <Link
              href={href}
              onClick={close}
              className="inline-flex items-center justify-center rounded-full bg-[#B78A62] px-8 py-3 font-sans text-sm font-bold uppercase tracking-wider text-white shadow-lg active:scale-95 transition-transform"
            >
              Shop Now
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
