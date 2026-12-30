import { useEffect, useState } from "react";
import { useGameStore } from "../game/store";
import { announce } from "../game/announce";

/** Says in words, for screen readers, what the canvas shows. */
export function LiveRegion() {
  const [text, setText] = useState("");
  useEffect(() => {
    setText(announce(null, useGameStore.getState()) ?? "");
    return useGameStore.subscribe((now, before) => {
      const next = announce(before, now);
      if (next) setText(next);
    });
  }, []);
  return (
    <div className="visually-hidden" role="status" aria-live="polite">
      {text}
    </div>
  );
}
