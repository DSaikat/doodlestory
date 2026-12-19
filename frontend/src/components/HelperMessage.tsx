import { messages } from "../content/messages";

type Props = { lines: string[]; waiting: boolean };

export function HelperMessage({ lines, waiting }: Props) {
  if (lines.length === 0) return null;
  return (
    <div className="helper">
      {waiting && <WaitingIcon />}
      <div>
        {lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    </div>
  );
}

function WaitingIcon() {
  return (
    <svg className="waiting-icon" viewBox="0 0 24 24" aria-label={messages.draw.first} role="img">
      <circle cx="12" cy="12" r="10" fill="#FFC83D" />
    </svg>
  );
}
