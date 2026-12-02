import { describe, expect, test } from "bun:test";

import { introTask } from "../index";
import type { Effect, IntroEvent } from "../index";
import { course, itemsOf, play } from "../testing";

const { exampleOf, item } = course;

const group = [item("c:hei"), item("c:ha-det-bra"), item("w:takk:interj")];
const ids = group.map((it) => it.id);
const next: IntroEvent = { type: "continue" };
const answer = (text: string): IntroEvent => ({ text, type: "answer" });
const hear = (text: string): Effect => ({ text, type: "speak" });
const teach = (id: string): Effect => ({ ids: [id], type: "teach" });

const run = (events: IntroEvent[], items = group) =>
  play(introTask, { course, items, known: new Set<string>() }, events);

/** Every item has been shown; the first one is waiting to be typed. */
const shown = [next, next, next];

describe("an intro", () => {
  test("starts by showing and playing the first item", () => {
    const { effects, state } = run([]);

    expect(state).toMatchObject({
      done: false,
      help: "none",
      index: 0,
      item: group[0],
      phase: "show",
      recalled: false,
    });
    expect(effects).toEqual([hear("hei")]);
  });

  test("each item is shown and played once, then recall starts without audio", () => {
    const second = run([next]);

    expect(second.state).toMatchObject({ index: 1, phase: "show" });
    expect(second.effects).toEqual([hear("hei"), hear("ha det bra")]);

    const recall = run(shown);

    expect(recall.state).toMatchObject({
      index: 0,
      item: group[0],
      phase: "recall",
    });
    expect(recall.effects).toEqual([
      hear("hei"),
      hear("ha det bra"),
      hear("takk"),
    ]);
  });

  test("typing while the items are still being shown does nothing", () => {
    expect(run([answer("hei")])).toEqual(run([]));
  });

  test("a right answer teaches the item, then plays it", () => {
    const { effects, state } = run([...shown, answer(" Hei ")]);

    expect(state).toMatchObject({ misses: 0, recalled: true, typed: "Hei" });
    expect(effects.slice(3)).toEqual([teach("c:hei"), hear("hei")]);
  });

  test("all right the first time: three taught, three right", () => {
    const { effects, state } = run([
      ...shown,
      answer("hei"),
      next,
      answer("ha det bra"),
      next,
      answer("takk"),
      next,
    ]);

    expect(state.done).toBe(true);
    expect(
      effects.filter((effect): boolean => effect.type === "teach")
    ).toEqual(ids.map((id) => teach(id)));
    expect(effects.at(-1)).toEqual({
      result: { failed: [], itemIds: ids, right: 3, taught: 3, wrong: 0 },
      type: "done",
    });
  });

  test("the first miss gets a hint, the second the answer to copy, and nothing is taught yet", () => {
    const once = run([...shown, answer("nei")]);

    expect(once.state).toMatchObject({
      help: "start",
      misses: 1,
      recalled: false,
      typed: "nei",
    });

    const twice = run([...shown, answer("nei"), answer("nei")]);

    expect(twice.state).toMatchObject({ help: "copy", misses: 2 });
    expect(twice.effects).toHaveLength(3);
  });

  test("the hint and “I don’t know” can be asked for without trying, and each counts as a miss", () => {
    const hinted = run([...shown, { type: "hint" }]);

    expect(hinted.state).toMatchObject({ help: "start", misses: 1, typed: "" });
    // There is one hint only.
    expect(run([...shown, { type: "hint" }, { type: "hint" }])).toEqual(hinted);

    const blank = run([...shown, { type: "reveal" }]);

    expect(blank.state).toMatchObject({ help: "copy", misses: 1 });
    expect(run([...shown, { type: "reveal" }, { type: "reveal" }])).toEqual(
      blank
    );
    expect(
      run([...shown, { type: "hint" }, { type: "reveal" }]).state
    ).toMatchObject({ help: "copy", misses: 2 });
  });

  test("a noun with the wrong article gets a hint at the article", () => {
    const hus = item("w:hus:noun");
    const { state } = run([next, answer("en hus")], [hus]);

    expect(state).toMatchObject({ help: "article", misses: 1 });
  });

  test("an item that needed more than one try counts as wrong once, and is still taught", () => {
    const { effects } = run([
      ...shown,
      answer("nei"),
      answer("nei"),
      answer("hei"),
      next,
      answer("ha det bra"),
      next,
      answer("tak"),
      answer("takk"),
      next,
    ]);

    expect(effects.at(-1)).toEqual({
      result: { failed: [], itemIds: ids, right: 1, taught: 3, wrong: 2 },
      type: "done",
    });
    expect(effects.filter((effect) => effect.type === "teach")).toHaveLength(3);
  });

  test("the next item starts with a clean slate", () => {
    const { state } = run([...shown, answer("nei"), answer("hei"), next]);

    expect(state).toMatchObject({
      help: "none",
      index: 1,
      item: group[1],
      missed: 1,
      misses: 0,
      recalled: false,
      typed: "",
    });
  });

  test("the learner cannot go on before the item is recalled, or answer it twice", () => {
    expect(run([...shown, next])).toEqual(run(shown));
    expect(run([...shown, answer("hei"), answer("nei")])).toEqual(
      run([...shown, answer("hei")])
    );
  });

  test("a finished intro ignores every event", () => {
    const events = [next, answer("hei"), next];
    const ended = run(events, [item("c:hei")]);

    expect(ended.state.done).toBe(true);
    expect(run([...events, next, answer("hei")], [item("c:hei")])).toEqual(
      ended
    );
  });

  test("the example is the one the curriculum gives the new item", () => {
    const hus = item("w:hus:noun");

    const taught = play(
      introTask,
      { course, items: [hus], known: itemsOf([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) },
      []
    ).state.example;

    expect(taught).not.toBeNull();
    expect(taught).toEqual(exampleOf(hus));
  });

  test("an example with a word the learner has not met is left out", () => {
    // The example of "hus" uses words of the first unit, which this learner skipped.
    expect(run([], [item("w:hus:noun")]).state.example).toBeNull();
  });

  test("an item without an example in the curriculum is shown without one", () => {
    const ja = item("w:ja:interj");

    expect(exampleOf(ja)).toBeNull();
    expect(
      play(introTask, { course, items: [ja], known: itemsOf([0, 1, 2, 3]) }, [])
        .state.example
    ).toBeNull();
  });

  test("an intro needs at least one item", () => {
    expect(() => run([], [])).toThrow("at least one item");
  });
});
