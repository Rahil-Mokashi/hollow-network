import { useId, useState } from "react";
import type { ReactNode } from "react";
import { AudioToggle } from "./AudioToggle";
import { QualityToggle } from "./QualityToggle";

interface ShellProps {
  left?: ReactNode;
  right?: ReactNode;
  /** A result or dialog. On narrow screens it takes the place of the side panels. */
  center?: ReactNode;
  bottom?: ReactNode;
}

/** The one layout every screen uses, so panels cannot land on top of each other. */
export function Shell({ left, right, center, bottom }: ShellProps) {
  return (
    <div className={"ui-layer" + (center ? " has-center" : "")}>
      <div className="col-left">{left}</div>
      <div className="col-center">{center}</div>
      <div className="col-right">{right}</div>
      <div className="row-bottom">{bottom}</div>
      <div className="panel system-bar">
        <QualityToggle />
        <AudioToggle />
      </div>
    </div>
  );
}

interface PanelProps {
  title: ReactNode;
  className?: string;
  children: ReactNode;
  /** Start closed on narrow screens, where the panel would cover the cave. */
  tuckAway?: boolean;
}

/** A side panel with a heading that opens and closes it. */
export function Panel({ title, className = "", children, tuckAway = true }: PanelProps) {
  const [open, setOpen] = useState(() => !tuckAway || !window.matchMedia("(max-width: 820px)").matches);
  const bodyId = useId();
  return (
    <section className={`panel side-panel ${open ? "" : "side-panel-closed"} ${className}`}>
      <h2 className="panel-heading">
        <button className="panel-label" aria-expanded={open} aria-controls={bodyId} onClick={() => setOpen(!open)}>
          <span>{title}</span>
          <span aria-hidden="true">{open ? "−" : "+"}</span>
        </button>
      </h2>
      <div id={bodyId} className="panel-body" hidden={!open}>
        {children}
      </div>
    </section>
  );
}
