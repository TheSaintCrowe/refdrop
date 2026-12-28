import { useCallback, useEffect, useRef, useState, type MutableRefObject } from "react";
import type { View } from "../api";
import { clamp, MAX_ZOOM, MIN_ZOOM, toWorld, zoomAt, type Point, type Size } from "../geometry";

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const START_VIEW: View = { x: 0, y: 0, z: 1 };

export function useCamera(latest: MutableRefObject<{ view: View }>, onMove: () => void) {
  const [view, setViewState] = useState<View>(START_VIEW);
  const frame = useRef(0);
  const zoomGoal = useRef<number | null>(null);
  const move = useCallback(
    (next: View) => {
      latest.current.view = next;
      setViewState(next);
      onMove();
    },
    [latest, onMove]
  );
  const stop = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    zoomGoal.current = null;
  }, []);
  useEffect(() => stop, [stop]);
  const animate = useCallback((step: (dt: number, t: number) => boolean) => {
    cancelAnimationFrame(frame.current);
    let last = performance.now();
    const start = last;
    const tick = (at: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (at - last) / 1000));
      last = at;
      frame.current = step(dt, Math.max(0, at - start) / 1000) ? requestAnimationFrame(tick) : 0;
    };
    frame.current = requestAnimationFrame(tick);
  }, []);

  const setView = useCallback(
    (next: View | ((v: View) => View)) => {
      stop();
      move(typeof next === "function" ? next(latest.current.view) : next);
    },
    [latest, move, stop]
  );

  const fly = useCallback(
    (to: View, size: Size) => {
      stop();
      if (prefersReducedMotion()) return move(to);
      const middle = { x: size.w / 2, y: size.h / 2 };
      const from = latest.current.view;
      const a = toWorld(middle, from);
      const b = toWorld(middle, to);
      animate((_, t) => {
        const p = 1 - (1 + 15 * t) * Math.exp(-15 * t);
        if (p > 0.9995) {
          move(to);
          return false;
        }
        const z = from.z * (to.z / from.z) ** p;
        const far = Math.abs(to.z / from.z - 1) < 0.01 ? 1 - p : (1 / z - 1 / to.z) / (1 / from.z - 1 / to.z);
        const c = { x: b.x + (a.x - b.x) * far, y: b.y + (a.y - b.y) * far };
        move({ z, x: middle.x - c.x * z, y: middle.y - c.y * z });
        return true;
      });
    },
    [latest, move, animate, stop]
  );

  const zoomSmoothly = useCallback(
    (at: Point, factor: number) => {
      const goal = clamp((zoomGoal.current ?? latest.current.view.z) * factor, MIN_ZOOM, MAX_ZOOM);
      zoomGoal.current = goal;
      if (prefersReducedMotion()) {
        move(zoomAt(latest.current.view, at, goal / latest.current.view.z));
        zoomGoal.current = null;
        return;
      }
      animate((dt) => {
        const v = latest.current.view;
        const left = goal / v.z;
        const done = Math.abs(Math.log(left)) < 0.002;
        move(zoomAt(v, at, done ? left : left ** (1 - Math.exp(-dt / 0.055))));
        if (done) zoomGoal.current = null;
        return !done;
      });
    },
    [latest, move, animate]
  );

  const glide = useCallback(
    (vx: number, vy: number) => {
      stop();
      if (prefersReducedMotion() || Math.hypot(vx, vy) < 90) return;
      animate((dt, t) => {
        const fade = Math.exp(-t / 0.22);
        const v = latest.current.view;
        move({ ...v, x: v.x + vx * fade * dt, y: v.y + vy * fade * dt });
        return Math.hypot(vx, vy) * fade > 12;
      });
    },
    [latest, move, animate, stop]
  );

  const resetView = useCallback(
    (next: View) => {
      stop();
      latest.current.view = next;
      setViewState(next);
    },
    [latest, stop]
  );

  return { view, setView, fly, zoomSmoothly, glide, stop, resetView };
}
