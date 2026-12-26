import type { ReactNode } from "react";
import { BackIcon } from "../../components/Icons";
import { Brand, TopBar } from "../../components/TopBar";
import { ARTIST_SITES, TRACKS } from "../GamePage/sound/tracks";
import {
  LEGAL_PLACEHOLDERS_LEFT,
  OPERATOR,
  PRIVACY_LAST_UPDATED,
  SITE_URL,
} from "./legal";
import { t } from "../../../i18n";

interface LegalPageProps {
  onBack: () => void;
  backLabel: string;
}

function LegalLayout({
  title,
  heading,
  onBack,
  backLabel,
  children,
}: LegalPageProps & {
  title: string;
  heading: string;
  children: ReactNode;
}) {
  return (
    <div className="screen">
      <TopBar
        start={
          <button type="button" className="ghost-button" onClick={onBack}>
            <BackIcon />
            {backLabel}
          </button>
        }
        center={<Brand title={title.toUpperCase()} />}
      />
      <div className="legal-body">
        <article className="surface legal-card">
          {LEGAL_PLACEHOLDERS_LEFT && (
            <p className="error-text" role="alert">
              The operator details in src/ui/legal.ts have not been filled in
              yet.
            </p>
          )}
          <h1 className="section-title">{heading}</h1>
          <p className="muted small">{t("legal.englishOnly")}</p>
          <div lang="en">{children}</div>
        </article>
      </div>
    </div>
  );
}

function Contact() {
  return (
    <address>
      {OPERATOR.name}
      <br />
      Email: <a href={`mailto:${OPERATOR.email}`}>{OPERATOR.email}</a>
    </address>
  );
}

const CC_BY = "http://creativecommons.org/licenses/by/4.0/";

export function MusicCredits() {
  return (
    <>
      <h2>Music credits</h2>
      <ul>
        {TRACKS.map(({ title, artist }) => (
          <li key={title}>
            "{title}" {artist} (
            <a href={`https://${ARTIST_SITES[artist]}`}>
              {ARTIST_SITES[artist]}
            </a>
            ) Licensed under Creative Commons: By Attribution 4.0 License{" "}
            <a href={CC_BY}>{CC_BY}</a>
          </li>
        ))}
      </ul>
    </>
  );
}

export function ImprintPage(props: LegalPageProps) {
  return (
    <LegalLayout
      title={t("legal.imprint")}
      heading={t("legal.imprint")}
      {...props}
    >
      <p className="muted">Provider of this website</p>
      <Contact />
      <h2>Responsible for the content</h2>
      <p>{OPERATOR.name}, reachable by email as above.</p>
      <h2>Nature of this website</h2>
      <p>
        Trickster is a free, non-commercial hobby project. It shows no
        advertising and sells nothing.
      </p>
      <MusicCredits />
    </LegalLayout>
  );
}

export function PrivacyPage(props: LegalPageProps) {
  return (
    <LegalLayout
      title={t("legal.privacy")}
      heading={t("legal.privacyNotice")}
      {...props}
    >
      <p className="muted">Last updated: {PRIVACY_LAST_UPDATED}</p>

      <h2>In short</h2>
      <p>
        Trickster has no accounts, no tracking and no advertising. It processes
        only what it needs to run a game: your connection data, a session cookie
        and the name you type in, plus anonymous usage counts. Game data is kept
        in the server's memory and is gone when your table closes.
      </p>

      <h2>Who is responsible</h2>
      <p>The controller under the GDPR for {SITE_URL} is:</p>
      <Contact />

      <h2>What is processed, why, and for how long</h2>
      <h3>Connection data</h3>
      <p>
        When you open the site, your browser sends your IP address and technical
        details such as the browser type. The game server uses your IP address
        in memory for a few minutes to limit request rates and the number of
        connections, which protects the game against abuse. The web server keeps
        no access logs. If a request causes a technical error, the error log can
        contain your IP address; it is deleted after 14 days at most.
      </p>
      <p>
        Legal basis: Art. 6(1)(f) GDPR (our legitimate interest in running the
        site securely).
      </p>

      <h3>Usage statistics</h3>
      <p>
        To see how much the game is used, the server records when connections
        open and close and when tables and games are created, started and
        finished, with the table size, the number of bots and how long a game
        took. Sessions and tables appear only as short random IDs that change
        whenever the server restarts. No IP addresses, names, cards or bids are
        recorded. These records are deleted after 14 days.
      </p>
      <p>
        Legal basis: Art. 6(1)(f) GDPR (our legitimate interest in understanding
        and planning the service).
      </p>

      <h3>Session cookie</h3>
      <p>
        A cookie called <code>trickster_session</code> holds a random ID so the
        server can recognise your browser and return you to your table after a
        reload or a lost connection. It contains nothing else and expires after
        30 days. It is strictly necessary for the game to work, so no consent is
        required (§ 25(2) no. 2 TDDDG).
      </p>

      <h3>Player name and game data</h3>
      <p>
        The name you enter is shown to the other players at your table, together
        with your bids, cards played and score. This data exists only in the
        server's memory while the table exists, and is deleted when the table
        closes or the server restarts. Please don't use your full real name if
        you'd rather not share it with the other players.
      </p>
      <p>
        Legal basis: Art. 6(1)(b) GDPR (providing the game you asked to play).
      </p>

      <h3>Theme setting</h3>
      <p>
        If you switch between light and dark mode, the choice is saved in your
        browser's local storage. It never leaves your device.
      </p>

      <h2>Service providers</h2>
      <p>
        These providers process data on our behalf, under data processing
        agreements (Art. 28 GDPR):
      </p>
      <ul>
        <li>
          <b>netcup GmbH</b>, Karlsruhe, Germany: hosts the server in a data
          centre in Germany.
        </li>
        <li>
          <b>Cloudflare, Inc.</b>, San Francisco, USA: delivers the site and
          protects it against attacks. All traffic passes through Cloudflare,
          including your IP address. Cloudflare is certified under the EU-US
          Data Privacy Framework, and transfers to the USA rely on that
          certification (Art. 45 GDPR).
        </li>
      </ul>
      <p>
        Fonts and all other files are served from this site. Your browser does
        not contact any other third party.
      </p>

      <h2>Your rights</h2>
      <p>
        You have the right to access, rectification, erasure, restriction of
        processing and data portability (Art. 15–20 GDPR), and the right to
        object to processing based on legitimate interests (Art. 21 GDPR). To
        use them, email us at the address above. Because the game stores nothing
        permanently, there is usually nothing left to hand over or delete once
        your table has closed.
      </p>
      <p>
        You can also complain to a data protection supervisory authority, in
        particular the one where you live or the one responsible for us.
      </p>
    </LegalLayout>
  );
}
