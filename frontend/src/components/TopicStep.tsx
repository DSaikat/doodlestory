import { useState } from "react";
import { messages } from "../content/messages";
import { checkSafety } from "../lib/safety";
import { isValidTopic } from "../lib/validation";
import { SafetyNotice, type Notice } from "./SafetyNotice";

type Props = { onSubmit: (topic: string) => void };

export function TopicStep({ onSubmit }: Props) {
  const [topic, setTopic] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [checking, setChecking] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isValidTopic(topic)) {
      setNotice({ message: messages.topic.invalid });
      return;
    }
    setChecking(true);
    try {
      const result = await checkSafety("topic", topic);
      if (result.ok) onSubmit(topic);
      else setNotice({ message: result.message ?? messages.oops, suggestions: result.suggestions });
    } catch {
      setNotice({ message: messages.oops });
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="topic-step">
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
        <button className="primary glow-sweep" type="submit" disabled={checking}>
          {messages.topic.submit}
        </button>
      </form>
      {notice && (
        <SafetyNotice
          notice={notice}
          onPick={(suggestion) => {
            setTopic(suggestion);
            setNotice(null);
          }}
        />
      )}
    </div>
  );
}
