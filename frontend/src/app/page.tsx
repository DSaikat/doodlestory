import { messages } from "../content/messages";
import { StoryApp } from "../components/StoryApp";

export default function Home() {
  return (
    <main className="app">
      <h1>{messages.app.title}</h1>
      <StoryApp />
    </main>
  );
}
