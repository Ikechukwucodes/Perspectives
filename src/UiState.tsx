import type { ReactNode } from "react";
import { AlertCircle, LoaderCircle, Search } from "lucide-react";

type UiStateProps = {
  kind: "loading" | "error" | "empty";
  title: string;
  description?: string;
  action?: ReactNode;
};

export function UiState({ kind, title, description, action }: UiStateProps) {
  const Icon =
    kind === "loading" ? LoaderCircle : kind === "error" ? AlertCircle : Search;
  return (
    <section
      className={`ui-state ui-state--${kind}`}
      role={
        kind === "error" ? "alert" : kind === "loading" ? "status" : undefined
      }
    >
      <span className="ui-state-icon" aria-hidden="true">
        <Icon size={22} className={kind === "loading" ? "spin" : undefined} />
      </span>
      <h2>{title}</h2>
      {description && <p>{description}</p>}
      {action && <div className="ui-state-action">{action}</div>}
    </section>
  );
}
