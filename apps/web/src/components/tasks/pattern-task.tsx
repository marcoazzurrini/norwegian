import type { Item, Sentence } from "@norsk/course";
import { patternTask } from "@norsk/engine";
import type { TaskResult } from "@norsk/engine";
import {
  AudioButton,
  Button,
  DockHint,
  Focus,
  Stamp,
  effects,
} from "@norsk/ui";
import { color, radius, text, tracking } from "@norsk/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { useCourse } from "../../course";
import { learner } from "../../learner";
import { say } from "../say";
import type { Frame } from "./frame";
import { QuizChoices } from "./quiz-choices";
import { RuleCard } from "./rule-card";
import { SentenceView } from "./sentence-task";
import { taskStyles } from "./task-styles";
import { useTask } from "./use-task";

const styles = stylex.create({
  lead: {
    color: color.fg2,
    fontSize: { default: text.s16, [stylex.env.desktop]: text.s22 },
    margin: 0,
    paddingBottom: { default: "0.625rem", [stylex.env.desktop]: "1.375rem" },
    paddingTop: { default: "0.125rem", [stylex.env.desktop]: "0.375rem" },
  },
  prompt: {
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: color.raised,
    borderRadius: { default: radius.r20, [stylex.env.desktop]: radius.r28 },
    display: "flex",
    gap: { default: "0.75rem", [stylex.env.desktop]: "1.25rem" },
    maxWidth: "100%",
    paddingBlock: { default: "0.625rem", [stylex.env.desktop]: "1.125rem" },
    paddingLeft: { default: "0.625rem", [stylex.env.desktop]: "1.125rem" },
    paddingRight: { default: "1.125rem", [stylex.env.desktop]: "2rem" },
  },
  promptAudio: {
    height: { default: "2.5rem", [stylex.env.desktop]: "3.5rem" },
    width: { default: "2.5rem", [stylex.env.desktop]: "3.5rem" },
  },
  promptNote: {
    color: color.fg2,
    fontSize: { default: text.s13, [stylex.env.desktop]: text.s16 },
  },
  promptWords: {
    fontSize: { default: text.s30, [stylex.env.desktop]: text.s56 },
    fontWeight: 500,
    letterSpacing: tracking.tight,
    lineHeight: 1.1,
    overflowWrap: "break-word",
  },
});

interface PatternTaskProps {
  item: Item;
  practice: Sentence[];
  /** The learner was taught the pattern before and keeps missing it: the lesson is given again. */
  again: boolean;
  frame: Frame;
  onDone: (result: TaskResult) => void | Promise<void>;
}

/**
 * Teaches a grammar pattern: contrasting examples and a short rule, reading questions, then typed sentences.
 * The same lesson is given again when the learner keeps missing the pattern, and says so.
 */
export const PatternTask = ({
  item,
  practice,
  again,
  frame,
  onDone,
}: PatternTaskProps) => {
  const course = useCourse();

  const [state, send] = useTask(
    patternTask,
    () => ({
      again,
      course,
      item,
      known: new Set(learner().memory().keys()),
      practice,
    }),
    onDone
  );

  const { phase, quiz, steps } = state;
  const once = again ? "Once more · " : "";

  if (phase.step === "produce") {
    return (
      <SentenceView
        key={phase.sentence.sentence.id}
        state={phase.sentence}
        send={send}
        frame={frame}
        stamp={`${once}Step 3 of 3 · Produce it · ${phase.index + 1} of ${practice.length}`}
      />
    );
  }

  if (phase.step === "see") {
    return (
      <Focus
        {...frame}
        dock={
          <DockHint
            hint={`Next: ${quiz.length} quick ${quiz.length === 1 ? "question" : "questions"}.`}
          >
            <Button
              autoFocus
              onClick={() => {
                send({ type: "continue" });
              }}
              hint="↵"
            >
              Continue
            </Button>
          </DockHint>
        }
      >
        <Stamp>
          {once}Step 1 of {steps} · See it
        </Stamp>
        <h1 {...stylex.props(taskStyles.heading)}>{item.title}</h1>
        <p {...stylex.props(styles.lead)}>
          {again
            ? "You missed this a few times today. Here is the rule again."
            : "Watch what changes."}
        </p>
        <RuleCard item={item} lead="The rule." />
      </Focus>
    );
  }

  const { question, index } = phase.quiz;

  return (
    <Focus {...frame}>
      <Stamp>
        {once}Step 2 of {steps} · Read it
        {quiz.length > 1 ? ` · ${index + 1} of ${quiz.length}` : ""}
      </Stamp>
      <div key={index} {...stylex.props(effects.rise, styles.prompt)}>
        <AudioButton
          onPlay={() => {
            say(question.prompt);
          }}
          style={styles.promptAudio}
        />
        <div {...stylex.props(taskStyles.shrinks)}>
          <div {...stylex.props(styles.promptNote)}>What does it mean?</div>
          <div {...stylex.props(styles.promptWords)}>{question.prompt}</div>
        </div>
      </div>
      <QuizChoices
        key={`c${index}`}
        quiz={phase.quiz}
        onPick={(option) => {
          send({ option, type: "pick" });
        }}
        onNext={() => {
          send({ type: "next" });
        }}
      />
    </Focus>
  );
};
