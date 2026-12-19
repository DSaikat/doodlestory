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
  draw: {
    first: "Please draw any line on the canvas above…",
    firstDone: "Click Done after drawing the line",
    more: "Now draw a line or two on the canvas to proceed",
    moreDone: "Click Done after drawing the lines",
    continue: "Draw a line or something on the canvas to continue",
    continueDone: "Click Done after drawing",
    limit: "That is plenty for this round. Click Done to continue.",
  },
  think: {
    great: "That's great, let me see what I can do with it…",
    beauty: "Beauty, let me think…",
  },
  canvas: { label: "Drawing canvas" },
  oops: "Oops, my pencil slipped! Let's try that again.",
  controls: { done: "Done", startNew: "Start a new story" },
  end: "The End",
  /** Placeholder story lines per round (beginning, middle, ending). */
  placeholderStory: [
    [
      "Once upon a time, a little friend set out on a new adventure.",
      "The sun smiled down on the path ahead.",
    ],
    [
      "Along the way, the friend found a surprise waiting.",
      "Everything sparkled as they went on together.",
    ],
    [
      "At last, the friend came home with a happy heart.",
      "And they all lived happily ever after.",
    ],
  ],
} as const;
