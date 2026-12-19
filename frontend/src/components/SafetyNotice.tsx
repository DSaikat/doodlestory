export type Notice = { message: string; suggestions?: string[] };

type Props = { notice: Notice; onPick: (suggestion: string) => void };

/** A friendly message, with optional suggestion buttons that fill in the input. */
export function SafetyNotice({ notice, onPick }: Props) {
  return (
    <div className="safety-notice" role="alert">
      <p>{notice.message}</p>
      {notice.suggestions && (
        <ul className="chips">
          {notice.suggestions.map((suggestion) => (
            <li key={suggestion}>
              <button className="chip" type="button" onClick={() => onPick(suggestion)}>
                {suggestion}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
