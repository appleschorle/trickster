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
