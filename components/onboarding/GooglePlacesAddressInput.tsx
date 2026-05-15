"use client";

import { useEffect, useRef } from "react";

declare global {
  interface GoogleAutocompleteLike {
    addListener: (eventName: string, handler: () => void) => { remove?: () => void };
    getPlace?: () => { formatted_address?: string } | undefined;
  }

  interface GoogleMapsPlacesLike {
    Autocomplete?: new (
      input: HTMLInputElement,
      options: Record<string, unknown>,
    ) => GoogleAutocompleteLike;
  }

  interface Window {
    google?: {
      maps?: {
        places?: GoogleMapsPlacesLike;
      };
    };
  }
}

export function GooglePlacesAddressInput({
  value,
  onChange,
  placeholder,
  disabled,
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const autocompleteRef = useRef<GoogleAutocompleteLike | null>(null);
  const listenerRef = useRef<{ remove?: () => void } | null>(null);
  const retryRef = useRef<number | null>(null);

  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_PLACES_API_KEY;
  const enableAutocomplete =
    process.env.NEXT_PUBLIC_ENABLE_GOOGLE_PLACES_AUTOCOMPLETE === "true";

  useEffect(() => {
    if (!enableAutocomplete) return;
    if (!apiKey) return;
    if (typeof window === "undefined") return;
    if (!inputRef.current) return;

    const initAutocomplete = () => {
      const googleAny = window.google;
      const places = googleAny?.maps?.places;
      if (!places?.Autocomplete || !inputRef.current) return false;

      if (listenerRef.current?.remove) {
        listenerRef.current.remove();
        listenerRef.current = null;
      }

      const autocomplete = new places.Autocomplete(inputRef.current, {
        types: ["geocode"],
        componentRestrictions: { country: ["au"] },
        fields: ["formatted_address", "address_components", "geometry", "name"],
      });
      autocompleteRef.current = autocomplete;

      listenerRef.current = autocomplete.addListener("place_changed", () => {
        const place = autocomplete.getPlace?.();
        const formatted = place?.formatted_address;
        if (typeof formatted === "string" && formatted.trim().length) {
          onChange(formatted);
        } else {
          // Fallback: keep what user typed/selected.
          onChange((inputRef.current?.value ?? "").toString());
        }
      });
      return true;
    };

    const scheduleRetry = () => {
      if (retryRef.current) window.clearTimeout(retryRef.current);
      retryRef.current = window.setTimeout(() => {
        if (!initAutocomplete()) scheduleRetry();
      }, 600);
    };

    const existing = document.getElementById("portal360-google-places-script");
    if (window.google?.maps?.places) {
      initAutocomplete();
      return;
    }

    if (existing) {
      scheduleRetry();
      return;
    }

    const script = document.createElement("script");
    script.id = "portal360-google-places-script";
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places&loading=async`;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (!initAutocomplete()) scheduleRetry();
    };
    document.head.appendChild(script);

    return () => {
      if (retryRef.current) window.clearTimeout(retryRef.current);
      if (listenerRef.current?.remove) listenerRef.current.remove();
      listenerRef.current = null;
      autocompleteRef.current = null;
    };
  }, [apiKey, enableAutocomplete, onChange]);

  return (
    <input
      ref={inputRef}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      disabled={disabled}
      autoComplete="street-address"
      className="h-12 w-full rounded-2xl border border-border/80 bg-background/95 px-4 text-sm text-foreground shadow-sm outline-none transition placeholder:text-muted-foreground/55 focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:pointer-events-none disabled:opacity-60"
    />
  );
}
