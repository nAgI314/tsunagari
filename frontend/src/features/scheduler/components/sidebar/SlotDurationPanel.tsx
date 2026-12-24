import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

type Props = {
  slotDurationMinutes: number;
  onSlotDurationChange: (minutes: number) => void;
};

export function SlotDurationPanel({ slotDurationMinutes, onSlotDurationChange }: Props) {
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const pickerRef = useRef<HTMLDivElement | null>(null);
  const durationOptions = useMemo(() => Array.from({ length: 72 }, (_, index) => (index + 1) * 5), []);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (!pickerRef.current) {
        return;
      }
      if (!pickerRef.current.contains(event.target as Node)) {
        setIsPickerOpen(false);
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  return (
    <section className="tsu-panel tsu-duration-panel">
      <label>
        候補の長さ
        <div className="tsu-duration-picker" ref={pickerRef}>
          <Button
            className="w-full justify-start"
            onClick={() => setIsPickerOpen((prev) => !prev)}
            type="button"
            variant="outline"
          >
            {slotDurationMinutes}分
          </Button>
          {isPickerOpen && (
            <div className="tsu-duration-popover" role="listbox" aria-label="候補の長さ選択">
              {durationOptions.map((minutes) => (
                <Button
                  key={minutes}
                  className={`tsu-duration-option ${minutes === slotDurationMinutes ? "active" : ""}`}
                  onClick={() => {
                    onSlotDurationChange(minutes);
                    setIsPickerOpen(false);
                  }}
                  type="button"
                  variant="ghost"
                >
                  {minutes}分
                </Button>
              ))}
            </div>
          )}
        </div>
      </label>
    </section>
  );
}
