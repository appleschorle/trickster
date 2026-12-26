import { SiteFooter } from "../../components/SiteFooter";
import { ImprintPage, MusicCredits, PrivacyPage } from ".";

export const Privacy = () => <PrivacyPage onBack={() => {}} backLabel="Back" />;
export const Imprint = () => <ImprintPage onBack={() => {}} backLabel="Back" />;
export const Footer = () => <SiteFooter onOpen={() => {}} />;
export const Credits = () => <MusicCredits />;
