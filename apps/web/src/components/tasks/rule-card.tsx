// The rule of a grammar pattern with its examples: what a lesson shows first, and what a learner
// who broke the rule in a sentence is shown again under the answer.
import type { Example, Item } from "@norsk/course";
import { AudioButton, Display, ListCard, Remark } from "@norsk/ui";
import { color, radius, text } from "@norsk/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { ArrowRight } from "lucide-react";

import { say } from "../say";
import { contrast, spokenForm } from "./contrast";
import { taskStyles } from "./task-styles";

/** A form that starts with an article, such as "en bil". */
const WITH_ARTICLE = /^(?:en|ei|et) \S+$/u;

const styles = stylex.create({
  examples: {
    borderRadius: { default: radius.r20, [stylex.env.desktop]: radius.r32 },
    paddingBlock: { default: "0.25rem", [stylex.env.desktop]: "0.625rem" },
    paddingInline: { default: "0.875rem", [stylex.env.desktop]: "1.5rem" },
  },
  rule: {
    marginTop: "0.375rem",
  },
  example: {
    alignItems: "center",
    display: "grid",
    gap: { default: "0.625rem", [stylex.env.desktop]: "1.5rem" },
    gridTemplateColumns: {
      default: "2.25rem 1fr 1.25rem 1fr",
      [stylex.env.desktop]: "3.25rem 1fr 2rem 1fr 8.75rem",
    },
    paddingBlock: { default: "0.875rem", [stylex.env.desktop]: "1.375rem" },
    paddingInline: { default: "0.125rem", [stylex.env.desktop]: "0.75rem" },
  },
  exampleAudio: {
    height: { default: "2rem", [stylex.env.desktop]: "2.75rem" },
    width: { default: "2rem", [stylex.env.desktop]: "2.75rem" },
  },
  form: {
    fontSize: { default: text.s20, [stylex.env.desktop]: text.s36 },
    fontWeight: 500,
    letterSpacing: "-0.02em",
    minWidth: 0,
    overflowWrap: "break-word",
  },
  formBlock: {
    display: "block",
    fontSize: { default: text.s20, [stylex.env.desktop]: text.s36 },
    fontWeight: 500,
    letterSpacing: "-0.02em",
    overflowWrap: "break-word",
  },
  kept: {
    color: color.fg2,
  },
  added: {
    textDecorationLine: "underline",
    textDecorationThickness: { default: "2px", [stylex.env.desktop]: "3px" },
    textUnderlineOffset: { default: "6px", [stylex.env.desktop]: "9px" },
  },
  arrow: {
    color: color.fg3,
    height: { default: "1rem", [stylex.env.desktop]: "1.5rem" },
    width: { default: "1rem", [stylex.env.desktop]: "1.5rem" },
  },
  // An example with one form takes the place of the first form, the arrow and the second.
  alone: {
    gridColumn: {
      default: "span 3 / span 3",
      [stylex.env.desktop]: "span 2 / span 2",
    },
  },
  // The meaning sits under the form on a phone and in its own column on a wide screen.
  meaningPhone: {
    color: color.fg3,
    display: { default: "block", [stylex.env.desktop]: "none" },
    fontSize: text.s14,
  },
  meaningWide: {
    color: color.fg3,
    display: { default: "none", [stylex.env.desktop]: "block" },
    fontSize: text.s18,
    textAlign: "right",
  },
  meaningWideAlone: {
    gridColumn: { default: null, [stylex.env.desktop]: "span 2 / span 2" },
  },
});

interface ExampleRowProps {
  example: Example;
}

const ExampleRow = ({ example }: ExampleRowProps) => {
  const { from, kept, added } = contrast(example.target);
  const changed = added !== "";

  const form = (
    <span {...stylex.props(taskStyles.shrinks)}>
      <span {...stylex.props(styles.formBlock)}>
        <span {...stylex.props(changed && styles.kept)}>{kept}</span>
        {changed ? <span {...stylex.props(styles.added)}>{added}</span> : null}
      </span>
      <span {...stylex.props(styles.meaningPhone)}>{example.base}</span>
    </span>
  );

  return (
    <div {...stylex.props(styles.example)}>
      <AudioButton
        onPlay={() => {
          say(spokenForm(example.target));
        }}
        style={styles.exampleAudio}
      />
      {from === null ? (
        <span {...stylex.props(styles.alone)}>{form}</span>
      ) : (
        <>
          <span {...stylex.props(styles.form)}>
            <Display text={from} split={WITH_ARTICLE.test(from)} />
          </span>
          <ArrowRight aria-label="becomes" {...stylex.props(styles.arrow)} />
          {form}
        </>
      )}
      <span
        {...stylex.props(
          styles.meaningWide,
          from === null && styles.meaningWideAlone
        )}
      >
        {example.base}
      </span>
    </div>
  );
};

interface RuleCardProps {
  /** The pattern. */
  item: Item;
  /** The words the rule starts with, such as "The rule." */
  lead: string;
}

/** The examples of a pattern, with what changes underlined, and its rule in a few lines. */
export const RuleCard = ({ item, lead }: RuleCardProps) => (
  <>
    <ListCard style={styles.examples}>
      {item.examples?.map((example) => (
        <ExampleRow key={example.target} example={example} />
      ))}
    </ListCard>
    <Remark lead={lead} style={styles.rule}>
      {item.rule?.join(" ")}
    </Remark>
  </>
);
