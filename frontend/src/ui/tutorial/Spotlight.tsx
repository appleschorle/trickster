import { useId, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  SPOTLIGHT,
  visibleBox,
  type Box,
  type Focus,
} from "./spotlightTargets";

const PAD = 4;
const FADE_MS = 180;
const REMEASURE_ON = [
  "scroll",
  "transitionrun",
  "transitionend",
  "animationstart",
  "animationend",
];

interface Hole {
  id: number;
  box: Box;
  outSince?: number;
}

const ids = new WeakMap<Element, number>();
let lastId = 0;

function idOf(target: Element): number {
  if (!ids.has(target)) ids.set(target, ++lastId);
  return ids.get(target)!;
}

function measure(overlay: Element, selectors: string): Hole[] {
  const stage = overlay.parentElement!;
  const origin = overlay.getBoundingClientRect();
  return [...stage.querySelectorAll(selectors)].flatMap((target) => {
    const clips: Box[] = [];
    for (let el = target.parentElement; el; el = el.parentElement) {
      if (getComputedStyle(el).overflow !== "visible")
        clips.push(el.getBoundingClientRect());
      if (el === stage) break;
    }
    const box = visibleBox(target.getBoundingClientRect(), clips);
    if (!box) return [];
    return {
      id: idOf(target),
      box: {
        left: box.left - origin.left - PAD,
        top: box.top - origin.top - PAD,
        right: box.right - origin.left + PAD,
        bottom: box.bottom - origin.top + PAD,
      },
    };
  });
}

function withLeaving(previous: Hole[], found: Hole[]): Hole[] {
  const now = performance.now();
  const leaving = previous
    .filter((hole) => !found.some(({ id }) => id === hole.id))
    .filter(({ outSince = now }) => now - outSince <= FADE_MS)
    .map((hole) => ({ ...hole, outSince: hole.outSince ?? now }));
  const next = [...found, ...leaving];
  return JSON.stringify(previous) === JSON.stringify(next) ? previous : next;
}

const isMoving = (stage: Element) =>
  stage
    .getAnimations({ subtree: true })
    .some(
      (animation) =>
        animation.playState === "running" &&
        animation.effect?.getComputedTiming().endTime !== Infinity,
    );

function Rects({
  holes,
  ...props
}: {
  holes: Hole[];
  fill: string;
  stroke?: string;
}) {
  return holes.map(({ id, box, outSince }) => (
    <rect
      key={id}
      className={`spotlight-hole${outSince === undefined ? "" : " is-out"}`}
      x={box.left}
      y={box.top}
      width={box.right - box.left}
      height={box.bottom - box.top}
      rx={12}
      {...props}
    />
  ));
}

export function Spotlight({ focus }: { focus?: Focus }) {
  const overlay = useRef<SVGSVGElement>(null);
  const [holes, setHoles] = useState<Hole[]>([]);
  const mask = useId();

  useLayoutEffect(() => {
    const element = overlay.current!;
    const stage = element.parentElement!;
    // The table's own language menu must never open underneath the shade.
    const selectors = [
      ...(focus ? SPOTLIGHT[focus] : []),
      ".language-options",
    ].join();
    const update = () => {
      const found = measure(element, selectors);
      setHoles((previous) => withLeaving(previous, found));
    };
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(follow);
    };
    // Rendering inside the frame keeps a hole on a target that is still moving.
    const follow = () => {
      flushSync(update);
      if (isMoving(stage)) schedule();
    };
    update();
    schedule();
    const resize = new ResizeObserver(schedule);
    resize.observe(stage);
    const mutation = new MutationObserver((records) => {
      if (records.some((record) => !element.contains(record.target)))
        schedule();
    });
    mutation.observe(stage, {
      subtree: true,
      childList: true,
      attributes: true,
      characterData: true,
    });
    for (const type of REMEASURE_ON)
      stage.addEventListener(type, schedule, true);
    document.fonts.addEventListener("loadingdone", schedule);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      mutation.disconnect();
      for (const type of REMEASURE_ON)
        stage.removeEventListener(type, schedule, true);
      document.fonts.removeEventListener("loadingdone", schedule);
    };
  }, [focus]);

  return (
    <svg ref={overlay} className="tutorial-spotlight" aria-hidden="true">
      <mask id={mask}>
        <rect width="100%" height="100%" fill="white" />
        <Rects holes={holes} fill="black" />
      </mask>
      <rect
        className="spotlight-shade"
        width="100%"
        height="100%"
        mask={`url(#${mask})`}
      />
      <Rects holes={holes} fill="none" stroke="var(--gold)" />
    </svg>
  );
}
