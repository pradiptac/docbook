"use client";

import { useEffect, useState } from "react";
import {
  buildDirectionsUrl,
  buildGoogleMapsUrl,
  parseGoogleMapsUrl,
} from "@docbook/validation";

export type MapsLocationValue = {
  googleMapsUrl: string;
  latitude: number | null;
  longitude: number | null;
};

type Props = {
  value: MapsLocationValue;
  onChange: (next: MapsLocationValue) => void;
  label?: string;
  required?: boolean;
};

/**
 * Mobile-first Google Maps location entry:
 * paste Maps link (auto-fills coords) or use device GPS.
 */
export function MapsLocationFields({
  value,
  onChange,
  label = "Google Maps location",
  required = true,
}: Props) {
  const [geoError, setGeoError] = useState<string | null>(null);
  const [geoPending, setGeoPending] = useState(false);

  useEffect(() => {
    if (!value.googleMapsUrl) return;
    const parsed = parseGoogleMapsUrl(value.googleMapsUrl);
    if (
      parsed &&
      (parsed.latitude !== value.latitude ||
        parsed.longitude !== value.longitude)
    ) {
      onChange({
        googleMapsUrl: value.googleMapsUrl,
        latitude: parsed.latitude,
        longitude: parsed.longitude,
      });
    }
    // Only react to URL edits; avoid loops on lat/lng sync.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value.googleMapsUrl]);

  function useMyLocation() {
    setGeoError(null);
    if (!navigator.geolocation) {
      setGeoError("Location is not available on this device.");
      return;
    }
    setGeoPending(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const latitude = Number(pos.coords.latitude.toFixed(6));
        const longitude = Number(pos.coords.longitude.toFixed(6));
        onChange({
          latitude,
          longitude,
          googleMapsUrl: buildGoogleMapsUrl(latitude, longitude),
        });
        setGeoPending(false);
      },
      () => {
        setGeoError("Could not read GPS. Paste a Google Maps link instead.");
        setGeoPending(false);
      },
      { enableHighAccuracy: true, timeout: 12_000 },
    );
  }

  const ready =
    value.latitude != null &&
    value.longitude != null &&
    value.googleMapsUrl.trim().length > 0;

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-panel/60 p-4">
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium">
          {label}
          {required ? " *" : ""}
        </p>
        <p className="text-xs text-muted-foreground">
          Paste the Google Maps link for this place, or use your current GPS.
          Patients need this for directions.
        </p>
      </div>

      <label className="flex flex-col gap-1 text-sm">
        Google Maps link
        <input
          type="url"
          inputMode="url"
          required={required}
          placeholder="https://maps.google.com/…"
          className="uv-field min-h-12 text-base"
          value={value.googleMapsUrl}
          onChange={(e) =>
            onChange({
              ...value,
              googleMapsUrl: e.target.value,
            })
          }
        />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1 text-sm">
          Latitude
          <input
            type="number"
            step="any"
            required={required}
            className="uv-field min-h-12 text-base"
            value={value.latitude ?? ""}
            onChange={(e) =>
              onChange({
                ...value,
                latitude: e.target.value === "" ? null : Number(e.target.value),
              })
            }
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Longitude
          <input
            type="number"
            step="any"
            required={required}
            className="uv-field min-h-12 text-base"
            value={value.longitude ?? ""}
            onChange={(e) =>
              onChange({
                ...value,
                longitude:
                  e.target.value === "" ? null : Number(e.target.value),
              })
            }
          />
        </label>
      </div>

      <button
        type="button"
        className="uv-btn-secondary min-h-12 touch-manipulation"
        disabled={geoPending}
        onClick={useMyLocation}
      >
        {geoPending ? "Reading GPS…" : "Use my current location"}
      </button>

      {geoError ? (
        <p className="text-sm text-destructive" role="alert">
          {geoError}
        </p>
      ) : null}

      {ready ? (
        <a
          href={buildDirectionsUrl(value.latitude!, value.longitude!)}
          target="_blank"
          rel="noreferrer"
          className="text-sm font-medium text-primary underline underline-offset-4"
        >
          Preview directions in Google Maps
        </a>
      ) : (
        <p className="text-xs text-muted-foreground">
          Open the place in Google Maps → Share → Copy link → paste above.
        </p>
      )}
    </div>
  );
}
