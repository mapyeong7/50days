import { useCallback, useEffect, useRef, useState } from "react";
import type {
  PointerEvent as ReactPointerEvent,
  WheelEvent as ReactWheelEvent,
} from "react";

type ChartWindow = {
  start: number;
  end: number;
};

type Point = {
  x: number;
  y: number;
};

type DragState = {
  end: number;
  height: number;
  pointerId: number;
  start: number;
  startX: number;
  startY: number;
  startedAt: number;
  width: number;
};

type PinchState = {
  centerRatio: number;
  distance: number;
  end: number;
  start: number;
};

function clampWindow(start: number, end: number, maxIndex: number) {
  const minWindow = Math.min(5, maxIndex + 1);
  let nextStart = Math.max(0, Math.min(start, maxIndex));
  let nextEnd = Math.max(0, Math.min(end, maxIndex));

  if (nextEnd < nextStart) {
    [nextStart, nextEnd] = [nextEnd, nextStart];
  }

  if (nextEnd - nextStart + 1 < minWindow) {
    const center = Math.round((nextStart + nextEnd) / 2);
    nextStart = center - Math.floor(minWindow / 2);
    nextEnd = nextStart + minWindow - 1;
  }

  if (nextStart < 0) {
    nextEnd -= nextStart;
    nextStart = 0;
  }

  if (nextEnd > maxIndex) {
    const overflow = nextEnd - maxIndex;
    nextStart = Math.max(0, nextStart - overflow);
    nextEnd = maxIndex;
  }

  return { start: nextStart, end: nextEnd };
}

function clampRatio(value: number) {
  return Math.min(1, Math.max(0, value));
}

function getDistance(points: Point[]) {
  if (points.length < 2) {
    return null;
  }

  const [first, second] = points;
  return Math.hypot(first.x - second.x, first.y - second.y);
}

function getCenterRatio(points: Point[], rect: DOMRect) {
  if (points.length === 0 || rect.width <= 0) {
    return 0.5;
  }

  const centerX = points.reduce((sum, point) => sum + point.x, 0) / points.length;
  return clampRatio((centerX - rect.left) / rect.width);
}

export function useChartViewport(itemCount: number, resetKey: string | number) {
  const maxIndex = Math.max(0, itemCount - 1);
  const [windowRange, setWindowRange] = useState<ChartWindow>({
    start: 0,
    end: maxIndex,
  });
  const pointersRef = useRef(new Map<number, Point>());
  const pinchRef = useRef<PinchState | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);

  useEffect(() => {
    setWindowRange({ start: 0, end: Math.max(0, itemCount - 1) });
    pointersRef.current.clear();
    pinchRef.current = null;
    dragRef.current = null;
    lastTapRef.current = null;
  }, [itemCount, resetKey]);

  const resetWindow = useCallback(() => {
    setWindowRange({ start: 0, end: maxIndex });
  }, [maxIndex]);

  const applyZoom = useCallback(
    (scale: number, centerRatio = 0.5, baseWindow?: ChartWindow) => {
      if (itemCount <= 1) {
        return;
      }

      const anchorRatio = clampRatio(centerRatio);

      setWindowRange((current) => {
        const source = baseWindow ?? current;
        const currentSize = source.end - source.start + 1;
        const nextSize = Math.max(5, Math.min(itemCount, Math.round(currentSize * scale)));
        const center = source.start + (currentSize - 1) * anchorRatio;
        const nextStart = Math.round(center - (nextSize - 1) * anchorRatio);
        const nextEnd = nextStart + nextSize - 1;

        return clampWindow(nextStart, nextEnd, maxIndex);
      });
    },
    [itemCount, maxIndex],
  );

  const panFromDrag = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>, drag: DragState) => {
      if (drag.width <= 0) {
        return;
      }

      const windowSize = drag.end - drag.start + 1;
      const deltaX = event.clientX - drag.startX;
      const shift = Math.round((-deltaX / drag.width) * windowSize);

      if (shift === 0) {
        return;
      }

      setWindowRange(clampWindow(drag.start + shift, drag.end + shift, maxIndex));
    },
    [maxIndex],
  );

  const handlePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const rect = event.currentTarget.getBoundingClientRect();
      pointersRef.current.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
      });
      event.currentTarget.setPointerCapture(event.pointerId);

      if (pointersRef.current.size === 1) {
        dragRef.current = {
          ...windowRange,
          height: rect.height,
          pointerId: event.pointerId,
          startX: event.clientX,
          startY: event.clientY,
          startedAt: Date.now(),
          width: rect.width,
        };
      }

      if (pointersRef.current.size === 2) {
        const points = Array.from(pointersRef.current.values());
        const distance = getDistance(points);
        if (distance) {
          pinchRef.current = {
            ...windowRange,
            centerRatio: getCenterRatio(points, rect),
            distance,
          };
          dragRef.current = null;
        }
      }
    },
    [windowRange],
  );

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (!pointersRef.current.has(event.pointerId)) {
        return;
      }

      pointersRef.current.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
      });

      if (pointersRef.current.size >= 2) {
        const pinch = pinchRef.current;
        const distance = getDistance(Array.from(pointersRef.current.values()));
        if (!pinch || !distance || distance <= 0) {
          return;
        }

        event.preventDefault();
        applyZoom(pinch.distance / distance, pinch.centerRatio, pinch);
        return;
      }

      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) {
        return;
      }

      const moved =
        Math.abs(event.clientX - drag.startX) > 3 ||
        Math.abs(event.clientY - drag.startY) > 3;
      if (!moved) {
        return;
      }

      event.preventDefault();
      panFromDrag(event, drag);
    },
    [applyZoom, panFromDrag],
  );

  const finishPointer = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      const wasSinglePointerTap =
        drag?.pointerId === event.pointerId &&
        Date.now() - drag.startedAt < 320 &&
        Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 8;

      if (wasSinglePointerTap) {
        const lastTap = lastTapRef.current;
        const now = Date.now();
        const isDoubleTap =
          lastTap !== null &&
          now - lastTap.time < 320 &&
          Math.hypot(event.clientX - lastTap.x, event.clientY - lastTap.y) < 36;

        if (isDoubleTap) {
          resetWindow();
          lastTapRef.current = null;
        } else {
          lastTapRef.current = { time: now, x: event.clientX, y: event.clientY };
        }
      }

      pointersRef.current.delete(event.pointerId);

      if (dragRef.current?.pointerId === event.pointerId) {
        dragRef.current = null;
      }

      if (pointersRef.current.size < 2) {
        pinchRef.current = null;
      }
    },
    [resetWindow],
  );

  const handlePointerCancel = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(event.pointerId);
    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null;
    }
    if (pointersRef.current.size < 2) {
      pinchRef.current = null;
    }
  }, []);

  const handleWheel = useCallback(
    (event: ReactWheelEvent<HTMLDivElement>) => {
      event.preventDefault();
      const rect = event.currentTarget.getBoundingClientRect();
      const centerRatio = rect.width > 0 ? (event.clientX - rect.left) / rect.width : 0.5;
      applyZoom(event.deltaY > 0 ? 1.18 : 0.82, centerRatio);
    },
    [applyZoom],
  );

  return {
    interactionHandlers: {
      onDoubleClick: resetWindow,
      onPointerCancel: handlePointerCancel,
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: finishPointer,
      onWheel: handleWheel,
    },
    resetWindow,
    windowRange,
  };
}
