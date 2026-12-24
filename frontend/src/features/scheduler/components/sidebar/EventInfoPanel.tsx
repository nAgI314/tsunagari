import type { ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type Props = {
  title: string;
  organizerName: string;
  description: string;
  responseDeadline: string;
  onTitleChange: (value: string) => void;
  onOrganizerNameChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onResponseDeadlineChange: (value: string) => void;
  responseDeadlineInputRef?: ComponentProps<"input">["ref"];
};

export function EventInfoPanel({
  title,
  organizerName,
  description,
  responseDeadline,
  onTitleChange,
  onOrganizerNameChange,
  onDescriptionChange,
  onResponseDeadlineChange,
  responseDeadlineInputRef,
}: Props) {
  return (
    <section className="tsu-event-info-panel">
      <h2 className="tsu-section-heading">1. イベント情報</h2>
      <div className="tsu-event-info-fields">
        <label>
          タイトル
          <Input
            onChange={(event) => onTitleChange(event.target.value)}
            value={title}
            placeholder="イベントのタイトルを入力してください"
          />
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
          <Textarea
            onChange={(event) => onDescriptionChange(event.target.value)}
            value={description}
            placeholder="イベントの説明を入力してください"
          />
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
      </div>
    </section>
  );
}
