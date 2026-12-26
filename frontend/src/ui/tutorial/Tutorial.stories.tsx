import { Tutorial } from "./Tutorial";

const story = (initialChapter: number) => () => (
  <Tutorial initialChapter={initialChapter} onClose={() => {}} />
);

export const Goal = story(0);
export const Terms = story(1);
export const Bidding = story(2);
export const PlayingATrick = story(3);
export const Scoring = story(4);
export const SecondRound = story(5);
export const MoreRules = story(6);
export const FinalScores = story(7);
