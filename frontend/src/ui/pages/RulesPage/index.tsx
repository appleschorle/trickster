import { ACE_RANK, JOKER_RANK, type CardType } from "../../../game/types";
import {
  AllSuitsIcon,
  BackIcon,
  BlockedBadge,
  CrownIcon,
  SuitIcon,
} from "../../components/Icons";
import { CardFace } from "../../components/PlayingCard";
import { Brand, TopBar } from "../../components/TopBar";
import { t } from "../../../i18n";
import type { Key } from "../../../i18n/en";

const STEPS = ["deal", "trump", "bid", "play", "winner", "scoring"] as const;

const SYMBOLS: { card: CardType; name: Key }[] = [
  { card: { kind: "Clubs", rank: 7 }, name: "rules.clover" },
  { card: { kind: "Diamonds", rank: 7 }, name: "rules.diamond" },
  { card: { kind: "Hearts", rank: 7 }, name: "rules.heart" },
  { card: { kind: "Spades", rank: 7 }, name: "rules.spade" },
  { card: { kind: "Ace", rank: ACE_RANK }, name: "rules.ace" },
  { card: { kind: "Joker", rank: JOKER_RANK }, name: "rules.joker" },
];

export function RulesPage({
  onBack,
  backLabel,
}: {
  onBack: () => void;
  backLabel: string;
}) {
  return (
    <div className="screen">
      <TopBar
        start={
          <button type="button" className="ghost-button" onClick={onBack}>
            <BackIcon />
            {backLabel}
          </button>
        }
        center={<Brand title={t("rules.title").toUpperCase()} />}
      />

      <div className="rules-body">
        <section className="surface rules-card">
          <h1 className="section-title">{t("rules.howTo")}</h1>
          <ol className="steps">
            {STEPS.map((step, index) => (
              <li key={step}>
                <span className="step-number">{index + 1}</span>
                <span className="stack">
                  <span className="strong">{t(`rules.${step}.title`)}</span>
                  <span className="muted">{t(`rules.${step}.text`)}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>

        <section className="surface rules-card rules-symbols">
          <h2 className="section-title">{t("rules.symbols")}</h2>
          <span className="eyebrow">{t("rules.cards")}</span>
          <div className="symbol-grid">
            {SYMBOLS.map(({ card, name }) => (
              <span key={card.kind} className="symbol-item">
                <CardFace card={card} size="sm" corners={false} />
                <span className="small">{t(name)}</span>
              </span>
            ))}
          </div>
          <span className="muted small">{t("rules.suitsNote")}</span>

          <span className="eyebrow">{t("rules.onTable")}</span>
          <ul className="legend">
            <li>
              <span className="legend-icon">
                <span className="card-slot size-sm">
                  <SuitIcon suit="Hearts" size={22} />
                </span>
              </span>
              <span>
                <b>{t("rules.followLabel")}</b>
                {t("rules.followText")}
              </span>
            </li>
            <li>
              <span className="legend-icon">
                <span className="win-marker">
                  <CrownIcon size={17} filled />
                </span>
              </span>
              <span>
                <b>{t("rules.winningLabel")}</b>
                {t("rules.winningText")}
              </span>
            </li>
            <li>
              <span className="legend-icon">
                <span className="trump-swatch">
                  <AllSuitsIcon />
                </span>
              </span>
              <span>
                <b>{t("rules.trumpLabel")}</b>
                {t("rules.trumpText")}
              </span>
            </li>
            <li>
              <span className="legend-icon">
                <span className="hand-card is-blocked is-sample">
                  <span className="card-slot size-xs" />
                  <BlockedBadge />
                </span>
              </span>
              <span>
                <b>{t("rules.blockedLabel")}</b>
                {t("rules.blockedText")}
              </span>
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}
