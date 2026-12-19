type Props = { lines: string[] };

export function StoryPanel({ lines }: Props) {
  if (lines.length === 0) return null;
  return (
    <section className="story-panel" aria-label="Story">
      {lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </section>
  );
}
