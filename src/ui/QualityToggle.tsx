import { useQualityStore, isLow } from "../game/qualityStore";
import type { QualitySetting } from "../game/qualityStore";

const OPTIONS: { value: QualitySetting; label: string }[] = [
  { value: "auto", label: "Auto" },
  { value: "low", label: "Low" },
  { value: "high", label: "High" },
];

export function QualityToggle() {
  const setting = useQualityStore((s) => s.setting);
  const low = useQualityStore(isLow);
  const choose = useQualityStore((s) => s.choose);

  return (
    <label className="quality-toggle">
      <span>Graphics</span>
      <select value={setting} onChange={(e) => choose(e.target.value as QualitySetting)}>
        {OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
            {o.value === "auto" && setting === "auto" ? (low ? " (low)" : " (high)") : ""}
          </option>
        ))}
      </select>
    </label>
  );
}
