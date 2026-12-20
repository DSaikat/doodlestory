/** Every user-facing string in the app. Wireframe wording, spelling fixed. */
export const messages = {
  app: { title: "Doodle Tales" },
  name: {
    welcome: "Welcome to the magical world of story creation",
    prompt: "Please enter your name (a short name is fine)",
    label: "Your name",
    proceed: "Proceed >>",
    invalid: "Please use 1 to 20 letters, spaces, hyphens or apostrophes.",
  },
  topic: {
    welcome: (name: string) => `Welcome ${name}`,
    intro:
      "Here you are the creator of a story told with animation. Write a few words about what the story is about and I will help you complete the story.",
    placeholder: "Your words",
    label: "Your story idea",
    submit: "Show me what you can do >>",
    invalid: "Please write between 3 and 120 characters.",
  },
  think: {
    great: "That's great, let me see what I can do with it…",
    icon: "Thinking",
  },
  canvas: { label: "Drawing canvas" },
  oops: "Oops, my pencil slipped! Let's try that again.",
  controls: { startNew: "Start a new story" },
  end: "The End",
} as const;
