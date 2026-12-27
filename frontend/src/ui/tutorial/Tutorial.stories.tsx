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
export const ChooseTrump = story(5);
export const Bid = story(6);
export const FollowSuit = story(7);
export const Scoring = story(12);
export const Completion = story(12, "en", true);
export const GermanFollowSuit = story(7, "de");
export const LithuanianCompletion = story(12, "lt", true);
