import type { ReactNode } from "react";

export function Toolbar({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="toolbar" role="group" aria-label={label}>
      {children}
    </div>
  );
}

export function ToolbarButton({
  label,
  onClick,
  pressed,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  pressed?: boolean;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={danger ? "toolbar-button is-danger" : "toolbar-button"}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
