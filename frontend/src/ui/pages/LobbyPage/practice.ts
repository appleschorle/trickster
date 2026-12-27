import type { TableRequest } from "../../../game/connection";
import { t } from "../../../i18n";

export function practiceRequest(
  name: string,
  seats: number,
  noMatchingBids: boolean,
): TableRequest {
  return {
    mode: "create",
    practice: true,
    playerName: name || t("lobby.defaultName"),
    seats,
    noMatchingBids,
  };
}
