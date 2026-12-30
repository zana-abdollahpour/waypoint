"use client";

import { Map as MapLibreMap, Marker, setWorkerUrl } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef } from "react";
import type { Place } from "@/types/place";
import styles from "./GuideMap.module.css";

const MAP_STYLE_URL = "/styles/waypoint-style.json";
const DEFAULT_MAP_CENTER: [number, number] = [0, 0];
const DEFAULT_MAP_ZOOM = 2;
const SINGLE_PLACE_ZOOM = 13;
const MAX_FIT_ZOOM = 14;

export interface GuideMapProps {
  places: readonly Place[];
  className?: string;
}

function createPinElement(place: Place): HTMLDivElement {
  const element = document.createElement("div");
  element.className = styles.pin;
  element.setAttribute("role", "img");
  element.setAttribute("aria-label", place.name);
  element.title = place.name;

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 28 36");
  svg.setAttribute("aria-hidden", "true");

  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute(
    "d",
    "M14 1C6.82 1 1 6.82 1 14c0 8.75 13 21 13 21s13-12.25 13-21C27 6.82 21.18 1 14 1Z",
  );

  svg.append(path);
  element.append(svg);
  return element;
}

function readCssPixelToken(token: string): number {
  const value = getComputedStyle(document.documentElement).getPropertyValue(
    token,
  );
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function centerMapOnPlaces(map: MapLibreMap, places: readonly Place[]): void {
  const coordinates = places
    .filter(
      (place) => Number.isFinite(place.lng) && Number.isFinite(place.lat),
    )
    .map((place) => [place.lng, place.lat] as [number, number]);

  if (coordinates.length === 0) {
    map.jumpTo({ center: DEFAULT_MAP_CENTER, zoom: DEFAULT_MAP_ZOOM });
    return;
  }

  if (coordinates.length === 1) {
    map.jumpTo({ center: coordinates[0], zoom: SINGLE_PLACE_ZOOM });
    return;
  }

  let minLng = coordinates[0][0];
  let maxLng = coordinates[0][0];
  let minLat = coordinates[0][1];
  let maxLat = coordinates[0][1];

  for (const [lng, lat] of coordinates.slice(1)) {
    minLng = Math.min(minLng, lng);
    maxLng = Math.max(maxLng, lng);
    minLat = Math.min(minLat, lat);
    maxLat = Math.max(maxLat, lat);
  }

  map.fitBounds(
    [
      [minLng, minLat],
      [maxLng, maxLat],
    ],
    {
      padding: readCssPixelToken("--spacing-xxl"),
      maxZoom: MAX_FIT_ZOOM,
      duration: 0,
    },
  );
}

export function GuideMap({ places, className }: GuideMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef<Marker[]>([]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    const workerUrl = new URL(
      "../../node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs",
      import.meta.url,
    ).href;
    setWorkerUrl(workerUrl);

    const map = new MapLibreMap({
      container,
      style: MAP_STYLE_URL,
      center: DEFAULT_MAP_CENTER,
      zoom: DEFAULT_MAP_ZOOM,
    });
    mapRef.current = map;

    return () => {
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [];
      map.remove();
      if (mapRef.current === map) {
        mapRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }

    const markers = places.flatMap((place) => {
      if (!Number.isFinite(place.lng) || !Number.isFinite(place.lat)) {
        return [];
      }

      return [
        new Marker({
          element: createPinElement(place),
          anchor: "bottom",
        })
          .setLngLat([place.lng, place.lat])
          .addTo(map),
      ];
    });

    markersRef.current = markers;
    centerMapOnPlaces(map, places);

    return () => {
      if (mapRef.current === map) {
        markers.forEach((marker) => marker.remove());
        markersRef.current = [];
      }
    };
  }, [places]);

  return (
    <div
      ref={containerRef}
      className={[styles.root, className].filter(Boolean).join(" ")}
      role="region"
      aria-label="Map of guide places"
    />
  );
}

export default GuideMap;
