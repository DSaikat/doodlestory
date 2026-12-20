import { useState } from "react";
import { messages } from "../content/messages";
import { checkSafety } from "../lib/safety";
import { isValidName } from "../lib/validation";
import { SafetyNotice, type Notice } from "./SafetyNotice";

type Props = { onSubmit: (name: string) => void };

export function NameStep({ onSubmit }: Props) {
  const [name, setName] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [checking, setChecking] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isValidName(name)) {
      setNotice({ message: messages.name.invalid });
      return;
    }
    setChecking(true);
    try {
      const result = await checkSafety("name", name);
      if (result.ok) onSubmit(name);
      else setNotice({ message: result.message ?? messages.oops });
    } catch {
      setNotice({ message: messages.oops });
    } finally {
      setChecking(false);
    }
  }

  return (
    <section className="name-step">
      <h2>{messages.name.welcome}</h2>
      <p className="topic name-prompt">{messages.name.prompt}</p>
      <form className="name-form" onSubmit={handleSubmit} noValidate>
        <input
          className="text-input"
          aria-label={messages.name.label}
          value={name}
          onChange={(event) => setName(event.target.value)}
          autoComplete="off"
          maxLength={20}
        />
        <button className="primary glow-sweep" type="submit" disabled={checking}>
          {messages.name.proceed}
        </button>
      </form>
      {notice && <SafetyNotice notice={notice} onPick={() => undefined} />}
    </section>
  );
}
