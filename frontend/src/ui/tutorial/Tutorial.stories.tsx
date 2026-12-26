import { Tutorial } from "./Tutorial";

const story = (initialStep: number) => () => (
  <Tutorial initialStep={initialStep} onClose={() => {}} />
);

export const YourHand = story(0);
export const Trump = story(1);
export const Bidding = story(2);
export const LedSuit = story(3);
export const FollowSuit = story(4);
export const HighestOfLedSuitWins = story(5);
export const TrumpBeatsLedSuit = story(6);
export const AcesAndJokers = story(7);
export const Scoring = story(8);
