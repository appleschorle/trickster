type Plural = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };

export const en = {
  "count.cards": { one: "{count} card", other: "{count} cards" },
  "count.tricks": { one: "{count} trick", other: "{count} tricks" },
} satisfies Record<string, string | Plural>;

export type Key = keyof typeof en;

export type Dictionary = {
  [K in Key]: (typeof en)[K] extends string ? string : Plural;
};
