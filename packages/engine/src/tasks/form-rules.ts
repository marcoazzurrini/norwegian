// Which grammar pattern a form of a word belongs to.
//
// A sentence marks each of its words with the patterns that word shows there: "huset" in
// "Huset er stort" shows the definite ending. A learner who types "huset" where "hus" belongs
// knows the word and used that ending where it does not go. The word they were asked for is in
// its plain form and carries no pattern, so the pattern to fail is read from the form they typed.
// The course does not say which pattern a form belongs to; this module reads it from the sentences.
import type { Course, Item } from "@norsk/course";

/**
 * A kind of form, such as the "et" form of a describing word, belongs to a pattern when at least
 * this share of the marked words in that form are marked with it. Below that, the forms of that
 * kind follow several patterns, and which one a word follows cannot be told from its kind.
 */
const CLEAR_SHARE = 0.8;

interface Seen {
  /** How many words in this form are marked with a pattern at all. */
  marked: number;
  /** How many of them are marked with each pattern. */
  patterns: Map<string, number>;
}

interface FormIndex {
  /** The patterns each word shows in each of its spellings, as the sentences mark them. */
  bySpelling: Map<string, Set<string>>;
  /** What the sentences mark on each kind of form, for words of each class. */
  byKind: Map<string, Seen>;
}

const spellingKey = (wordId: string, spelling: string): string =>
  `${wordId} ${spelling.toLowerCase()}`;

const kindKey = (item: Item, label: string): string =>
  `${item.pos ?? ""} ${label}`;

/** The names of the forms of a word that are written this way. Two forms can be written alike. */
const labelsOf = (item: Item, spelling: string): string[] =>
  (item.forms ?? [])
    .filter((row) => row.form.toLowerCase() === spelling.toLowerCase())
    .map((row) => row.label);

const count = (seen: Seen, patterns: readonly string[]): void => {
  seen.marked += 1;

  for (const id of patterns) {
    seen.patterns.set(id, (seen.patterns.get(id) ?? 0) + 1);
  }
};

const build = (course: Course): FormIndex => {
  const index: FormIndex = { byKind: new Map(), bySpelling: new Map() };

  for (const sentence of course.sentences) {
    for (const token of sentence.tokens) {
      const patterns = token.p ?? [];

      if (token.w !== undefined && patterns.length > 0) {
        const key = spellingKey(token.w, token.t);
        const shown = index.bySpelling.get(key) ?? new Set();

        index.bySpelling.set(key, new Set([...shown, ...patterns]));

        for (const label of labelsOf(course.item(token.w), token.t)) {
          const kind = kindKey(course.item(token.w), label);

          const seen = index.byKind.get(kind) ?? {
            marked: 0,
            patterns: new Map(),
          };

          count(seen, patterns);
          index.byKind.set(kind, seen);
        }
      }
    }
  }

  return index;
};

const indexes = new WeakMap<Course, FormIndex>();

// A course never changes while the app runs, so its sentences are read once.
const indexOf = (course: Course): FormIndex => {
  const known = indexes.get(course);

  if (known !== undefined) {
    return known;
  }

  const index = build(course);

  indexes.set(course, index);

  return index;
};

/** The pattern most words in this kind of form are marked with, if it is clear enough. */
const patternOfKind = (seen: Seen | undefined): string[] => {
  if (seen === undefined) {
    return [];
  }

  const [top] = [...seen.patterns].toSorted(([, a], [, b]) => b - a);

  return top !== undefined && top[1] / seen.marked >= CLEAR_SHARE
    ? [top[0]]
    : [];
};

/**
 * The patterns a word shows when it is written in this form.
 * First what the sentences mark on this very word in this form. A word that no sentence uses in
 * this form gets the pattern of its kind of form: "langt" is the "et" form of a describing word,
 * and those show that describing words change. Empty when the sentences do not tell.
 * The plain form of a word shows no pattern.
 */
export const patternsOfForm = (
  course: Course,
  wordId: string,
  spelling: string
): string[] => {
  const item = course.item(wordId);

  if (spelling.toLowerCase() === item.text.toLowerCase()) {
    return [];
  }

  const { byKind, bySpelling } = indexOf(course);
  const shown = bySpelling.get(spellingKey(wordId, spelling));

  if (shown !== undefined) {
    return [...shown];
  }

  return [
    ...new Set(
      labelsOf(item, spelling).flatMap((label) =>
        patternOfKind(byKind.get(kindKey(item, label)))
      )
    ),
  ];
};
