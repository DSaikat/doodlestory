"use client";

import { useEffect, useMemo, useReducer, useState } from "react";
import { messages } from "../content/messages";
import { ANIMATE_MS, THINK_MS } from "../lib/anim/timeline";
import { helperFor } from "../lib/stepText";
import { requestStory, requestThinkingLine } from "../lib/story";
import type { Picture } from "../lib/picture";
import { initialState, storyReducer } from "../lib/storyMachine";
import { ActionBar } from "./ActionBar";
import { EndPanel } from "./EndPanel";
import { HelperMessage } from "./HelperMessage";
import { NameStep } from "./NameStep";
import { StoryCanvas } from "./StoryCanvas";
import { StoryPanel } from "./StoryPanel";
import { ThinkingIcon } from "./ThinkingIcon";
import { WelcomeMessage } from "./WelcomeMessage";
import { TopicStep } from "./TopicStep";

export function StoryApp() {
  const [state, dispatch] = useReducer(storyReducer, initialState);
  const step = state.step;
  const [thinkingLine, setThinkingLine] = useState("");

  useEffect(() => {
    if (step !== "THINK") return;
    let current = true;
    setThinkingLine("");
    void requestThinkingLine(state.topic).then((line) => {
      if (current) setThinkingLine(line);
    });
    return () => {
      current = false;
    };
  }, [step, state.topic]);

  useEffect(() => {
    if (step !== "THINK") return;
    let current = true;
    const minimum = new Promise<void>((resolve) => setTimeout(resolve, THINK_MS));
    void Promise.all([minimum, requestStory(state.topic)]).then(([, story]) => {
      if (current) dispatch({ type: "THINK_DONE", story });
    });
    return () => {
      current = false;
    };
  }, [step, state.topic]);

  useEffect(() => {
    if (step !== "ANIMATE") return;
    const id = setTimeout(() => dispatch({ type: "ANIMATE_DONE" }), ANIMATE_MS);
    return () => clearTimeout(id);
  }, [step]);

  const picture = useMemo<Picture>(
    () => ({ background: state.background, strokes: state.strokes }),
    [state.background, state.strokes],
  );

  if (step === "NAME") {
    return <NameStep onSubmit={(name) => dispatch({ type: "NAME_SUBMITTED", name })} />;
  }

  const welcome = step === "TOPIC";
  const helper = helperFor(state);

  return (
    <>
      {welcome && <WelcomeMessage lines={helper} />}
      {state.topic && <p className="topic">{`${messages.topic.label}: ${state.topic}`}</p>}
      <StoryCanvas picture={picture} animating={step === "ANIMATE"} />
      <ActionBar>
        {step === "TOPIC" && (
          <TopicStep onSubmit={(topic) => dispatch({ type: "TOPIC_SUBMITTED", topic })} />
        )}
      </ActionBar>
      <StoryPanel title={state.title} lines={state.storyLines} />
      {!welcome && <HelperMessage lines={helper} />}
      {step === "THINK" && (
        <p className="topic thinking">
          {thinkingLine}
          <ThinkingIcon />
        </p>
      )}
      {step === "END" && <p className="the-end">{messages.end}</p>}
      {step === "END" && <EndPanel onStartNew={() => dispatch({ type: "START_NEW_STORY" })} />}
    </>
  );
}
