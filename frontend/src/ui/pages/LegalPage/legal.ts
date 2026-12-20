export const OPERATOR = {
  name: "Eugene Park",
  email: "trickster@appleschorle.dev",
};

export const SITE_URL = "trickster.appleschorle.dev";

export const SOURCE_URL = "https://github.com/appleschorle/trickster";

export const PRIVACY_LAST_UPDATED = "06 December 2026";

export const LEGAL_PLACEHOLDERS_LEFT = [
  ...Object.values(OPERATOR),
  SITE_URL,
  SOURCE_URL,
].some((value) => value.startsWith("["));

export const SOURCE_URL_SET = !SOURCE_URL.startsWith("[");
