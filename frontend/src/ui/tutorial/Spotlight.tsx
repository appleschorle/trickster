import { useId, useLayoutEffect, useRef, useState } from "react";
import {
  SPOTLIGHT,
  visibleBox,
  type Box,
  type Focus,
} from "./spotlightTargets";

const PAD = 4;
const REMEASURE_ON = ["scroll", "transitionend", "animationend"];

function measure(overlay: Element, selectors: string): Box[] {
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
      left: box.left - origin.left - PAD,
      top: box.top - origin.top - PAD,
      right: box.right - origin.left + PAD,
      bottom: box.bottom - origin.top + PAD,
    };
  });
}

function Hole({ box, ...props }: { box: Box; fill: string; stroke?: string }) {
  return (
    <rect
      x={box.left}
      y={box.top}
      width={box.right - box.left}
      height={box.bottom - box.top}
      rx={12}
      {...props}
    />
  );
}

export function Spotlight({ focus }: { focus?: Focus }) {
  const overlay = useRef<SVGSVGElement>(null);
  const [boxes, setBoxes] = useState<Box[]>([]);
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
      const next = measure(element, selectors);
      setBoxes((previous) =>
        JSON.stringify(previous) === JSON.stringify(next) ? previous : next,
      );
    };
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    update();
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
        {boxes.map((box, index) => (
          <Hole key={index} box={box} fill="black" />
        ))}
      </mask>
      <rect
        className="spotlight-shade"
        width="100%"
        height="100%"
        mask={`url(#${mask})`}
      />
      {boxes.map((box, index) => (
        <Hole key={index} box={box} fill="none" stroke="var(--gold)" />
      ))}
    </svg>
  );
}
