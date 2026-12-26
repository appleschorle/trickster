import { useLayoutEffect, useState, type ReactNode } from "react";
import { setLocale, useLocale, type Locale } from "../../i18n";
import { Tutorial } from "./Tutorial";

function InLocale({
  locale,
  children,
}: {
  locale: Locale;
  children: ReactNode;
}) {
  const [previous] = useState(useLocale());
  useLayoutEffect(() => {
    setLocale(locale);
    return () => setLocale(previous);
  }, [locale, previous]);
  return children;
}

const story =
  (initialStep: number, locale: Locale = "en", initialDone = false) =>
  () => (
    <InLocale locale={locale}>
      <Tutorial
        initialStep={initialStep}
        initialDone={initialDone}
        onClose={() => {}}
      />
    </InLocale>
  );

export const Goal = story(0);
export const ChooseTrump = story(6);
export const Bid = story(7);
export const BlockedCard = story(10);
export const Scoring = story(16);
export const Completion = story(17, "en", true);
export const GermanBlockedCard = story(10, "de");
export const LithuanianCompletion = story(17, "lt", true);
