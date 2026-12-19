type Props = { title: string | null; lines: string[] };

export function StoryPanel({ title, lines }: Props) {
  if (lines.length === 0) return null;
  return (
    <section className="story-panel" aria-label="Story">
      {title && <h3 className="story-title">{title}</h3>}
      {lines.map((line, index) => (
        <p key={`${index}-${line}`}>{line}</p>
      ))}
    </section>
  );
}
