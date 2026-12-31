"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ImgHTMLAttributes,
} from "react";

export interface SignedImageProps
  extends Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> {
  photoId: string;
  src: string;
  expiresAt: number;
}

interface RefreshResponse {
  url: string;
  expiresAt: number;
}

const RETRY_DELAY_MS = 1500;
const MAX_ERROR_RETRIES = 4;
const PRELOAD_TIMEOUT_MS = 5000;

function isRefreshResponse(value: unknown): value is RefreshResponse {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.url === "string" &&
    candidate.url.length > 0 &&
    typeof candidate.expiresAt === "number" &&
    Number.isFinite(candidate.expiresAt)
  );
}

function preloadImage(url: string): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || typeof window.Image === "undefined") {
      resolve();
      return;
    }
    const image = new window.Image();
    let settled = false;
    const finish = () => {
      if (settled) {
        return;
      }
      settled = true;
      window.clearTimeout(timer);
      image.onload = null;
      image.onerror = null;
      resolve();
    };
    const timer = window.setTimeout(finish, PRELOAD_TIMEOUT_MS);
    image.onload = finish;
    image.onerror = finish;
    image.src = url;
  });
}

export function SignedImage({
  photoId,
  src,
  expiresAt,
  alt,
  onError,
  onLoad,
  ...rest
}: SignedImageProps) {
  const [source, setSource] = useState({ url: src, expiresAt });
  const [reloadToken, setReloadToken] = useState(0);
  const mountedRef = useRef(true);
  const inFlightRef = useRef<Promise<boolean> | null>(null);
  const failureCountRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setSource({ url: src, expiresAt });
  }, [src, expiresAt]);

  const refresh = useCallback(
    (preload: boolean): Promise<boolean> => {
      if (inFlightRef.current) {
        return inFlightRef.current;
      }

      const task = (async () => {
        try {
          const response = await fetch(
            `/api/photos/${encodeURIComponent(photoId)}/url`,
            { cache: "no-store" },
          );
          if (!response.ok) {
            return false;
          }
          const data: unknown = await response.json();
          if (!isRefreshResponse(data) || !mountedRef.current) {
            return false;
          }
          if (preload) {
            await preloadImage(data.url);
            if (!mountedRef.current) {
              return false;
            }
          }
          setSource({ url: data.url, expiresAt: data.expiresAt });
          setReloadToken((token) => token + 1);
          return true;
        } catch {
          return false;
        } finally {
          inFlightRef.current = null;
        }
      })();

      inFlightRef.current = task;
      return task;
    },
    [photoId],
  );

  // Refresh proactively before the signed link expires, and retry quietly if
  // the refresh request itself fails.
  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;

    const run = async () => {
      const refreshed = await refresh(true);
      if (!cancelled && !refreshed) {
        timer = window.setTimeout(run, RETRY_DELAY_MS);
      }
    };

    const remaining = source.expiresAt - Date.now();
    const lead = Math.min(15_000, remaining * 0.25);
    const delay = remaining <= 0 ? 0 : Math.max(0, remaining - lead);
    timer = window.setTimeout(run, delay);

    return () => {
      cancelled = true;
      if (timer !== undefined) {
        window.clearTimeout(timer);
      }
    };
  }, [refresh, source.expiresAt, source.url]);

  const handleError: ImgHTMLAttributes<HTMLImageElement>["onError"] = (
    event,
  ) => {
    onError?.(event);
    if (failureCountRef.current >= MAX_ERROR_RETRIES) {
      return;
    }
    failureCountRef.current += 1;

    void refresh(false).then((refreshed) => {
      if (refreshed || !mountedRef.current) {
        return;
      }
      const retryDelay = RETRY_DELAY_MS * failureCountRef.current;
      window.setTimeout(() => {
        if (mountedRef.current) {
          setReloadToken((token) => token + 1);
        }
      }, retryDelay);
    });
  };

  const handleLoad: ImgHTMLAttributes<HTMLImageElement>["onLoad"] = (event) => {
    failureCountRef.current = 0;
    onLoad?.(event);
  };

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={`${source.url}-${reloadToken}`}
      src={source.url}
      alt={alt}
      onError={handleError}
      onLoad={handleLoad}
      {...rest}
    />
  );
}
