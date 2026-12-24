import { useEffect, useMemo, useRef, useState } from "react";
import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type Props = {
  title: string;
  organizerName: string;
  description: string;
  responseDeadline: string;
  slotDurationMinutes: number;
  onTitleChange: (value: string) => void;
  onOrganizerNameChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onResponseDeadlineChange: (value: string) => void;
  onSlotDurationChange: (minutes: number) => void;
  responseDeadlineInputRef?: ComponentProps<"input">["ref"];
};

export function EventInfoPanel({
  title,
  organizerName,
  description,
  responseDeadline,
  slotDurationMinutes,
  onTitleChange,
  onOrganizerNameChange,
  onDescriptionChange,
  onResponseDeadlineChange,
  onSlotDurationChange,
  responseDeadlineInputRef,
}: Props) {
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
    <section className="tsu-panel">
      <h2>イベント情報</h2>
      <label>
        タイトル
        <Input onChange={(event) => onTitleChange(event.target.value)} value={title} placeholder="イベントのタイトルを入力してください" />
      </label>
      <label>
        主催者名
        <Input
          onChange={(event) => onOrganizerNameChange(event.target.value)}
          value={organizerName}
          placeholder="主催者名を入力してください"
        />
      </label>
      <label>
        説明
        <Textarea onChange={(event) => onDescriptionChange(event.target.value)} value={description} placeholder="イベントの説明を入力してください" />
      </label>
      <label>
        回答期限（任意）
        <Input
          ref={responseDeadlineInputRef}
          type="datetime-local"
          max="9999-12-31T23:59"
          onChange={(event) => onResponseDeadlineChange(event.target.value)}
          value={responseDeadline}
        />
      </label>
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
