import { useState } from "react";
import { messages } from "../content/messages";
import { isValidName } from "../lib/validation";

type Props = { onSubmit: (name: string) => void };

export function NameStep({ onSubmit }: Props) {
  const [name, setName] = useState("");
  const [showError, setShowError] = useState(false);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isValidName(name)) {
      setShowError(true);
      return;
    }
    onSubmit(name);
  }

  return (
    <section className="name-step">
      <h2>{messages.name.welcome}</h2>
      <p>{messages.name.prompt}</p>
      <form className="name-form" onSubmit={handleSubmit} noValidate>
        <input
          className="text-input"
          aria-label={messages.name.label}
          value={name}
          onChange={(event) => setName(event.target.value)}
          autoComplete="off"
          maxLength={20}
        />
        <button className="primary" type="submit">
          {messages.name.proceed}
        </button>
      </form>
      {showError && <p className="error">{messages.name.invalid}</p>}
    </section>
  );
}
