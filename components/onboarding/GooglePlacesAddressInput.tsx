"use client";

import { useEffect, useRef } from "react";

import { Input } from "@/components/ui/input";

declare global {
  interface Window {
    google?: any;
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

  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_PLACES_API_KEY;

  useEffect(() => {
    if (!apiKey) return;
    if (typeof window === "undefined") return;
    if (!inputRef.current) return;

    const initAutocomplete = () => {
      const googleAny = window.google;
      const places = googleAny?.maps?.places;
      if (!places?.Autocomplete) return;

      const autocomplete = new places.Autocomplete(inputRef.current as HTMLInputElement, {
        types: ["address"],
        componentRestrictions: { country: ["au"] },
      });

      autocomplete.addListener("place_changed", () => {
        const place = autocomplete.getPlace?.();
        const formatted = place?.formatted_address;
        if (typeof formatted === "string" && formatted.trim().length) {
          onChange(formatted);
        } else {
          // Fallback: keep what user typed/selected.
          onChange((inputRef.current?.value ?? "").toString());
        }
      });
    };

    // Load script if needed.
    const existing = document.getElementById("portal360-google-places-script");
    if (window.google?.maps?.places) {
      initAutocomplete();
      return;
    }

    if (existing) {
      // Script already loading; try again shortly.
      window.setTimeout(initAutocomplete, 500);
      return;
    }

    const script = document.createElement("script");
    script.id = "portal360-google-places-script";
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places`;
    script.async = true;
    script.defer = true;
    script.onload = () => initAutocomplete();
    document.head.appendChild(script);
  }, [apiKey, onChange]);

  return (
    <Input
      ref={inputRef}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      disabled={disabled}
    />
  );
}

