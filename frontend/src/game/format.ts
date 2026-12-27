import { t } from "../i18n";

export function signed(points: number): string {
  if (points > 0) return `+${points}`;
  if (points < 0) return `−${-points}`;
  return "0";
}

export function listNames(names: string[]): string {
  return names.length < 2
    ? names.join("")
    : t("list.last", {
        head: names.slice(0, -1).join(", "),
        last: names[names.length - 1],
      });
}

export function duration(ms: number): string {
  const total = Math.round(ms / 1000);
  const pad = (value: number) => String(value).padStart(2, "0");
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor(total / 60) % 60;
  const head = hours ? `${hours}:${pad(minutes)}` : String(minutes);
  return `${head}:${pad(total % 60)}`;
}
