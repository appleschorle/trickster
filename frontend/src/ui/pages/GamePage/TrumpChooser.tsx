import { SUITS, type Suit } from "../../../game/types";
import { SuitIcon } from "../../components/Icons";
import { t } from "../../../i18n";

export function TrumpChooser({
  onChooseTrump,
}: {
  onChooseTrump: (suit: Suit) => void;
}) {
  return (
    <div className="action-panel">
      <div className="action-text">
        <span className="card-title">{t("trump.flipped")}</span>
        <span className="muted small">{t("trump.dealerChoose")}</span>
      </div>
      <div className="suit-options">
        {SUITS.map((suit) => (
          <button
            key={suit}
            type="button"
            className="ghost-button"
            onClick={() => onChooseTrump(suit)}
          >
            <SuitIcon suit={suit} />
            {t(`suit.${suit}`)}
          </button>
        ))}
      </div>
    </div>
  );
}
