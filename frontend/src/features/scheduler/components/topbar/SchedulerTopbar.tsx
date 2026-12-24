import type { ViewMode } from "../../model/types";
import { ViewModeToggle } from "./ViewModeToggle";

type Props = {
  viewMode: ViewMode;
  isLoggedIn: boolean;
  onViewModeChange: (next: ViewMode) => void;
  onToggleLogin: () => void;
};

export function SchedulerTopbar({
  viewMode,
  isLoggedIn,
  onViewModeChange,
  onToggleLogin,
}: Props) {
  return (
    <header className="tsu-topbar">
      <div className="tsu-brand">
        <span className="tsu-brand-name">Tsunagari</span>
        <span className="tsu-gcal-pill">作成ページ</span>
      </div>
      <div className="tsu-top-controls">
        <ViewModeToggle value={viewMode} onChange={onViewModeChange} />
        <button className="tsu-login" onClick={onToggleLogin} type="button">
          {isLoggedIn ? "Googleでログイン済み" : "Googleでログイン"}
        </button>
      </div>
    </header>
  );
}
