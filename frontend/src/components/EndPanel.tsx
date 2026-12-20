import { messages } from "../content/messages";

type Props = { onStartNew: () => void };

export function EndPanel({ onStartNew }: Props) {
  return (
    <button className="primary glow-sweep" type="button" onClick={onStartNew}>
      {messages.controls.startNew}
    </button>
  );
}
