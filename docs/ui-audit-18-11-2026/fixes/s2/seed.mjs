export async function waitForLearnerDatabase(page) {
  for (let i = 0; i < 40; i++) {
    const ready = await page.evaluate(async () => {
      try {
        const listed = (await indexedDB.databases()).some(
          (d) => d.name === "chinese-learning-v1" && (d.version ?? 0) >= 9
        );
        if (!listed) return false;
        const db = await new Promise((res) => {
          const req = indexedDB.open("chinese-learning-v1");
          req.onsuccess = () => res(req.result);
          req.onerror = () => res(null);
        });
        if (!db) return false;
        const ok = db.objectStoreNames.contains("worldNodes") && db.objectStoreNames.contains("quizResults");
        db.close();
        return ok;
      } catch {
        return false;
      }
    });
    if (ready) return;
    await page.waitForTimeout(200);
  }
  throw new Error("Timed out waiting for chinese-learning-v1 IndexedDB v9+");
}

export async function seedAll(page, corpusRevision) {
  const now = new Date().toISOString();
  const card = {
    due: new Date(0),
    stability: 0,
    difficulty: 0,
    elapsed_days: 0,
    scheduled_days: 0,
    reps: 0,
    lapses: 0,
    state: 0,
    learning_steps: 0,
  };
  await page.evaluate(
    async ({ now, card, rev }) => {
      const db = await new Promise((res, rej) => {
        const req = indexedDB.open("chinese-learning-v1");
        req.onsuccess = () => res(req.result);
        req.onerror = () => rej(req.error);
      });
      const stores = [
        "lessonProgress",
        "writingAttempts",
        "studyMarks",
        "studyDestinations",
        "reviewCards",
        "quizResults",
        "worldNodes",
      ];
      await new Promise((res, rej) => {
        const tx = db.transaction(stores, "readwrite");
        tx.objectStore("lessonProgress").put({
          lessonId: "dc2-ec1-l01",
          lessonNumber: 1,
          lastSectionId: "dc2-ec1-l01-s03",
          completedSectionIds: ["dc2-ec1-l01-s01", "dc2-ec1-l01-s02"],
          updatedAt: now,
        });
        tx.objectStore("lessonProgress").put({
          lessonId: "dc2-ec1-l02",
          lessonNumber: 2,
          lastSectionId: "dc2-ec1-l02-s01",
          completedSectionIds: ["dc2-ec1-l02-s01"],
          updatedAt: now,
        });
        tx.objectStore("writingAttempts").put({
          id: "wa-1",
          character: "你",
          sourceItemId: "dc2-ec1-l01-v001",
          startedAt: now,
          completedAt: now,
          totalMistakes: 0,
          totalStrokes: 7,
          mode: "quiz",
          hintCount: 0,
          completed: true,
        });
        tx.objectStore("writingAttempts").put({
          id: "wa-2",
          character: "好",
          sourceItemId: "dc2-ec1-l01-v002",
          startedAt: now,
          completedAt: now,
          totalMistakes: 2,
          totalStrokes: 6,
          mode: "quiz",
          hintCount: 0,
          completed: true,
        });
        tx.objectStore("writingAttempts").put({
          id: "wa-3",
          character: "吗",
          sourceItemId: "dc2-ec1-l01-v003",
          startedAt: now,
          completedAt: now,
          totalMistakes: 0,
          totalStrokes: 6,
          mode: "quiz",
          hintCount: 0,
          completed: true,
        });
        for (const id of ["dc2-ec1-l01-v001", "dc2-ec1-l01-s01", "character:你"]) {
          tx.objectStore("studyMarks").put({
            id,
            studied: id !== "character:你",
            flagged: true,
            updatedAt: now,
          });
        }
        tx.objectStore("studyDestinations").put({
          id: "lesson",
          href: "/lessons/1#dc2-ec1-l01-s03",
          label: "Lesson 1 · 你好",
          position: 0,
          updatedAt: now,
        });
        tx.objectStore("studyDestinations").put({
          id: "express",
          href: "/express/words/dc2-ec1/1",
          label: "Chapter 1 words",
          position: 120,
          updatedAt: now,
        });
        tx.objectStore("reviewCards").put({
          id: "rec-0",
          sourceItemId: "dc2-ec1-l01-v001",
          kind: "recognition",
          front: "你",
          back: "nǐ\nyou",
          corpusRevision: rev,
          card,
          due: 0,
          algorithmVersion: "test",
        });
        tx.objectStore("reviewCards").put({
          id: "rec-1",
          sourceItemId: "dc2-ec1-l01-v002",
          kind: "recognition",
          front: "好",
          back: "hǎo\ngood, fine",
          corpusRevision: rev,
          card,
          due: 0,
          algorithmVersion: "test",
        });
        tx.objectStore("quizResults").put({
          id: "qr-1",
          mode: "choice",
          difficulty: "medium",
          chapters: [1],
          length: 10,
          lives: 5,
          score: 1240,
          correct: 9,
          answered: 10,
          bestStreak: 6,
          outcome: "cleared",
          missedWordIds: [],
          finishedAt: now,
        });
        tx.objectStore("quizResults").put({
          id: "qr-2",
          mode: "flashcards",
          difficulty: "easy",
          chapters: [1, 2],
          length: 10,
          lives: 5,
          score: 850,
          correct: 8,
          answered: 10,
          bestStreak: 4,
          outcome: "cleared",
          missedWordIds: [],
          finishedAt: now,
        });
        tx.objectStore("worldNodes").put({
          id: "hsk-1-r01-l1",
          planetId: "hsk-1",
          regionId: "hsk-1-r01",
          kind: "level",
          done: true,
          stars: 3,
          attempts: 1,
          updatedAt: now,
        });
        tx.objectStore("worldNodes").put({
          id: "hsk-1-r01-l2",
          planetId: "hsk-1",
          regionId: "hsk-1-r01",
          kind: "level",
          done: true,
          stars: 1,
          attempts: 2,
          updatedAt: now,
        });
        tx.objectStore("worldNodes").put({
          id: "hsk-1-r01-a1",
          planetId: "hsk-1",
          regionId: "hsk-1-r01",
          kind: "assessment",
          bestScore: 85,
          attempts: 1,
          updatedAt: now,
        });
        tx.objectStore("worldNodes").put({
          id: "hsk-1-r02-boss",
          planetId: "hsk-1",
          regionId: "hsk-1-r02",
          kind: "boss",
          bestScore: 90,
          attempts: 1,
          updatedAt: now,
        });
        tx.oncomplete = () => res();
        tx.onerror = () => rej(tx.error);
      });
      db.close();
    },
    { now, card, rev: corpusRevision }
  );
}
