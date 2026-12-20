type Props = { lines: string[] };

/** The Page 2 welcome, shown under the app title: a bold greeting and the intro in a card. */
export function WelcomeMessage({ lines }: Props) {
  const [greeting, intro] = lines;
  return (
    <section className="welcome">
      <p className="welcome-greeting">{greeting}</p>
      <p className="welcome-intro">{intro}</p>
    </section>
  );
}
