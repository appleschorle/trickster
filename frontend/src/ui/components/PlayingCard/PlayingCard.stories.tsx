import { useEffect, type ReactNode } from "react";
import { ACE_RANK, JOKER_RANK, SUITS, type Card } from "../../../game/types";
import { ace, joker, suited } from "../../../testing/fixtures";
import { CardBack, CardFace, type CardSize } from ".";
import { cardLabel } from "./cardLabel";

const SIZES: CardSize[] = ["sm", "md", "lg"];
const RANKS = Array.from({ length: 13 }, (_, index) => index + 1);

const SAMPLE: Card[] = [
  suited("Hearts", 13),
  suited("Diamonds", 7),
  suited("Clubs", 10),
  suited("Spades", 1),
  ace(0),
  joker(2),
];

function Row({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        flexWrap: "wrap",
        padding: 12,
      }}
    >
      {label && (
        <span className="muted" style={{ width: 80 }}>
          {label}
        </span>
      )}
      {children}
    </div>
  );
}

export const Sizes = () => (
  <>
    {SIZES.map((size) => (
      <Row key={size} label={size}>
        {SAMPLE.map((card) => (
          <CardFace
            key={card.id}
            card={card}
            size={size}
            label={cardLabel(card)}
          />
        ))}
        <CardBack size={size} />
      </Row>
    ))}
  </>
);

export const FullSuits = () => (
  <>
    {SUITS.map((suit) => (
      <Row key={suit} label={suit}>
        {RANKS.map((rank) => (
          <CardFace
            key={rank}
            card={suited(suit, rank)}
            size="sm"
            label={cardLabel(suited(suit, rank))}
          />
        ))}
      </Row>
    ))}
  </>
);

export const Aces = () => (
  <Row>
    {[0, 1, 2, 3].map((n) => (
      <CardFace key={n} card={ace(n)} label={cardLabel(ace(n))} />
    ))}
  </Row>
);

export const Jokers = () => (
  <Row>
    {[0, 1, 2, 3].map((n) => (
      <CardFace key={n} card={joker(n)} label={cardLabel(joker(n))} />
    ))}
  </Row>
);

export const UntintedSpecials = () => (
  <Row>
    <CardFace card={{ kind: "Ace", rank: ACE_RANK }} />
    <CardFace card={{ kind: "Joker", rank: JOKER_RANK }} />
  </Row>
);

export const WithoutCorners = () => (
  <Row>
    {SAMPLE.map((card) => (
      <CardFace key={card.id} card={card} corners={false} />
    ))}
  </Row>
);

export const Backs = () => (
  <Row>
    {SIZES.map((size) => (
      <CardBack key={size} size={size} label="Face-down card" />
    ))}
  </Row>
);

function ChristmasCards({ theme }: { theme: "light" | "dark" }) {
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.skin = "christmas";
    root.dataset.theme = theme;
    return () => {
      root.dataset.skin = "classic";
    };
  }, [theme]);
  return (
    <Row>
      {SIZES.map((size) => (
        <CardBack key={size} size={size} label="Face-down card" />
      ))}
      {SAMPLE.map((card) => (
        <CardFace key={card.id} card={card} label={cardLabel(card)} />
      ))}
    </Row>
  );
}
export const ChristmasLight = () => <ChristmasCards theme="light" />;
export const ChristmasDark = () => <ChristmasCards theme="dark" />;

type PlaygroundArgs = {
  kind: Card["kind"];
  rank: number;
  variant: number;
  size: CardSize;
  corners: boolean;
};

export const Playground = ({
  kind,
  rank,
  variant,
  size,
  corners,
}: PlaygroundArgs) => {
  const card: Card =
    kind === "Ace"
      ? ace(variant)
      : kind === "Joker"
        ? joker(variant)
        : suited(kind, rank);
  return (
    <Row>
      <CardFace
        card={card}
        size={size}
        corners={corners}
        label={cardLabel(card)}
      />
    </Row>
  );
};
Playground.args = { rank: 7, variant: 0, corners: true };
Playground.argTypes = {
  kind: {
    options: [...SUITS, "Ace", "Joker"],
    control: { type: "select" },
    defaultValue: "Hearts",
  },
  size: { options: SIZES, control: { type: "radio" }, defaultValue: "lg" },
  rank: { control: { type: "range", min: 1, max: 13, step: 1 } },
  variant: { control: { type: "range", min: 0, max: 3, step: 1 } },
};
