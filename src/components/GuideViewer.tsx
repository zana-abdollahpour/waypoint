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
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { GuidePlace, GuideSummary } from "@/types/place";

export interface GuideViewerProps {
  guide: GuideSummary;
  places: readonly GuidePlace[];
}

const MIN_PANEL_WIDTH = 360;
const MAX_PANEL_WIDTH = 600;
const DEFAULT_PANEL_WIDTH = 460;
const KEYBOARD_RESIZE_STEP = 16;

const PANE_TRANSITION_OPEN =
  "[transition:transform_260ms_cubic-bezier(0.22,1,0.36,1),opacity_180ms_ease,visibility_0s_linear_0s]";
const PANE_TRANSITION_CLOSED =
  "[transition:transform_260ms_cubic-bezier(0.22,1,0.36,1),opacity_180ms_ease,visibility_0s_linear_260ms]";
const RESIZER_TRANSITION =
  "[transition:transform_260ms_cubic-bezier(0.22,1,0.36,1),opacity_180ms_ease]";
const BACKDROP_TRANSITION_OPEN =
  "[transition:opacity_180ms_ease,visibility_0s_linear_0s]";
const BACKDROP_TRANSITION_CLOSED =
  "[transition:opacity_180ms_ease,visibility_0s_linear_180ms]";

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
      className={cn(
        "relative h-dvh overflow-hidden bg-background",
        isResizing && "cursor-col-resize select-none [&_*]:cursor-col-resize!",
      )}
      style={viewerStyle}
    >
      <section
        id="guide-places-panel"
        className={cn(
          "absolute top-0 left-0 z-20 box-border h-dvh w-[min(86vw,420px)] overflow-y-auto border-r border-border bg-background p-4",
          "md:w-[var(--panel-width,460px)] md:p-8",
          isDrawerOpen
            ? cn(
                "pointer-events-auto visible translate-x-0 opacity-100",
                PANE_TRANSITION_OPEN,
              )
            : cn(
                "pointer-events-none invisible -translate-x-full opacity-0",
                PANE_TRANSITION_CLOSED,
              ),
          "motion-reduce:transition-none",
        )}
        aria-label="Guide places"
      >
        <div className="mb-6 flex items-center justify-between">
          <span className="text-label-md uppercase text-muted-foreground">
            Places
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label="Close places panel"
            onClick={() => setIsDrawerOpen(false)}
          >
            <X size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Close</span>
          </Button>
        </div>

        {places.length === 0 ? (
          <p className="m-0 text-body-md text-muted-foreground">
            No places in this guide yet.
          </p>
        ) : (
          <ol className="m-0 flex max-w-[40rem] list-none flex-col gap-4 p-0">
            {places.map((place, index) => {
              const isSelected = place.id === selectedPlaceId;
              const isExpanded = expandedPlaceIds.has(place.id);
              const detailsId = `place-details-${place.id}`;
              const [leadPhoto, ...morePhotos] = place.photos;
              return (
                <li key={place.id}>
                  <Card
                    ref={(element) => {
                      if (element) {
                        cardRefs.current.set(place.id, element);
                      } else {
                        cardRefs.current.delete(place.id);
                      }
                    }}
                    className={cn(
                      "block w-full gap-0 rounded-md border border-l-2 bg-card p-4 py-4 text-[16px] leading-[1.6] text-card-foreground ring-0 md:p-6 md:py-6",
                      isSelected
                        ? "border-border border-l-primary bg-accent hover:border-border hover:border-l-primary"
                        : "border-border border-l-transparent bg-card hover:border-muted-foreground hover:border-l-muted-foreground",
                    )}
                    role="article"
                    data-place-id={place.id}
                    data-active={isSelected ? "true" : "false"}
                    data-expanded={isExpanded ? "true" : "false"}
                    onMouseEnter={() => setHoveredPlaceId(place.id)}
                    onMouseLeave={() => setHoveredPlaceId(null)}
                  >
                    <button
                      type="button"
                      className="flex w-full cursor-pointer flex-col items-stretch gap-2 border-0 bg-transparent p-0 text-left text-inherit focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground md:gap-4"
                      aria-expanded={isExpanded}
                      aria-controls={detailsId}
                      onFocus={() => setHoveredPlaceId(place.id)}
                      onBlur={() => setHoveredPlaceId(null)}
                      onClick={() => toggleCard(place.id)}
                    >
                      {leadPhoto ? (
                        <span className="flex w-full flex-col gap-2">
                          <SignedImage
                            className="block h-auto w-full rounded-sm bg-background shadow-[0_2px_8px_rgba(42,37,33,0.08)]"
                            photoId={leadPhoto.id}
                            src={leadPhoto.url}
                            expiresAt={leadPhoto.expiresAt}
                            alt={leadPhoto.caption ?? place.name}
                            loading="lazy"
                          />
                          {leadPhoto.caption ? (
                            <span className="block text-caption text-muted-foreground">
                              {leadPhoto.caption}
                            </span>
                          ) : null}
                        </span>
                      ) : null}
                      <span className="flex w-full min-w-0 flex-1 flex-col gap-1">
                        <span className="text-label-md uppercase text-secondary-foreground">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <span className="flex items-start justify-between gap-2 md:gap-4">
                          <span className="font-heading text-[19px] leading-[1.25] font-medium text-foreground min-[421px]:text-[20px] md:text-[24px] md:leading-[1.2]">
                            {place.name}
                          </span>
                          <span className="inline-flex flex-none items-center gap-2 pt-1">
                            {place.rating !== null ? (
                              <span className="inline-flex flex-none items-center gap-1 text-[13px] leading-[1.4] text-foreground tabular-nums md:text-[14px] md:leading-[1.5]">
                                <Star
                                  className="text-muted-foreground"
                                  size={13}
                                  strokeWidth={1.75}
                                  aria-hidden="true"
                                />
                                <span>{place.rating.toFixed(1)}</span>
                              </span>
                            ) : null}
                            <ChevronDown
                              className={cn(
                                "flex-none text-muted-foreground [transition:transform_200ms_ease] motion-reduce:transition-none",
                                isExpanded && "rotate-180",
                              )}
                              size={18}
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          </span>
                        </span>
                        <span className="flex flex-wrap items-center gap-2">
                          {place.category ? (
                            <Badge
                              variant="secondary"
                              className="inline-block h-auto rounded-sm p-1.5 text-[12px] leading-[1.2] font-medium tracking-[0.06em] uppercase"
                            >
                              {place.category}
                            </Badge>
                          ) : null}
                          {place.address ? (
                            <span className="text-[13px] leading-[1.45] text-muted-foreground md:text-[14px] md:leading-[1.5]">
                              {place.address}
                            </span>
                          ) : null}
                        </span>
                      </span>
                    </button>

                    <div
                      id={detailsId}
                      className={cn(
                        "grid transition-[grid-template-rows] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                        isExpanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
                      )}
                      aria-hidden={!isExpanded}
                    >
                      <div
                        className={cn(
                          "min-h-0 overflow-hidden transition-[visibility] duration-0 ease-linear motion-reduce:transition-none",
                          isExpanded
                            ? "visible delay-0"
                            : "invisible delay-[220ms]",
                        )}
                      >
                        {morePhotos.length > 0 ? (
                          <div className="flex flex-col gap-4 pt-4">
                            {morePhotos.map((photo) => (
                              <figure
                                key={photo.id}
                                className="m-0 flex flex-col gap-2"
                              >
                                <SignedImage
                                  className="block h-auto w-full rounded-sm bg-background shadow-[0_2px_8px_rgba(42,37,33,0.08)]"
                                  photoId={photo.id}
                                  src={photo.url}
                                  expiresAt={photo.expiresAt}
                                  alt={photo.caption ?? place.name}
                                  loading="lazy"
                                />
                                {photo.caption ? (
                                  <figcaption className="block text-caption text-muted-foreground">
                                    {photo.caption}
                                  </figcaption>
                                ) : null}
                              </figure>
                            ))}
                          </div>
                        ) : null}
                        {place.notes ? (
                          <p className="m-0 pt-2 text-[16px] leading-[1.6] text-foreground md:pt-4 md:text-[18px] md:leading-[1.6]">
                            {place.notes}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    {Number.isFinite(place.lat) && Number.isFinite(place.lng) ? (
                      <div className="-mx-4 -mb-4 mt-4 flex justify-end border-t border-border px-4 py-2 md:-mx-6 md:-mb-6">
                        <a
                          href={`geo:${place.lat},${place.lng}`}
                          aria-label={`Directions to ${place.name}`}
                          className={buttonVariants({ variant: "outline" })}
                        >
                          <Navigation
                            className="size-3.5"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          <span>Directions</span>
                        </a>
                      </div>
                    ) : null}
                  </Card>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <div
        className={cn(
          "absolute top-0 left-0 z-[25] hidden h-dvh w-2 cursor-col-resize touch-none md:block",
          "before:absolute before:inset-y-0 before:left-1/2 before:w-px before:-translate-x-1/2 before:bg-border",
          "hover:before:w-0.5 hover:before:bg-primary focus-visible:before:w-0.5 focus-visible:before:bg-primary",
          "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground",
          isDrawerOpen
            ? "pointer-events-auto opacity-100 [transform:translateX(calc(var(--panel-width,460px)_-_4px))]"
            : "pointer-events-none opacity-0 [transform:translateX(-4px)]",
          isResizing
            ? "before:w-0.5 before:bg-primary transition-none"
            : RESIZER_TRANSITION,
          "motion-reduce:transition-none",
        )}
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

      <section
        className="absolute inset-0 z-[1] h-full w-full"
        aria-label="Guide map"
      >
        <Button
          type="button"
          variant="outline"
          className="absolute top-4 left-4 z-10 gap-2"
          aria-controls="guide-places-panel"
          aria-expanded={isDrawerOpen}
          aria-hidden={isDrawerOpen}
          tabIndex={isDrawerOpen ? -1 : 0}
          onClick={() => setIsDrawerOpen(true)}
        >
          <List size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>Places</span>
          {places.length > 0 ? (
            <Badge
              variant="secondary"
              className="inline-flex h-auto min-w-[18px] items-center justify-center rounded-sm px-1 py-0.5 text-[13px] leading-[1.4] font-normal tracking-normal normal-case"
            >
              {places.length}
            </Badge>
          ) : null}
        </Button>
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
        className={cn(
          "absolute inset-0 z-[15] m-0 block cursor-pointer border-0 bg-[rgba(42,37,33,0.22)] p-0 md:hidden",
          isDrawerOpen
            ? cn("pointer-events-auto visible opacity-100", BACKDROP_TRANSITION_OPEN)
            : cn(
                "pointer-events-none invisible opacity-0",
                BACKDROP_TRANSITION_CLOSED,
              ),
          "motion-reduce:transition-none",
        )}
        aria-label="Close places drawer"
        aria-hidden={!isDrawerOpen}
        tabIndex={isDrawerOpen ? 0 : -1}
        onClick={() => setIsDrawerOpen(false)}
      />
    </main>
  );
}

export default GuideViewer;
