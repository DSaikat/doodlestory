"use client";

import { useEffect, useReducer } from "react";
import { messages } from "../content/messages";
import { ANIMATE_MS, THINK_MS, placeholderLines } from "../lib/fakeEngine";
import { helperFor } from "../lib/stepText";
import {
  canFinishDrawing,
  initialState,
  isDrawStep,
  roundBudget,
  roundOf,
  storyReducer,
} from "../lib/storyMachine";
import { ActionBar } from "./ActionBar";
import { EndPanel } from "./EndPanel";
import { HelperMessage } from "./HelperMessage";
import { NameStep } from "./NameStep";
import { StoryCanvas } from "./StoryCanvas";
import { StoryPanel } from "./StoryPanel";
import { TopicStep } from "./TopicStep";

export function StoryApp() {
  const [state, dispatch] = useReducer(storyReducer, initialState);
  const step = state.step;

  useEffect(() => {
    if (step.startsWith("THINK")) {
      const id = setTimeout(() => dispatch({ type: "THINK_DONE" }), THINK_MS);
      return () => clearTimeout(id);
    }
    if (step.startsWith("ANIMATE")) {
      const lines = placeholderLines(roundOf(step));
      const id = setTimeout(() => dispatch({ type: "ANIMATE_DONE", lines }), ANIMATE_MS);
      return () => clearTimeout(id);
    }
  }, [step]);

  if (state.step === "NAME") {
    return <NameStep onSubmit={(name) => dispatch({ type: "NAME_SUBMITTED", name })} />;
  }

  const helper = helperFor(state);
  const drawing = isDrawStep(state.step);
  const budget = roundBudget(state);

  return (
    <>
      {state.topic && <p className="topic">{`${messages.topic.label}: ${state.topic}`}</p>}
      <StoryCanvas
        strokes={state.strokes}
        locked={!drawing}
        strokesLeft={budget.strokesLeft}
        pointsLeft={budget.pointsLeft}
        onStroke={(points) => dispatch({ type: "STROKE_ADDED", points })}
      />
      <ActionBar>
        {state.step === "TOPIC" && (
          <TopicStep onSubmit={(topic) => dispatch({ type: "TOPIC_SUBMITTED", topic })} />
        )}
        {state.step === "END" && (
          <EndPanel onStartNew={() => dispatch({ type: "START_NEW_STORY" })} />
        )}
        {state.step !== "TOPIC" && state.step !== "END" && (
          <button
            className="primary"
            type="button"
            disabled={!canFinishDrawing(state)}
            onClick={() => dispatch({ type: "DONE" })}
          >
            {messages.controls.done}
          </button>
        )}
      </ActionBar>
      <StoryPanel lines={state.storyLines} />
      <HelperMessage lines={helper.lines} waiting={helper.waiting} />
    </>
  );
}
