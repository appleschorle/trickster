import { Tutorial } from "./Tutorial";

const story = (initialStep: number) => () => (
  <Tutorial initialStep={initialStep} onClose={() => {}} />
);

export const Goal = story(0);
export const ChooseTrump = story(6);
export const Bid = story(7);
export const BlockedCard = story(10);
export const Scoring = story(16);
