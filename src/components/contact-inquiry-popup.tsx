"use client";

import { X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import ContactPageInquiryForm from "@/components/contact-page-inquiry-form";

const popupSessionKey = "contact-inquiry-popup-shown";
let popupIsOpen = false;
let hasClaimedPopup = false;
const popupSubscribers = new Set<() => void>();

function subscribeToPopup(listener: () => void) {
  popupSubscribers.add(listener);

  if (!hasClaimedPopup) {
    hasClaimedPopup = true;
    try {
      if (!window.sessionStorage.getItem(popupSessionKey)) {
        window.sessionStorage.setItem(popupSessionKey, "true");
        popupIsOpen = true;
      }
    } catch {
      popupIsOpen = true;
    }

    popupSubscribers.forEach((subscriber) => subscriber());
  }

  return () => {
    popupSubscribers.delete(listener);
  };
}

function getPopupSnapshot() {
  return popupIsOpen;
}

function getServerPopupSnapshot() {
  return false;
}

function dismissPopup() {
  popupIsOpen = false;
  popupSubscribers.forEach((subscriber) => subscriber());
}

export default function ContactInquiryPopup() {
  const pathname = usePathname();
  if (pathname === "/contact") {
    return null;
  }

  return <ContactInquiryPopupForPage key={pathname} />;
}

function ContactInquiryPopupForPage() {
  const isOpen = useSyncExternalStore(
    subscribeToPopup,
    getPopupSnapshot,
    getServerPopupSnapshot,
  );
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const previouslyFocused = document.activeElement;
    const previousBodyOverflow = document.body.style.overflow;
    const previousRootOverflow = document.documentElement.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        dismissPopup();
      }
    };

    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    document.addEventListener("keydown", closeOnEscape);
    closeButtonRef.current?.focus();

    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousRootOverflow;
      document.removeEventListener("keydown", closeOnEscape);
      if (previouslyFocused instanceof HTMLElement) {
        previouslyFocused.focus();
      }
    };
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  if (typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[10000] grid place-items-center overflow-hidden bg-slate-950/65 backdrop-blur-sm"
      style={{
        height: "100dvh",
        paddingTop: "max(0.75rem, env(safe-area-inset-top))",
        paddingRight: "max(0.75rem, env(safe-area-inset-right))",
        paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))",
        paddingLeft: "max(0.75rem, env(safe-area-inset-left))",
      }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          dismissPopup();
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Send an enquiry"
        className="flex w-full min-w-0 max-w-2xl flex-col overflow-hidden"
        style={{
          maxHeight:
            "calc(100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom) - 1.5rem)",
        }}
      >
        <div className="flex shrink-0 justify-end py-2">
          <button
            ref={closeButtonRef}
            type="button"
            aria-label="Close enquiry form"
            onClick={dismissPopup}
            className="inline-flex size-10 items-center justify-center rounded-full bg-white text-slate-700 shadow-lg transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/50"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 overflow-x-hidden overflow-y-auto overscroll-contain">
          <ContactPageInquiryForm />
        </div>
      </section>
    </div>,
    document.body,
  );
}
