import type { CardType } from "../../../game/types";
import { t } from "../../../i18n";

export function cardLabel({ kind, rank }: CardType): string {
  if (kind === "Ace" || kind === "Joker") return t(`card.${kind}`);
  return t("card.ofSuit", { rank, suit: t(`suit.${kind}`) });
}
