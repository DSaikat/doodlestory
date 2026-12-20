type Props = { lines: string[] };

export function HelperMessage({ lines }: Props) {
  if (lines.length === 0) return null;
  return (
    <div className="helper">
      <div>
        {lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    </div>
  );
}
