import type { Course, Sentence } from "@norsk/course";
import { explainRequest, reviewedItems, sentenceTask } from "@norsk/engine";
import type { SentenceEvent, SentenceState, TaskResult } from "@norsk/engine";
import type { ExplainRequest } from "@norsk/protocol";
import {
  AiNote,
  Answer,
  Ask,
  AudioButton,
  Button,
  DockRow,
  Focus,
  Remark,
  Stamp,
  effects,
} from "@norsk/ui";
import { color, radius, text } from "@norsk/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Check, CircleAlert, Minus, X } from "lucide-react";
import { useState } from "react";

import { useCourse } from "../../course";
import { useExplain } from "../../explain";
import { learner } from "../../learner";
import { say } from "../say";
import { AnswerField } from "./answer-field";
import type { Frame } from "./frame";
import { HelpButtons } from "./help";
import { ORDER_ONLY, differenceFacts, itemFacts, itemName } from "./items";
import { RuleCard } from "./rule-card";
import { hintText, sentenceNote } from "./sentence-text";
import { taskStyles } from "./task-styles";
import { useTask } from "./use-task";

const styles = stylex.create({
  typed: {
    alignSelf: "flex-end",
    display: "flex",
    flexWrap: "wrap",
    gap: { default: "0.375rem", [stylex.env.desktop]: "0.5rem" },
    justifyContent: "flex-end",
  },
  typedWord: {
    alignItems: "center",
    backgroundColor: color.inverse,
    borderRadius: { default: "1rem", [stylex.env.desktop]: radius.r24 },
    color: color.onInverse,
    display: "inline-flex",
    fontSize: { default: text.s24, [stylex.env.desktop]: text.s40 },
    fontWeight: 500,
    gap: { default: "0.375rem", [stylex.env.desktop]: "0.625rem" },
    height: { default: "2.875rem", [stylex.env.desktop]: "4.5rem" },
    letterSpacing: "-0.02em",
    paddingLeft: { default: "1rem", [stylex.env.desktop]: "1.625rem" },
    paddingRight: { default: "0.75rem", [stylex.env.desktop]: "1.375rem" },
  },
  typedWordWrong: {
    boxShadow: {
      default: `inset 0 0 0 2px ${color.red}`,
      [stylex.env.desktop]: `inset 0 0 0 3px ${color.red}`,
    },
  },
  typedMark: {
    height: { default: "1rem", [stylex.env.desktop]: "1.375rem" },
    width: { default: "1rem", [stylex.env.desktop]: "1.375rem" },
  },
  // The marks sit on a white surface, where they need the darker tones.
  rightInk: { color: color.greenInk },
  wrongInk: { color: color.redInk },
  hint: {
    marginTop: { default: "0.25rem", [stylex.env.desktop]: "0.625rem" },
  },
  rule: {
    alignSelf: "stretch",
    display: "flex",
    flexDirection: "column",
  },
  covered: {
    alignSelf: "stretch",
    backgroundColor: color.inset,
    borderColor: color.line,
    borderRadius: { default: radius.r20, [stylex.env.desktop]: radius.r26 },
    borderStyle: "solid",
    borderWidth: 1,
    display: "flex",
    flexDirection: "column",
    paddingBlock: { default: "0.875rem", [stylex.env.desktop]: "1.375rem" },
    paddingInline: { default: "1rem", [stylex.env.desktop]: "1.75rem" },
  },
  coveredHead: {
    display: "flex",
    gap: "0.75rem",
    justifyContent: "space-between",
    paddingBottom: { default: "0.5rem", [stylex.env.desktop]: "0.75rem" },
  },
  coveredTitle: {
    fontSize: { default: text.s15, [stylex.env.desktop]: text.s18 },
    fontWeight: 500,
  },
  notCounted: { color: color.fg2 },
  toRepeat: {
    color: color.fg2,
    flexShrink: 0,
    fontSize: { default: text.s14, [stylex.env.desktop]: text.s16 },
  },
  coveredRow: {
    alignItems: "center",
    borderColor: color.line,
    borderStyle: "solid",
    borderTopWidth: 1,
    borderWidth: 0,
    display: "flex",
    fontSize: { default: text.s15, [stylex.env.desktop]: text.s18 },
    gap: "0.75rem",
    paddingBlock: { default: "0.5rem", [stylex.env.desktop]: "0.6875rem" },
  },
});

/**
 * What to ask the language model about the mistake on screen, or null when there is none.
 * The app has already decided right and wrong. The model only adds words about the mistake, and
 * is told what the app found and what the course teaches about it.
 */
const modelRequest = (
  course: Course,
  state: SentenceState
): ExplainRequest | null => {
  const ask = explainRequest(state);

  return ask === null
    ? null
    : {
        answer: ask.answer,
        base: ask.base,
        course: course.meta.id,
        differences: ask.orderOnly
          ? [ORDER_ONLY]
          : ask.differences.map((one) => differenceFacts(course, one)),
        kind: ask.kind,
        target: ask.target,
        topics: ask.itemIds.map((id) => itemFacts(course, id)),
      };
};

/** The icon and the words at the end of the row of one reviewed item. */
const rowMark = (bad: boolean, unsure: boolean) => {
  if (bad) {
    return {
      icon: (
        <CircleAlert {...stylex.props(taskStyles.icon18, taskStyles.wrong)} />
      ),
      label: "needs work",
    };
  }

  return unsure
    ? {
        icon: <Minus {...stylex.props(taskStyles.icon18, styles.notCounted)} />,
        label: "not counted",
      }
    : {
        icon: <Check {...stylex.props(taskStyles.icon18, taskStyles.right)} />,
        label: "reviewed",
      };
};

interface SentenceViewProps {
  state: SentenceState;
  send: (event: SentenceEvent) => void;
  frame: Frame;
  /** The line above the exchange. */
  stamp: string;
}

/** Draws a sentence task. Also used for the practice sentences of a pattern, which run inside its machine. */
export const SentenceView = ({
  state,
  send,
  frame,
  stamp,
}: SentenceViewProps) => {
  const course = useCourse();
  const [input, setInput] = useState("");
  const { sentence, phase } = state;

  const check = () => {
    send({ text: input, type: "answer" });
    setInput("");
  };

  const retryWords = phase.step === "retry" ? phase.first.typed : null;
  const shown = phase.step === "result" ? phase.last.typed : retryWords;

  const aiText = useExplain(modelRequest(course, state));

  const failed = phase.step === "result" ? phase.failed : [];
  // Items the wrong answer says nothing about: a misspelled word does not show whether its form was known.
  const unsure = phase.step === "result" ? phase.unsure : [];

  // What the answer is recorded for: the items of the sentence, and a pattern that failed without
  // being in it.
  const covered = reviewedItems(state, failed);

  // The patterns the learner broke. Each is shown with its rule and examples: the correction of one
  // sentence names the right form, and does not show the rule the form follows.
  const brokenRules = failed
    .map((id) => course.item(id))
    .filter((one) => one.kind === "pattern" && one.rule !== undefined);

  return (
    <Focus
      {...frame}
      scrollKey={`${phase.step}-${aiText === null ? 0 : 1}`}
      dock={
        phase.step === "result" ? (
          <DockRow>
            {failed.length > 0 ? (
              <Button
                variant="secondary"
                onClick={() => {
                  send({ type: "typo" });
                }}
              >
                It was a typo
              </Button>
            ) : (
              <span />
            )}
            <Button
              key="continue"
              autoFocus
              onClick={() => {
                send({ type: "continue" });
              }}
              hint="↵"
            >
              Continue
            </Button>
          </DockRow>
        ) : (
          <AnswerField
            key={phase.step}
            value={input}
            onChange={setInput}
            onSubmit={check}
            {...(phase.step === "retry" ? { placeholder: "Try again" } : {})}
          />
        )
      }
    >
      <Stamp>{stamp}</Stamp>
      <Ask>{sentence.base}</Ask>

      {shown === null || shown.length === 0 ? null : (
        <div key={phase.step} {...stylex.props(effects.rise, styles.typed)}>
          {shown.map((typed, at) => (
            <span
              // The same word can be typed twice; its place is what tells two apart.
              key={at}
              {...stylex.props(
                styles.typedWord,
                !typed.ok && styles.typedWordWrong
              )}
            >
              {typed.word}
              {typed.ok ? (
                <Check
                  aria-label="right"
                  {...stylex.props(styles.typedMark, styles.rightInk)}
                />
              ) : (
                <X
                  aria-label="wrong"
                  {...stylex.props(styles.typedMark, styles.wrongInk)}
                />
              )}
            </span>
          ))}
        </div>
      )}

      {phase.step === "retry" ? (
        <>
          <Remark
            style={styles.hint}
            lead={phase.close ? "Almost." : "Not yet."}
          >
            {hintText(course, phase.hint)}
          </Remark>
          {aiText === null ? null : <AiNote label="Hint">{aiText}</AiNote>}
        </>
      ) : null}

      {phase.step === "result" ? null : (
        <HelpButtons
          key={`help-${phase.step}`}
          onHint={null}
          onReveal={() => {
            send({ type: "reveal" });
          }}
        />
      )}

      {phase.step === "result" ? (
        <>
          <Answer
            audio={
              <AudioButton
                onPlay={() => {
                  say(sentence.target);
                }}
                style={taskStyles.answerAudio}
              />
            }
            good={phase.passed}
            note={sentenceNote(failed.length, phase.passed)}
          >
            {sentence.target}
          </Answer>
          {aiText === null ? null : (
            <AiNote label="Explanation">{aiText}</AiNote>
          )}
          {brokenRules.map((rule) => (
            <div key={rule.id} {...stylex.props(effects.rise, styles.rule)}>
              <RuleCard item={rule} lead={`${rule.title ?? rule.text}.`} />
            </div>
          ))}
          {covered.length > 0 ? (
            <div {...stylex.props(effects.rise, styles.covered)}>
              <div {...stylex.props(styles.coveredHead)}>
                <span {...stylex.props(styles.coveredTitle)}>
                  This sentence reviews {covered.length}{" "}
                  {covered.length === 1 ? "item" : "items"}
                </span>
                {failed.length > 0 ? (
                  <span {...stylex.props(styles.toRepeat)}>
                    {covered.filter((id) => failed.includes(id)).length} to
                    repeat
                  </span>
                ) : null}
              </div>
              {covered.map((id) => {
                const mark = rowMark(failed.includes(id), unsure.includes(id));

                return (
                  <div key={id} {...stylex.props(styles.coveredRow)}>
                    {mark.icon}
                    <span {...stylex.props(taskStyles.grow)}>
                      {itemName(course, id)}
                    </span>
                    <span {...stylex.props(taskStyles.quiet14)}>
                      {mark.label}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : null}
        </>
      ) : null}
    </Focus>
  );
};

interface SentenceTaskProps {
  sentence: Sentence;
  frame: Frame;
  /** The line above the exchange. */
  stamp?: string;
  onDone: (result: TaskResult) => void | Promise<void>;
}

/** A whole sentence: its meaning shown, the sentence typed. One sentence reviews every item in it. */
export const SentenceTask = ({
  sentence,
  frame,
  stamp,
  onDone,
}: SentenceTaskProps) => {
  const course = useCourse();
  const { meta } = course;

  const [state, send] = useTask(
    sentenceTask,
    () => ({ course, known: new Set(learner().memory().keys()), sentence }),
    onDone
  );

  return (
    <SentenceView
      state={state}
      send={send}
      frame={frame}
      stamp={stamp ?? `Say it in ${meta.name}`}
    />
  );
};
