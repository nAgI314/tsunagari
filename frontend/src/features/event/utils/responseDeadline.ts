const WEEKDAY_LABELS = ["日", "月", "火", "水", "木", "金", "土"];

const pad2 = (value: number): string => value.toString().padStart(2, "0");

export function formatResponseDeadline(responseDeadline?: string): string {
  if (!responseDeadline) {
    return "回答期限: 未設定";
  }

  const date = new Date(responseDeadline);
  const dateLabel = `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()}(${
    WEEKDAY_LABELS[date.getDay()]
  })`;
  const timeLabel = `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;

  return `回答期限: ${dateLabel} ${timeLabel}`;
}
