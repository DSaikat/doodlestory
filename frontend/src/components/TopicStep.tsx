import { useState } from "react";
import { messages } from "../content/messages";
import { isValidTopic } from "../lib/validation";

type Props = { onSubmit: (topic: string) => void };

export function TopicStep({ onSubmit }: Props) {
  const [topic, setTopic] = useState("");
  const [showError, setShowError] = useState(false);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isValidTopic(topic)) {
      setShowError(true);
      return;
    }
    onSubmit(topic);
  }

  return (
    <form className="topic-form" onSubmit={handleSubmit} noValidate>
      <input
        className="text-input"
        aria-label={messages.topic.placeholder}
        placeholder={messages.topic.placeholder}
        value={topic}
        onChange={(event) => setTopic(event.target.value)}
        autoComplete="off"
        maxLength={120}
      />
      <button className="primary" type="submit">
        {messages.topic.submit}
      </button>
      {showError && <p className="error">{messages.topic.invalid}</p>}
    </form>
  );
}
