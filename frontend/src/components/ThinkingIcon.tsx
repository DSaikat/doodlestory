import { messages } from "../content/messages";

/** A small spinning sparkle, shown while the app waits for the model. */
export function ThinkingIcon() {
  return (
    <svg className="thinking-icon" viewBox="0 0 24 24" role="img" aria-label={messages.think.icon}>
      <g stroke="#5b3fa8" strokeWidth="2.6" strokeLinecap="round">
        <line x1="12" y1="3" x2="12" y2="21" />
        <line x1="3" y1="12" x2="21" y2="12" />
        <line x1="5.6" y1="5.6" x2="18.4" y2="18.4" />
        <line x1="18.4" y1="5.6" x2="5.6" y2="18.4" />
      </g>
      <circle cx="12" cy="12" r="2.6" fill="#ffc83d" />
    </svg>
  );
}
