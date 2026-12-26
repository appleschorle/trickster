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
import { openTutorial } from "../../tutorial/openState";

const STEPS: [string, string][] = [
  [
    "Deal",
    "In round 1 everyone gets one card, in round 2 two cards, and so on. The game ends with the round that uses up the deck, so the number of rounds is 60 divided by the number of players.",
  ],
  [
    "Trump",
    "The next card from the deck sets the trump suit. An Ace lets the dealer pick trump; a Joker means no trump. The last round has no trump.",
  ],
  [
    "Bid",
    "Look at your hand and say how many tricks you'll win this round — exactly. With the \"Bids can't match tricks\" table option, the last bidder may not make the total of all bids equal the number of tricks, so someone always misses.",
  ],
  [
    "Play tricks",
    "The first card played sets the suit. Everyone must follow that suit if they can. An Ace or Joker can always be played.",
  ],
  [
    "Who takes the trick",
    "The first Ace wins. Otherwise the highest trump wins, otherwise the highest card of the suit that was led. Jokers always lose, unless only Jokers were played.",
  ],
  [
    "Scoring",
    "Hit your bid exactly: 20 points plus 10 per trick. Miss it: lose 10 points for every trick you were off. Highest score after the last round wins.",
  ],
];

const SYMBOLS: { card: CardType; name: string }[] = [
  { card: { kind: "Clubs", rank: 7 }, name: "Clover" },
  { card: { kind: "Diamonds", rank: 7 }, name: "Diamond" },
  { card: { kind: "Hearts", rank: 7 }, name: "Heart" },
  { card: { kind: "Spades", rank: 7 }, name: "Spade" },
  { card: { kind: "Ace", rank: ACE_RANK }, name: "Ace" },
  { card: { kind: "Joker", rank: JOKER_RANK }, name: "Joker" },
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
        center={<Brand title="RULES" />}
        end={
          <button type="button" className="ghost-button" onClick={openTutorial}>
            Tutorial
          </button>
        }
      />

      <div className="rules-body">
        <section className="surface rules-card">
          <h1 className="section-title">How to play</h1>
          <ol className="steps">
            {STEPS.map(([title, text], index) => (
              <li key={title}>
                <span className="step-number">{index + 1}</span>
                <span className="stack">
                  <span className="strong">{title}</span>
                  <span className="muted">{text}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>

        <section className="surface rules-card rules-symbols">
          <h2 className="section-title">Symbols</h2>
          <span className="eyebrow">Cards</span>
          <div className="symbol-grid">
            {SYMBOLS.map(({ card, name }) => (
              <span key={card.kind} className="symbol-item">
                <CardFace card={card} size="sm" corners={false} />
                <span className="small">{name}</span>
              </span>
            ))}
          </div>
          <span className="muted small">
            Suits are numbered 1–13. The Ace always wins the trick; the Joker
            always loses it.
          </span>

          <span className="eyebrow">On the table</span>
          <ul className="legend">
            <li>
              <span className="legend-icon">
                <span className="card-slot size-sm">
                  <SuitIcon suit="Hearts" size={22} />
                </span>
              </span>
              <span>
                <b>Suit to follow</b> — once a trick has started, the empty card
                spots show the suit that was led, which everyone must follow if
                they can.
              </span>
            </li>
            <li>
              <span className="legend-icon">
                <span className="win-marker">
                  <CrownIcon size={17} filled />
                </span>
              </span>
              <span>
                <b>Winning</b> — this card takes the trick so far. It also gets
                a gold outline.
              </span>
            </li>
            <li>
              <span className="legend-icon">
                <span className="trump-swatch">
                  <AllSuitsIcon />
                </span>
              </span>
              <span>
                <b>Trump</b> — the trump card for the round, shown in full. Its
                suit beats every other suit.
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
                <b>Blocked card</b> — greyed out with a no-entry badge: you
                can't play it right now.
              </span>
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}
