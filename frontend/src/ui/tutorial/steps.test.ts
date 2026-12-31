import { expect, it } from "vitest";
import { LOCALES } from "../../i18n";
import { STEPS, stepText } from "./steps";

it("renders every step fully in every language", () => {
  for (const lang of LOCALES)
    for (const step of STEPS) {
      const { text, nudge } = stepText(step, lang);
      expect(`${text} ${nudge ?? ""}`).not.toMatch(/[{}]/);
      expect(text).not.toBe("");
      expect(!!nudge).toBe(!!step.nudge);
    }
});

it("nudges every step where a wrong action can be taken", () => {
  const waiting = STEPS.filter((step) => step.expect && !step.after.length);
  expect(waiting.every((step) => step.nudge)).toBe(true);
});

it("translates every step instead of reusing English", () => {
  for (const lang of LOCALES.filter((lang) => lang !== "en"))
    STEPS.forEach((step, index) =>
      expect([index, stepText(step, lang).text]).not.toEqual([
        index,
        stepText(step, "en").text,
      ]),
    );
});

it("names cards the way each language writes them", () => {
  const follow = STEPS.find((step) => step.nudge === "tutorial.nudge.follow")!;
  expect(stepText(follow, "en").nudge).toBe("Follow suit: play 4 of Hearts.");
  expect(stepText(follow, "de").nudge).toContain("Herz 4");
  expect(stepText(follow, "lt").nudge).toContain("Širdys 4");
});

it("keeps every step to two sentences at most", () => {
  for (const lang of LOCALES)
    for (const step of STEPS) {
      const { text } = stepText(step, lang);
      expect(
        text.split(/[.!?](?:\s|$)/).filter(Boolean).length,
        text,
      ).toBeLessThanOrEqual(2);
    }
});
