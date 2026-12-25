import { SOURCE_URL, SOURCE_URL_SET } from "../../pages/LegalPage/legal";
import type { Overlay } from "../../overlay";

const VERSION = import.meta.env.VITE_VERSION || "dev";

export function SiteFooter({ onOpen }: { onOpen: (overlay: Overlay) => void }) {
  const link = (overlay: Overlay, label: string) => (
    <a
      href={`#${overlay}`}
      onClick={(event) => {
        event.preventDefault();
        onOpen(overlay);
      }}
    >
      {label}
    </a>
  );

  return (
    <footer className="site-footer">
      {link("privacy", "Privacy")}
      <span aria-hidden="true">·</span>
      {link("imprint", "Imprint")}
      {SOURCE_URL_SET && (
        <>
          <span aria-hidden="true">·</span>
          <a href={SOURCE_URL} target="_blank" rel="noopener noreferrer">
            Source code
          </a>
        </>
      )}
      <span aria-hidden="true">·</span>
      <span className="app-version" title="Version running on this server">
        {VERSION}
      </span>
    </footer>
  );
}
