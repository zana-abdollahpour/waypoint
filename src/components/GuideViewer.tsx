"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { ChevronDown, List, Navigation, Star, X } from "lucide-react";
import { GuideMap } from "@/components/GuideMap";
import { SignedImage } from "@/components/SignedImage";
import type { GuidePlace, GuideSummary } from "@/types/place";
import styles from "./GuideViewer.module.css";

export interface GuideViewerProps {
  guide: GuideSummary;
  places: readonly GuidePlace[];
}

const MIN_PANEL_WIDTH = 360;
const MAX_PANEL_WIDTH = 600;
const DEFAULT_PANEL_WIDTH = 460;
const KEYBOARD_RESIZE_STEP = 16;

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function clampPanelWidth(width: number): number {
  return Math.min(MAX_PANEL_WIDTH, Math.max(MIN_PANEL_WIDTH, width));
}

export function GuideViewer({ guide, places }: GuideViewerProps) {
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [hoveredPlaceId, setHoveredPlaceId] = useState<string | null>(null);
  const [panelWidth, setPanelWidth] = useState(DEFAULT_PANEL_WIDTH);
  const [isResizing, setIsResizing] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [expandedPlaceIds, setExpandedPlaceIds] = useState<ReadonlySet<string>>(
    new Set(),
  );
  const [viewportWidth, setViewportWidth] = useState<number | null>(null);
  const cardRefs = useRef<Map<string, HTMLElement>>(new Map());
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startWidth: number;
  } | null>(null);
  const highlightedPlaceId = hoveredPlaceId ?? selectedPlaceId;

  const scrollCardIntoView = useCallback((placeId: string) => {
    cardRefs.current.get(placeId)?.scrollIntoView({
      behavior: prefersReducedMotion() ? "auto" : "smooth",
      block: "nearest",
    });
  }, []);

  const activatePlace = useCallback(
    (placeId: string) => {
      setSelectedPlaceId(placeId);
      setIsDrawerOpen(true);
      setExpandedPlaceIds((previous) => {
        if (previous.has(placeId)) {
          return previous;
        }
        const next = new Set(previous);
        next.add(placeId);
        return next;
      });
      requestAnimationFrame(() => scrollCardIntoView(placeId));
    },
    [scrollCardIntoView],
  );

  const toggleCard = (placeId: string) => {
    setSelectedPlaceId(placeId);
    setIsDrawerOpen(true);
    setExpandedPlaceIds((previous) => {
      const next = new Set(previous);
      if (next.has(placeId)) {
        next.delete(placeId);
      } else {
        next.add(placeId);
      }
      return next;
    });
    requestAnimationFrame(() => scrollCardIntoView(placeId));
  };

  useEffect(() => {
    if (!isDrawerOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isDrawerOpen]);

  useEffect(() => {
    const initialWidth = window.innerWidth;
    setViewportWidth(initialWidth);
    setIsDrawerOpen(initialWidth > 768);

    const updateViewportWidth = () => setViewportWidth(window.innerWidth);
    window.addEventListener("resize", updateViewportWidth);
    return () => window.removeEventListener("resize", updateViewportWidth);
  }, []);

  const handleResizePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStateRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startWidth: panelWidth,
    };
    setIsResizing(true);
  };

  const handleResizePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const dragState = dragStateRef.current;
    if (!dragState || dragState.pointerId !== event.pointerId) {
      return;
    }
    const delta = event.clientX - dragState.startX;
    setPanelWidth(clampPanelWidth(dragState.startWidth + delta));
  };

  const endResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragStateRef.current?.pointerId !== event.pointerId) {
      return;
    }
    dragStateRef.current = null;
    setIsResizing(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const handleResizeKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey
      ? KEYBOARD_RESIZE_STEP * 2
      : KEYBOARD_RESIZE_STEP;

    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setPanelWidth((width) => clampPanelWidth(width - step));
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      setPanelWidth((width) => clampPanelWidth(width + step));
    } else if (event.key === "Home") {
      event.preventDefault();
      setPanelWidth(MIN_PANEL_WIDTH);
    } else if (event.key === "End") {
      event.preventDefault();
      setPanelWidth(MAX_PANEL_WIDTH);
    }
  };

  const isMobileViewport = viewportWidth !== null && viewportWidth <= 768;
  const drawerWidth =
    isMobileViewport && viewportWidth !== null
      ? Math.min(viewportWidth * 0.86, 420)
      : panelWidth;
  const focusInsetLeft = isDrawerOpen ? drawerWidth : 0;

  const viewerStyle = {
    "--panel-width": `${drawerWidth}px`,
  } as CSSProperties;

  return (
    <main
      className={[styles.viewer, isResizing ? styles.resizing : ""]
        .filter(Boolean)
        .join(" ")}
      style={viewerStyle}
    >
      <section
        id="guide-places-panel"
        className={[styles.cardsPane, isDrawerOpen ? styles.drawerOpen : ""]
          .filter(Boolean)
          .join(" ")}
        aria-label="Guide places"
      >
        <div className={styles.drawerBar}>
          <span className={styles.drawerTitle}>Places</span>
          <button
            type="button"
            className={styles.drawerClose}
            aria-label="Close places panel"
            onClick={() => setIsDrawerOpen(false)}
          >
            <X size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Close</span>
          </button>
        </div>

        {places.length === 0 ? (
          <p className={styles.emptyState}>No places in this guide yet.</p>
        ) : (
          <ol className={styles.cards}>
            {places.map((place, index) => {
              const isSelected = place.id === selectedPlaceId;
              const isExpanded = expandedPlaceIds.has(place.id);
              const detailsId = `place-details-${place.id}`;
              const [leadPhoto, ...morePhotos] = place.photos;
              return (
                <li key={place.id}>
                  <article
                    ref={(element) => {
                      if (element) {
                        cardRefs.current.set(place.id, element);
                      } else {
                        cardRefs.current.delete(place.id);
                      }
                    }}
                    className={[styles.card, isSelected ? styles.cardActive : ""]
                      .filter(Boolean)
                      .join(" ")}
                    data-place-id={place.id}
                    data-active={isSelected ? "true" : "false"}
                    data-expanded={isExpanded ? "true" : "false"}
                    onMouseEnter={() => setHoveredPlaceId(place.id)}
                    onMouseLeave={() => setHoveredPlaceId(null)}
                  >
                    <button
                      type="button"
                      className={styles.cardHeader}
                      aria-expanded={isExpanded}
                      aria-controls={detailsId}
                      onFocus={() => setHoveredPlaceId(place.id)}
                      onBlur={() => setHoveredPlaceId(null)}
                      onClick={() => toggleCard(place.id)}
                    >
                      {leadPhoto ? (
                        <span className={styles.leadPhoto}>
                          <SignedImage
                            className={styles.photo}
                            photoId={leadPhoto.id}
                            src={leadPhoto.url}
                            expiresAt={leadPhoto.expiresAt}
                            alt={leadPhoto.caption ?? place.name}
                            loading="lazy"
                          />
                          {leadPhoto.caption ? (
                            <span className={styles.photoCaption}>
                              {leadPhoto.caption}
                            </span>
                          ) : null}
                        </span>
                      ) : null}
                      <span className={styles.cardBody}>
                        <span className={styles.placeIndex}>
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <span className={styles.cardHeading}>
                          <span className={styles.placeName}>{place.name}</span>
                          <span className={styles.headingMeta}>
                            {place.rating !== null ? (
                              <span className={styles.rating}>
                                <Star
                                  size={13}
                                  strokeWidth={1.75}
                                  aria-hidden="true"
                                />
                                <span>{place.rating.toFixed(1)}</span>
                              </span>
                            ) : null}
                            <ChevronDown
                              className={[
                                styles.chevron,
                                isExpanded ? styles.chevronOpen : "",
                              ]
                                .filter(Boolean)
                                .join(" ")}
                              size={18}
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          </span>
                        </span>
                        <span className={styles.metaRow}>
                          {place.category ? (
                            <span className={styles.category}>
                              {place.category}
                            </span>
                          ) : null}
                          {place.address ? (
                            <span className={styles.address}>
                              {place.address}
                            </span>
                          ) : null}
                        </span>
                      </span>
                    </button>

                    <div
                      id={detailsId}
                      className={[
                        styles.details,
                        isExpanded ? styles.detailsOpen : "",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      aria-hidden={!isExpanded}
                    >
                      <div className={styles.detailsInner}>
                        {morePhotos.length > 0 ? (
                          <div className={styles.gallery}>
                            {morePhotos.map((photo) => (
                              <figure key={photo.id} className={styles.figure}>
                                <SignedImage
                                  className={styles.photo}
                                  photoId={photo.id}
                                  src={photo.url}
                                  expiresAt={photo.expiresAt}
                                  alt={photo.caption ?? place.name}
                                  loading="lazy"
                                />
                                {photo.caption ? (
                                  <figcaption className={styles.photoCaption}>
                                    {photo.caption}
                                  </figcaption>
                                ) : null}
                              </figure>
                            ))}
                          </div>
                        ) : null}
                        {place.notes ? (
                          <p className={styles.notes}>{place.notes}</p>
                        ) : null}
                      </div>
                    </div>

                    {Number.isFinite(place.lat) && Number.isFinite(place.lng) ? (
                      <div className={styles.cardFooter}>
                        <a
                          className={styles.directionsLink}
                          href={`geo:${place.lat},${place.lng}`}
                          aria-label={`Directions to ${place.name}`}
                        >
                          <Navigation
                            size={14}
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          <span>Directions</span>
                        </a>
                      </div>
                    ) : null}
                  </article>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <div
        className={styles.resizer}
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize places panel"
        aria-controls="guide-places-panel"
        aria-hidden={!isDrawerOpen}
        aria-valuemin={MIN_PANEL_WIDTH}
        aria-valuemax={MAX_PANEL_WIDTH}
        aria-valuenow={Math.round(panelWidth)}
        tabIndex={isDrawerOpen ? 0 : -1}
        onPointerDown={handleResizePointerDown}
        onPointerMove={handleResizePointerMove}
        onPointerUp={endResize}
        onPointerCancel={endResize}
        onKeyDown={handleResizeKeyDown}
        onDoubleClick={() => setPanelWidth(DEFAULT_PANEL_WIDTH)}
      />

      <section className={styles.mapPane} aria-label="Guide map">
        <button
          type="button"
          className={styles.drawerToggle}
          aria-controls="guide-places-panel"
          aria-expanded={isDrawerOpen}
          aria-hidden={isDrawerOpen}
          tabIndex={isDrawerOpen ? -1 : 0}
          onClick={() => setIsDrawerOpen(true)}
        >
          <List size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>Places</span>
          {places.length > 0 ? (
            <span className={styles.drawerCount}>{places.length}</span>
          ) : null}
        </button>
        <GuideMap
          places={places}
          highlightedPlaceId={highlightedPlaceId}
          selectedPlaceId={selectedPlaceId}
          focusInsetLeft={focusInsetLeft}
          onSelectPlace={activatePlace}
        />
      </section>

      <button
        type="button"
        className={[styles.drawerBackdrop, isDrawerOpen ? styles.drawerBackdropOpen : ""]
          .filter(Boolean)
          .join(" ")}
        aria-label="Close places drawer"
        aria-hidden={!isDrawerOpen}
        tabIndex={isDrawerOpen ? 0 : -1}
        onClick={() => setIsDrawerOpen(false)}
      />
    </main>
  );
}

export default GuideViewer;
