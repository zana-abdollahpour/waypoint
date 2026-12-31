"use client";

import { Map as MapLibreMap, Marker, setWorkerUrl } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import type { Place } from "@/types/place";

const MAP_STYLE_URL = "/styles/waypoint-style.json";
const DEFAULT_MAP_CENTER: [number, number] = [0, 0];
const DEFAULT_MAP_ZOOM = 2;
const SINGLE_PLACE_ZOOM = 13;
const MAX_FIT_ZOOM = 14;
const MAP_FIT_PADDING = 64;
const PAN_DURATION_MS = 600;

const PIN_CLASSES = [
  "block cursor-pointer leading-none",
  "focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
  "[&_svg]:block [&_svg]:aspect-[28/36] [&_svg]:h-auto [&_svg]:w-7",
  "[&_svg_path]:fill-primary [&_svg_path]:stroke-card [&_svg_path]:stroke-2",
  "data-[highlighted=true]:[&_svg]:w-9",
].join(" ");

export interface GuideMapProps {
  places: readonly Place[];
  highlightedPlaceId?: string | null;
  selectedPlaceId?: string | null;
  focusInsetLeft?: number;
  onSelectPlace?: (placeId: string) => void;
  className?: string;
}

function createPinElement(
  place: Place,
  onSelect: () => void,
): HTMLDivElement {
  const element = document.createElement("div");
  element.className = PIN_CLASSES;
  element.dataset.placeId = place.id;
  element.dataset.highlighted = "false";
  element.setAttribute("role", "button");
  element.setAttribute("tabindex", "0");
  element.setAttribute("aria-pressed", "false");
  element.setAttribute("aria-label", `View ${place.name}`);
  element.title = place.name;

  const activate = (event: Event) => {
    event.stopPropagation();
    onSelect();
  };

  element.addEventListener("click", activate);
  element.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      activate(event);
    }
  });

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

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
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
      padding: MAP_FIT_PADDING,
      maxZoom: MAX_FIT_ZOOM,
      duration: 0,
    },
  );
}

export function GuideMap({
  places,
  highlightedPlaceId = null,
  selectedPlaceId = null,
  focusInsetLeft = 0,
  onSelectPlace,
  className,
}: GuideMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef<Marker[]>([]);
  const pinElementsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const onSelectPlaceRef = useRef(onSelectPlace);

  useEffect(() => {
    onSelectPlaceRef.current = onSelectPlace;
  }, [onSelectPlace]);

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

    const resizeObserver = new ResizeObserver(() => {
      map.resize();
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [];
      pinElementsRef.current = new Map();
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

    const pinElements = new Map<string, HTMLDivElement>();
    const markers = places.flatMap((place) => {
      if (!Number.isFinite(place.lng) || !Number.isFinite(place.lat)) {
        return [];
      }

      const element = createPinElement(place, () => {
        onSelectPlaceRef.current?.(place.id);
      });
      pinElements.set(place.id, element);

      return [
        new Marker({
          element,
          anchor: "bottom",
        })
          .setLngLat([place.lng, place.lat])
          .addTo(map),
      ];
    });

    markersRef.current = markers;
    pinElementsRef.current = pinElements;
    centerMapOnPlaces(map, places);

    return () => {
      if (mapRef.current === map) {
        markers.forEach((marker) => marker.remove());
        markersRef.current = [];
        pinElementsRef.current = new Map();
      }
    };
  }, [places]);

  useEffect(() => {
    for (const [placeId, element] of pinElementsRef.current) {
      const isHighlighted = placeId === highlightedPlaceId;
      element.dataset.highlighted = isHighlighted ? "true" : "false";
      element.setAttribute("aria-pressed", String(isHighlighted));
    }
  }, [highlightedPlaceId, places]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }

    const padding = {
      top: 0,
      right: 0,
      bottom: 0,
      left: focusInsetLeft,
    };

    if (!selectedPlaceId) {
      return;
    }

    const place = places.find((candidate) => candidate.id === selectedPlaceId);
    if (!place || !Number.isFinite(place.lng) || !Number.isFinite(place.lat)) {
      map.setPadding(padding);
      return;
    }

    map.easeTo({
      center: [place.lng, place.lat],
      padding,
      duration: prefersReducedMotion() ? 0 : PAN_DURATION_MS,
    });
  }, [places, selectedPlaceId, focusInsetLeft]);

  return (
    <div
      ref={containerRef}
      className={cn("h-full min-h-80 w-full", className)}
      role="region"
      aria-label="Map of guide places"
    />
  );
}

export default GuideMap;
