import { useState, useEffect } from "react";
import { CalendarDays } from "lucide-react";

function localDay() {
  const now = new Date();
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
}

export function useToday() {
  const [day, setDay] = useState(localDay);
  useEffect(() => {
    let timer: number;
    const refresh = () => {
      window.clearTimeout(timer);
      setDay(localDay());
      const midnight = new Date();
      midnight.setHours(24, 0, 0, 0);
      timer = window.setTimeout(
        refresh,
        Math.max(1, midnight.getTime() - Date.now()),
      );
    };
    refresh();
    window.addEventListener("focus", refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  return day;
}

export function DueDate({
  date,
  done,
  today,
  compact = false,
  list = false,
}: {
  date: string | null;
  done: boolean;
  today: number;
  compact?: boolean;
  list?: boolean;
}) {
  if (!date) return null;
  const days = (Date.parse(date) - today) / 86400000;
  const late = !done && days < 0;
  const soon = !done && days >= 0 && days <= 3;
  const label = late
    ? "기한 초과"
    : soon || (list && !done)
      ? days === 0
        ? "오늘 마감"
        : "마감 D-" + days
      : "마감";
  return (
    <time
      dateTime={date}
      className={
        "deadline " +
        (list ? "flex-wrap justify-end text-right " : "") +
        (late ? "late" : soon ? "soon" : "muted")
      }
    >
      <CalendarDays size={14} />
      {label}
      {!compact && (
        <span className={list ? "block" : ""}>
          {list ? "" : " · "}
          {date}
        </span>
      )}
    </time>
  );
}
