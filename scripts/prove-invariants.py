#!/usr/bin/env python3
"""Proves arithmetic and pattern invariants for every input, with the Z3 solver.

The property tests in tests/properties/ sample inputs, or walk small domains
completely. The claims here range over unlimited ones: each is negated and handed
to Z3, and "unsat" means no input at all breaks it.

Z3 works on a transcription of the code, so every claim quotes the source it
models; if that source changes the script stops and asks for the model to be
checked again. Install the solver outside the project and run:

    pip install --target /tmp/z3 z3-solver
    PYTHONPATH=/tmp/z3 bun run prove
"""
import re
import sys
from pathlib import Path

from z3 import (
    And, Bool, Complement, Concat, Distinct, If, Implies, InRe, Int, Intersect, Length, Loop, Not, Option, Or, Plus,
    Range, Re, Real, Solver, Star, String, Union, sat, unsat,
)

ROOT = Path(__file__).resolve().parent.parent
failures = 0


def quotes(path, *snippets):
    """Fails unless `path` still contains the code that a claim was modelled on."""
    text = " ".join((ROOT / path).read_text(encoding="utf-8").split())
    for snippet in snippets:
        if " ".join(snippet.split()) not in text:
            sys.exit(f"{path} no longer contains the modelled code; check the model again:\n  {snippet}")


def prove(claim, assumptions, conclusion):
    global failures
    solver = Solver()
    solver.set("timeout", 60_000)
    solver.add(*assumptions, Not(conclusion))
    result = solver.check()
    if result == unsat:
        print(f"proved   {claim}")
        return
    failures += 1
    print(f"FAILED   {claim}: {solver.model() if result == sat else 'no answer in time'}")


def refute(claim, assumptions, conclusion):
    """Expects a counterexample: shows that a limit or a past fix is really needed."""
    global failures
    solver = Solver()
    solver.add(*assumptions, Not(conclusion))
    if solver.check() == sat:
        model = solver.model()
        values = ", ".join(f"{name} = {model[name]}" for name in sorted(model.decls(), key=str))
        print(f"refuted  {claim}: {values}")
        return
    failures += 1
    print(f"FAILED   expected a counterexample to: {claim}")


def world_scores():
    quotes("lib/express/world/scoring.ts",
           "if (possible <= 0) return 0;", "return Math.floor((200 * earned + possible) / (2 * possible));")
    earned, more, possible, percent, next_percent = (Int(name) for name in ("earned", "more", "possible", "percent", "next"))

    def is_percent(value, points):
        return And(2 * possible * value <= 200 * points + possible, 200 * points + possible < 2 * possible * (value + 1))

    marks = [possible > 0, 0 <= earned, earned <= possible, is_percent(percent, earned)]
    prove("a paper's percent is between 0 and 100, for papers of any size", marks, And(0 <= percent, percent <= 100))
    prove("a paper's percent never falls when points are added",
          marks + [earned <= more, more <= possible, is_percent(next_percent, more)], percent <= next_percent)
    prove("100% means full marks, on any paper worth under 200 units (the largest is 120)",
          marks + [possible < 200, percent == 100], earned == possible)
    refute("100% means full marks, on a paper of any size", marks + [percent == 100], earned == possible)


def quiz_scores():
    quotes("lib/quiz/game.ts", "accuracy: state.answers.length ? Math.round((correct / state.answers.length) * 100) : 0")
    quotes("lib/quiz/types.ts", "export const quizLengths = [10, 20, 30] as const;")
    correct, answered, accuracy = Int("correct"), Int("answered"), Int("accuracy")
    run = [0 <= correct, correct <= answered, answered > 0,
           2 * answered * accuracy <= 200 * correct + answered, 200 * correct + answered < 2 * answered * (accuracy + 1)]
    prove("a quiz shows 100% only when every answer was right, up to 199 questions",
          run + [answered < 200, accuracy == 100], correct == answered)


def quiz_lives():
    quotes("lib/quiz/game.ts",
           'if (state.phase !== "question" || !question) return state;',
           ': state.lives < state.maxLives ? "life" : rewardCycle',
           'lives: reward === "life" ? state.lives + 1 : state.lives,',
           "lives: shieldUsed ? state.lives : Math.max(0, state.lives - 1),",
           "const lives = state.shield ? state.lives : Math.max(0, state.lives - 1);",
           "const finished = state.lives === 0 || state.index + 1 >= state.order.length;",
           '{ ...state, index: state.index + 1, phase: "question"')
    question, feedback, finished = 0, 1, 2
    names = ("lives", "index", "answers", "phase")
    lives, index, answers, phase = (Int(name) for name in names)
    lives2, index2, answers2, phase2 = (Int(f"{name}_after") for name in names)
    most, length = Int("max_lives"), Int("length")
    shield, rewarded = Bool("shield"), Bool("rewarded")

    def holds(lives, index, answers, phase):
        return And(
            0 <= lives, lives <= most, 0 <= index, index < length, question <= phase, phase <= finished,
            answers == index + If(phase == question, 0, 1),
            Implies(phase == question, lives > 0),
        )

    lost = If(shield, lives, If(lives > 0, lives - 1, 0))
    stay = And(lives2 == lives, index2 == index, answers2 == answers, phase2 == phase)
    right = And(phase == question, lives2 == If(And(rewarded, lives < most), lives + 1, lives),
                index2 == index, answers2 == answers + 1, phase2 == feedback)
    wrong = And(phase == question, lives2 == lost, index2 == index, answers2 == answers + 1, phase2 == feedback)
    miss = And(phase == question, lives2 == lost, index2 == index,
               If(lost > 0, And(answers2 == answers, phase2 == question), And(answers2 == answers + 1, phase2 == feedback)))
    over = Or(lives == 0, index + 1 >= length)
    go_on = And(phase == feedback, lives2 == lives, answers2 == answers,
                If(over, And(phase2 == finished, index2 == index), And(phase2 == question, index2 == index + 1)))
    prove("a new quiz run starts in a valid state", [most > 0, length > 0], holds(most, 0, 0, question))
    prove("every quiz action keeps it valid: lives in range, one answer per question, no question without a life",
          [most > 0, length > 0, holds(lives, index, answers, phase), Or(stay, right, wrong, miss, go_on)],
          holds(lives2, index2, answers2, phase2))
    prove("a quiz run cannot leave its end", [phase == finished, Or(stay, right, wrong, miss, go_on)], stay)
    prove("a quiz run ends: each Next moves on or finishes",
          [holds(lives, index, answers, phase), go_on], Or(phase2 == finished, index2 > index))


def regex(pattern):
    """A Z3 language for the small regular-expression syntax the routes use."""
    position = 0

    def alternatives():
        nonlocal position
        options = [sequence()]
        while position < len(pattern) and pattern[position] == "|":
            position += 1
            options.append(sequence())
        return Union(*options) if len(options) > 1 else options[0]

    def sequence():
        nonlocal position
        parts = [Re("")]
        while position < len(pattern) and pattern[position] not in "|)":
            parts.append(repeated())
        return Concat(*parts) if len(parts) > 1 else parts[0]

    def repeated():
        nonlocal position
        item = atom()
        if position < len(pattern) and pattern[position] in "*+?":
            item = {"*": Star, "+": Plus, "?": Option}[pattern[position]](item)
            position += 1
        counts = re.compile(r"\{(\d),(\d)\}").match(pattern, position)
        if counts:
            position = counts.end()
            item = Loop(item, int(counts[1]), int(counts[2]))
        return item

    def atom():
        nonlocal position
        character = pattern[position]
        position += 1
        if character == "(":
            if pattern.startswith("?:", position):
                position += 2
            inside = alternatives()
            assert pattern[position] == ")"
            position += 1
            return inside
        if character == "[":
            end = pattern.index("]", position)
            members = re.findall(r"(.)-(.)|(.)", pattern[position:end])
            position = end + 1
            ranges = [Range(low, high) if low else Re(single) for low, high, single in members]
            return Union(*ranges) if len(ranges) > 1 else ranges[0]
        if character == "\\":
            character = pattern[position]
            position += 1
            return Range("0", "9") if character == "d" else Re(character)
        assert character.isalnum() or character in "-/", character
        return Re(character)

    language = alternatives()
    assert position == len(pattern), pattern[position:]
    return language


def world_paths():
    source = (ROOT / "lib/express/routes.ts").read_text(encoding="utf-8")

    def constant(name):
        return regex(re.search(rf"^const {name} = /\^(.*)\$/;$", source, re.M).group(1))

    quotes("lib/express/routes.ts",
           'const segments = pathname.split("/").filter(Boolean);', 'if (segments[0] !== "express") return false;',
           "if (!match || order < 1 || region !== regionKey(order)) return null;",
           'if (node === "boss") return', 'path.length === 1 && path[0] === "chart"')
    quotes("lib/express/world/planets.ts", 'const pad = (value: number) => String(value).padStart(2, "0");')
    # A region is two or three digits, spelled as regionKey spells it: 01 to 99 with two, 100 to 999 with three.
    three_digits = Concat(Re("r"), Range("1", "9"), Range("0", "9"), Range("0", "9"))
    two_digits = Concat(Re("r"), Range("0", "9"), Range("0", "9"))
    region = Intersect(constant("regionSegment"), Union(three_digits, Intersect(two_digits, Complement(Re("r00")))))
    slash = Plus(Re("/"))
    node = Union(Re("boss"), constant("nodeSegment"))
    planet = Concat(constant("planetSegment"), Option(Concat(slash, region, Option(Concat(slash, node)))))
    parser = Concat(Star(Re("/")), Re("express"), Option(Concat(slash, Union(Re("chart"), planet))), Star(Re("/")))
    path = String("path")
    prove("the script that runs before the first paint and the app agree on every path that is a world screen",
          [], InRe(path, constant("worldScreenPattern")) == InRe(path, parser))


def windows():
    quotes("lib/tutor/prefs.ts",
           "const width = Math.min(Math.max(rect.width, 340), viewport.width - margin * 2);",
           "x: Math.min(Math.max(rect.x, margin), viewport.width - width - margin),")
    size, start, view = Real("size"), Real("start"), Real("viewport")

    def low(a, b):
        return If(a < b, a, b)

    def high(a, b):
        return If(a > b, a, b)

    for name, least in (("width", 340), ("height", 420)):
        kept = low(high(size, least), view - 24)
        at = low(high(start, 12), view - kept - 12)
        prove(f"the tutor window stays on any screen over 24px, by {name}",
              [view > 24], And(kept > 0, at >= 12, at + kept <= view - 12))

    quotes("components/express/world/stage/painted/backdrop.ts",
           "const aspect = width / Math.max(1, height);", "const across = Math.min(1, aspect);", "const down = Math.min(1, 1 / aspect);",
           "const centre = Math.min(1 - down / 2, Math.max(down / 2, FOCUS_WIDE));")
    aspect, inverse, focus = Real("aspect"), Real("inverse"), Real("focus")
    down = low(1, inverse)
    centre = low(1 - down / 2, high(down / 2, focus))
    prove("a painted backdrop never shows past its edge, on a screen of any shape",
          [aspect > 0, aspect * inverse == 1, 0 <= focus, focus <= 1],
          And(centre - down / 2 >= 0, centre + down / 2 <= 1))


def comets():
    quotes("components/express/world/stage/world-stage.ts",
           "float ahead = max(along, 0.0);", "exp(-perp * perp / (0.000003 + ahead * 0.00005))")
    along = Real("along")
    ahead = If(along > 0, along, 0)
    prove("a comet's tail never divides by zero or a negative width", [], 3 + ahead * 50 > 0)
    refute("the same holds without the clamp, as before the fix", [], 3 + along * 50 > 0)


def scrambles():
    quotes("lib/quiz/deck.ts", "tiles.push(...tiles.splice(tiles.indexOf(real[0]), 1));")
    first, rest = String("first"), String("rest")
    for length in range(1, 4):
        prove(f"moving the first tile to the end breaks a solved sentence, unless it only repeats that tile ({length} characters)",
              [Length(first) == length, Length(rest) == length, Distinct(first, rest)],
              Concat(first, rest) != Concat(rest, first))


if __name__ == "__main__":
    for group in (world_scores, quiz_scores, quiz_lives, world_paths, windows, comets, scrambles):
        group()
    sys.exit(f"{failures} claim(s) not settled as expected" if failures else 0)
