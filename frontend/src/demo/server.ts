/**
 * A pretend backend for the website's demo.
 *
 * It lives in the visitor's browser: no account, no password, and nothing is
 * sent or saved. Every visitor starts from the same sample progress. The rules
 * follow backend/app/services, but only as far as the demo needs.
 */
import { shuffleArray } from "@/lib/utils";
import type { Friend, Friends } from "@/src/types/games";
import type { CheckAnswer } from "@/src/types/levels";
import lists from "./words.json";

// Not the id of any real player.
const MY_ID = -1;
const FULL_REWARD = 50;
const CLUE_COST = 10;
const CARDS_PER_ROUND = 10;
const CHECK_LENGTH = 10;
const WORDS_TO_MOVE_UP = 30;
const DAY_MS = 24 * 60 * 60 * 1000;
const TIERS: Record<string, [number, number]> = {
  new: [0, 0],
  bronze: [1, 3],
  silver: [4, 7],
  gold: [8, 10],
};
const LEVEL_NAMES = [
  "Newcomer",
  "Explorer",
  "Storyteller",
  "Traveler",
  "Thinker",
  "Debater",
  "Critic",
  "Scholar",
  "Expert",
  "Wordmaster",
];

/** Shown to the player as it is. */
class PlayerError extends Error {}

const difficulty = (level: number) =>
  level <= 3 ? "beginner" : level <= 6 ? "intermediate" : "advanced";

const LISTS = lists.map(({ words, ...list }, index) => ({
  ...list,
  id: index + 1,
  difficultyLevel: difficulty(list.level),
  wordCount: words.length,
}));

const WORDS = lists.flatMap(({ words, level }, listIndex) =>
  words.map((word, index) => ({
    ...word,
    id: listIndex * 100 + index + 1,
    listId: listIndex + 1,
    level,
    difficultyLevel: difficulty(level),
    tags: [] as string[],
  }))
);
type DemoWord = (typeof WORDS)[number];

const findWord = (id: number) => {
  const word = WORDS.find((word) => word.id === Number(id));
  if (!word) throw new PlayerError("That word is gone. Try the next one.");
  return word;
};

const RIVALS = [
  { id: 101, username: "maya_reads", words: 41, streak: 23, diamonds: 910 },
  { id: 102, username: "jonah.k", words: 36, streak: 9, diamonds: 655 },
  { id: 103, username: "priya_w", words: 27, streak: 14, diamonds: 430 },
  { id: 104, username: "sam-the-scholar", words: 18, streak: 3, diamonds: 210 },
];
const person = (id: number, username: string): Friend => ({
  id,
  username,
  profilePictureUrl: null,
});

/** Right answers to know and to use each word, for the first 40 words. */
const SAMPLE_SCORES: [number, number][] = [
  [5, 4], [3, 2], [5, 5], [1, 1], [4, 2], [5, 3], [2, 0], [3, 3], [5, 5], [0, 0],
  [4, 1], [5, 4], [1, 0], [3, 2], [5, 3], [2, 1], [4, 3], [5, 5], [1, 1], [0, 0],
  [3, 1], [5, 3], [2, 1], [4, 2], [1, 0], [5, 4], [3, 3], [0, 0], [2, 0], [4, 1],
  [5, 3], [1, 1], [3, 2], [4, 4], [2, 1], [0, 0], [1, 0], [3, 1], [2, 1], [0, 0],
];

type Progress = {
  recognitionMasteryScore: number;
  usageMasteryScore: number;
  practiceCount: number;
  successCount: number;
  numberOfTimesToPractice: number;
  /** Newest first in the collection. */
  updated: number;
};

const freshStart = () => ({
  user: {
    id: MY_ID,
    email: "demo@example.com",
    username: "demo_player",
    firstName: "Demo",
    lastName: "Player",
    profilePictureUrl: null,
    bio: "Here for the diamonds.",
  } as Record<string, unknown>,
  preferences: {
    userId: MY_ID,
    dailyWordGoal: 10,
    dailyPracticeTimeGoal: 15,
    difficultyLevel: "intermediate",
    notificationsEnabled: false,
    notificationType: "daily",
    theme: "light",
    profileBackgroundColor: "#6C4CF1",
    timeZone: "UTC",
    wordLevel: 6,
  },
  diamonds: 480,
  accuracy: 84,
  practiced: 4,
  practiceTime: 6,
  learnedAtLevel: 24,
  progress: new Map<number, Progress>(
    SAMPLE_SCORES.map(([know, use], index) => [
      WORDS[index].id,
      {
        recognitionMasteryScore: know,
        usageMasteryScore: use,
        practiceCount: know + use + (know ? 1 : 0),
        successCount: know + use,
        numberOfTimesToPractice: Math.max(0, 5 - know),
        updated: (index * 7) % SAMPLE_SCORES.length,
      },
    ])
  ),
  myLists: new Map<number, boolean>([
    [1, true],
    [2, false],
    [3, true],
    [4, false],
  ]),
  friends: {
    friends: RIVALS.slice(0, 3).map(({ id, username }) => person(id, username)),
    incoming: [person(105, "leo_b")],
    outgoing: [],
  } as Friends,
  blocked: [] as Friend[],
  guesses: [] as string[],
  heistDone: false,
  heistSolved: false,
  heistReward: 0,
  faked: new Set<number>(),
});

let state = freshStart();
let clock = 1000;
let nextFriendId = 200;

export const reset = () => {
  state = freshStart();
};

const points = (progress: Progress) =>
  Math.min(progress.recognitionMasteryScore, 5) +
  Math.min(progress.usageMasteryScore, 5);

const describeWord = ({ quizzes, listId, ...word }: DemoWord) => {
  const progress = state.progress.get(word.id);
  return {
    ...word,
    wordProgress: progress && { ...progress, userId: MY_ID, wordId: word.id },
  };
};

const describeList = (list: (typeof LISTS)[number]) => ({
  ...list,
  words: WORDS.filter((word) => word.listId === list.id).map(describeWord),
  inUsersBank: state.myLists.has(list.id),
  isFavorite: state.myLists.get(list.id) ?? false,
});

const findList = (id: string) => {
  const list = LISTS.find((list) => list.id === Number(id));
  if (!list) throw new PlayerError("That list is gone.");
  return list;
};

const page = <T>(items: T[], query: URLSearchParams) => {
  const number = Number(query.get("page") ?? 1);
  const perPage = Number(query.get("per_page") ?? 10);
  return {
    items: items.slice((number - 1) * perPage, number * perPage),
    pageInfo: {
      page: number,
      perPage,
      totalItems: items.length,
      totalPages: Math.ceil(items.length / perPage),
    },
  };
};

const describeMe = () => {
  const all = [...state.progress.values()];
  const learned = all.filter((word) => word.successCount > 0).length;
  return {
    ...state.user,
    preferences: { ...state.preferences },
    userStats: {
      totalWordsLearned: learned,
      currentStreak: 12,
      longestStreak: 21,
      streak: 12,
      totalPracticeTime: 340 + state.practiceTime,
      averageAccuracy: state.accuracy,
      diamonds: state.diamonds,
      lastActive: new Date().toISOString(),
      dailyProgress: {
        wordsPracticed: state.practiced,
        dailyWordGoal: state.preferences.dailyWordGoal,
        practiceTime: state.practiceTime,
        dailyPracticeTimeGoal: state.preferences.dailyPracticeTimeGoal,
      },
      learningInsights: {
        wordsMastered: all.filter((word) => word.recognitionMasteryScore >= 5)
          .length,
        accuracy: state.accuracy,
      },
    },
  };
};

const describeLevel = () => ({
  level: state.preferences.wordLevel,
  name: LEVEL_NAMES[state.preferences.wordLevel - 1],
  topLevel: LEVEL_NAMES.length,
  learned: state.learnedAtLevel,
  needed: WORDS_TO_MOVE_UP,
});

const save = (word: DemoWord, change: Partial<Progress>) => {
  const before = state.progress.get(word.id) ?? {
    recognitionMasteryScore: 0,
    usageMasteryScore: 0,
    practiceCount: 0,
    successCount: 0,
    numberOfTimesToPractice: 5,
    updated: 0,
  };
  const after = { ...before, ...change, updated: ++clock };
  state.progress.set(word.id, after);
  state.practiced += 1;

  const firstTime = before.successCount === 0 && after.successCount > 0;
  if (!firstTime || word.level < state.preferences.wordLevel) return;
  state.learnedAtLevel += 1;
  if (
    state.learnedAtLevel >= WORDS_TO_MOVE_UP &&
    state.preferences.wordLevel < LEVEL_NAMES.length
  ) {
    state.preferences.wordLevel += 1;
    state.learnedAtLevel = 0;
  }
};

/** Puts a word in the collection; getting it right earns it a point. */
const collect = (
  word: DemoWord,
  right: boolean,
  score: "recognitionMasteryScore" | "usageMasteryScore"
) => {
  const before = state.progress.get(word.id);
  const point = right ? 1 : 0;
  save(word, {
    practiceCount: (before?.practiceCount ?? 0) + 1,
    successCount: (before?.successCount ?? 0) + point,
    [score]: Math.min((before?.[score] ?? 0) + point, 5),
  });
};

// WORD HEIST

const today = () => Math.floor(Date.now() / DAY_MS);

const heistWord = () => {
  // A fresh word every day, out of the medium ones.
  const words = WORDS.filter(({ level }) => level >= 5 && level <= 6);
  return words[(today() * 7) % words.length];
};

const heistClues = (word: DemoWord) => {
  const { word: text } = word;
  const stem = /[ey]$/.test(text) && text.length > 3 ? text.slice(0, -1) : text;
  const hide = (clue: string) =>
    clue.replace(new RegExp(`\\b${stem}\\w*`, "gi"), "_____");
  const ends = `Starts with ${text[0].toUpperCase()} and ends with ${text
    .slice(-1)
    .toUpperCase()}`;
  return [
    { kind: "opposite", text: hide(word.antonyms.join(", ")) },
    { kind: "similar", text: hide(word.synonyms.join(", ")) },
    { kind: "sentence", text: hide(word.examples[0] ?? "") },
    { kind: "meaning", text: hide(word.definition) },
    { kind: "letters", text: ends },
  ].filter((clue) => clue.text);
};

const describeHeist = () => {
  const word = heistWord();
  const clues = heistClues(word);
  const { guesses, heistDone, heistSolved, heistReward } = state;
  return {
    day: new Date(today() * DAY_MS).toISOString().slice(0, 10),
    nextAt: new Date((today() + 1) * DAY_MS).toISOString(),
    clues: heistDone ? clues : clues.slice(0, guesses.length + 1),
    totalClues: clues.length,
    letters: word.word.length,
    guesses,
    finished: heistDone,
    solved: heistSolved,
    reward: heistReward,
    nextReward: heistDone ? 0 : heistPrize(),
    solvers: 127 + (heistSolved ? 1 : 0),
    word: heistDone ? describeWord(word) : null,
  };
};

const heistPrize = () =>
  Math.max(CLUE_COST, FULL_REWARD - CLUE_COST * state.guesses.length);

const guessHeist = ({ guess }: { guess: string }) => {
  if (state.heistDone)
    throw new PlayerError("You already finished today's heist.");
  const word = heistWord();
  const text = guess.trim().toLowerCase();
  if (text && state.guesses.includes(text))
    throw new PlayerError("You already tried that word.");
  const solved = text === word.word.toLowerCase();
  const reward = solved ? heistPrize() : 0;
  state.guesses = [...state.guesses, text];
  if (solved || state.guesses.length >= heistClues(word).length) {
    state.heistDone = true;
    state.heistSolved = solved;
    state.heistReward = reward;
    state.diamonds += reward;
    collect(word, solved, "usageMasteryScore");
  }
  return describeHeist();
};

// FAKE OR FACT

const otherMeanings = (word: DemoWord, count: number) =>
  shuffleArray(
    WORDS.filter(
      (other) =>
        other.id !== word.id &&
        // A close meaning would make the card unfair.
        ![other.word, ...other.synonyms].some((text) =>
          [word.word, ...word.synonyms].includes(text)
        )
    )
  )
    // The same kind of word first, so grammar doesn't give it away.
    .sort(
      (a, b) =>
        Number(b.partOfSpeech === word.partOfSpeech) -
        Number(a.partOfSpeech === word.partOfSpeech)
    )
    .slice(0, count)
    .map((other) => other.definition);

const fakeCard = (word: DemoWord, definition: string) => ({
  wordId: word.id,
  word: word.word,
  partOfSpeech: word.partOfSpeech,
  definition,
});

const fakesRound = () =>
  shuffleArray(WORDS)
    .slice(0, CARDS_PER_ROUND)
    .map((word) =>
      fakeCard(
        word,
        (Math.random() < 0.5 && otherMeanings(word, 1)[0]) || word.definition
      )
    );

const answerFake = (body: {
  wordId: number;
  definition: string;
  saidFact: boolean;
}) => {
  const word = findWord(body.wordId);
  const fact = body.definition === word.definition;
  const correct = body.saidFact === fact;
  if (correct) state.diamonds += 1;
  collect(word, correct, "recognitionMasteryScore");
  return {
    correct,
    fact,
    definition: word.definition,
    author: null,
    authorId: null,
    fakeId: null,
    reward: correct ? 1 : 0,
  };
};

const wordToFake = () => {
  const word = WORDS.find(({ id }) => !state.faked.has(id));
  return word ? fakeCard(word, word.definition) : null;
};

const writeFake = (body: { wordId: number; definition: string }) => {
  const word = findWord(body.wordId);
  if (body.definition.toLowerCase().includes(word.word.toLowerCase()))
    throw new PlayerError("Don't use the word itself.");
  state.faked.add(word.id);
  return wordToFake();
};

// PRACTICE AND LEVELS

const dailyQuiz = () => {
  const score = ({ id }: DemoWord) =>
    state.progress.get(id)?.recognitionMasteryScore;
  const learning = WORDS.filter((word) => (score(word) ?? 5) < 5);
  const unseen = WORDS.filter((word) => score(word) === undefined);
  const goal = state.preferences.dailyWordGoal;
  // Half reviews and half new words, while there are enough of both.
  const reviews = shuffleArray(learning).slice(0, Math.ceil(goal / 2));
  const words = [...reviews, ...shuffleArray(unseen)].slice(0, goal);
  return shuffleArray(words.length ? words : WORDS.slice(0, goal)).map(
    (word) => ({
      ...describeWord(word),
      quiz: {
        ...shuffleArray(word.quizzes)[0],
        id: word.id,
        wordId: word.id,
      },
    })
  );
};

const checkLevel = ({ answers }: { answers: CheckAnswer[] }) => {
  const clamp = (level: number) => Math.max(1, Math.min(10, level));
  const levels = [4];
  answers.forEach(({ wordId, answer }, index) => {
    const step = index < 2 ? 2 : 1;
    const right = findWord(wordId).definition === answer;
    levels.push(clamp(levels[index] + (right ? step : -step)));
  });
  const step = { total: CHECK_LENGTH, question: null, result: null };
  if (answers.length < CHECK_LENGTH) {
    const asked = answers.map(({ wordId }) => wordId);
    const wanted = levels[answers.length];
    const [word] = shuffleArray(
      WORDS.filter(({ id }) => !asked.includes(id))
    ).sort((a, b) => Math.abs(a.level - wanted) - Math.abs(b.level - wanted));
    return {
      ...step,
      number: answers.length + 1,
      question: {
        wordId: word.id,
        word: word.word,
        options: shuffleArray([word.definition, ...otherMeanings(word, 3)]),
      },
    };
  }
  const last = levels.slice(-5);
  state.preferences.wordLevel = clamp(
    Math.round(last.reduce((sum, level) => sum + level, 0) / last.length)
  );
  state.learnedAtLevel = 0;
  return { ...step, number: CHECK_LENGTH, result: describeLevel() };
};

// COLLECTION, LISTS AND PEOPLE

const collection = (query: URLSearchParams) => {
  const [low, high] = TIERS[query.get("tier") ?? ""] ?? [0, 10];
  const search = (query.get("search") ?? "").toLowerCase();
  const cards = WORDS.flatMap((word) => {
    const progress = state.progress.get(word.id);
    return progress ? [{ word, progress }] : [];
  })
    .filter(({ word, progress }) => {
      const total = points(progress);
      return total >= low && total <= high && word.word.includes(search);
    })
    .sort((a, b) => b.progress.updated - a.progress.updated);
  return page(cards.map(({ word }) => describeWord(word)), query);
};

const matching = (query: URLSearchParams) => {
  const search = (query.get("search_query") ?? "").toLowerCase();
  return LISTS.filter(({ name, description }) =>
    `${name} ${description}`.toLowerCase().includes(search)
  ).map(describeList);
};

const myLists = (query: URLSearchParams) => {
  const filter = query.get("filter_by");
  return matching(query)
    .filter(
      ({ inUsersBank, isFavorite, words }) =>
        inUsersBank &&
        (filter !== "favorites" || isFavorite) &&
        (filter !== "completed" ||
          words.every(
            ({ wordProgress }) =>
              (wordProgress?.recognitionMasteryScore ?? 0) >= 5
          ))
    )
    .sort((a, b) => a.name.localeCompare(b.name));
};

const addList = ({ listId }: { listId: string }) => {
  const { id } = findList(listId);
  state.myLists.set(id, false);
  for (const word of WORDS)
    if (word.listId === id && !state.progress.has(word.id))
      state.progress.set(word.id, {
        recognitionMasteryScore: 0,
        usageMasteryScore: 0,
        practiceCount: 0,
        successCount: 0,
        numberOfTimesToPractice: 5,
        updated: 0,
      });
  return null;
};

const leaderboard = () => {
  const me = describeMe();
  return [
    ...RIVALS,
    {
      id: MY_ID,
      username: String(state.user.username),
      words: me.userStats.totalWordsLearned,
      streak: 12,
      diamonds: state.diamonds,
    },
  ]
    .filter(({ id }) => !state.blocked.some((player) => player.id === id))
    .sort((a, b) => b.words - a.words)
    .map(({ words, streak, diamonds, ...player }) => ({
      ...player,
      profilePictureUrl: null,
      totalWordsLearned: words,
      totalStreak: streak,
      totalDiamonds: diamonds,
    }));
};

/** Takes someone off every friends list, and hands them back. */
const removePerson = (id: number) => {
  const { friends, incoming, outgoing } = state.friends;
  const others = (people: Friend[]) =>
    people.filter((person) => person.id !== id);
  state.friends = {
    friends: others(friends),
    incoming: others(incoming),
    outgoing: others(outgoing),
  };
  return [...friends, ...incoming, ...outgoing].find(
    (person) => person.id === id
  );
};

const addFriend = ({ username }: { username: string }) => {
  const { friends, incoming, outgoing } = state.friends;
  const known = [...friends, ...incoming, ...outgoing];
  if (known.some((friend) => friend.username === username))
    throw new PlayerError("They're already on your list.");
  const rival = RIVALS.find((rival) => rival.username === username);
  state.friends = {
    ...state.friends,
    outgoing: [...outgoing, person(rival?.id ?? nextFriendId++, username)],
  };
  return state.friends;
};

const acceptFriend = (id: number) => {
  const friend = removePerson(id);
  if (friend)
    state.friends = {
      ...state.friends,
      friends: [...state.friends.friends, friend],
    };
  return state.friends;
};

const block = ({ userId }: { userId: number }) => {
  const rival = RIVALS.find(({ id }) => id === userId);
  const player =
    removePerson(userId) ?? person(userId, rival?.username ?? "player");
  state.blocked = [...state.blocked, player];
  return state.blocked;
};

const updateMe = ({
  preferences,
  ...changes
}: {
  preferences?: Partial<typeof state.preferences>;
}) => {
  Object.assign(state.user, changes);
  Object.assign(state.preferences, preferences);
  return describeMe();
};

type Handler = (request: {
  /** The parts of the address that match (…) in the route. */
  parts: string[];
  query: URLSearchParams;
  body: any;
}) => unknown;

const ROUTES: [string, RegExp, Handler][] = [
  ["GET", /^\/users\/me$/, describeMe],
  ["PATCH", /^\/users\/me$/, ({ body }) => updateMe(body)],
  // Ends the demo; the app then signs out.
  ["DELETE", /^\/users\/me$/, () => null],
  ["GET", /^\/users\/top-five-users$/, leaderboard],
  ["GET", /^\/users\/progress\/words$/, ({ query }) => collection(query)],
  [
    "PUT",
    /^\/users\/progress\/words\/(\d+)$/,
    ({ parts, body }) => {
      const { wordId, lastPracticed, ...change } = body;
      save(findWord(Number(parts[0])), change);
      return null;
    },
  ],
  [
    "PUT",
    /^\/users\/stats\/diamonds\/(\d+)$/,
    ({ parts }) => {
      state.diamonds += Number(parts[0]);
      return null;
    },
  ],
  [
    "PUT",
    /^\/users\/stats$/,
    ({ body }) => {
      state.accuracy = body.average_accuracy ?? state.accuracy;
      return null;
    },
  ],
  [
    "POST",
    /^\/users\/practice-session$/,
    ({ query }) => {
      state.practiceTime += Number(query.get("practice_time") ?? 0);
      return null;
    },
  ],
  ["GET", /^\/users\/lists$/, ({ query }) => myLists(query)],
  ["POST", /^\/users\/lists$/, ({ body }) => addList(body)],
  [
    "PUT",
    /^\/users\/lists\/(\d+)$/,
    ({ parts, body }) => {
      state.myLists.set(Number(parts[0]), body.isFavorite);
      return null;
    },
  ],
  [
    "DELETE",
    /^\/users\/lists\/(\d+)$/,
    ({ parts }) => {
      state.myLists.delete(Number(parts[0]));
      return null;
    },
  ],
  ["GET", /^\/lists\/$/, ({ query }) => page(matching(query), query)],
  ["GET", /^\/lists\/(\d+)$/, ({ parts }) => describeList(findList(parts[0]))],
  ["GET", /^\/quizzes\/daily-quiz$/, dailyQuiz],
  ["GET", /^\/heist\/today$/, describeHeist],
  ["POST", /^\/heist\/guess$/, ({ body }) => guessHeist(body)],
  ["GET", /^\/levels\/me$/, describeLevel],
  ["POST", /^\/levels\/check$/, ({ body }) => checkLevel(body)],
  ["POST", /^\/levels\/skip$/, describeLevel],
  ["GET", /^\/fakes\/round$/, fakesRound],
  ["POST", /^\/fakes\/answer$/, ({ body }) => answerFake(body)],
  ["GET", /^\/fakes\/write$/, wordToFake],
  ["POST", /^\/fakes\/write$/, ({ body }) => writeFake(body)],
  ["GET", /^\/friends\/$/, () => state.friends],
  ["POST", /^\/friends\/$/, ({ body }) => addFriend(body)],
  [
    "POST",
    /^\/friends\/(\d+)\/accept$/,
    ({ parts }) => acceptFriend(Number(parts[0])),
  ],
  [
    "DELETE",
    /^\/friends\/(\d+)$/,
    ({ parts }) => {
      removePerson(Number(parts[0]));
      return state.friends;
    },
  ],
  ["GET", /^\/safety\/blocks$/, () => state.blocked],
  ["POST", /^\/safety\/blocks$/, ({ body }) => block(body)],
  [
    "DELETE",
    /^\/safety\/blocks\/(\d+)$/,
    ({ parts }) =>
      (state.blocked = state.blocked.filter(
        ({ id }) => id !== Number(parts[0])
      )),
  ],
  ["POST", /^\/safety\/reports$/, () => null],
];

const run = (path: string, { method = "GET", body }: RequestInit) => {
  const [address, search] = path.split("?");
  for (const [verb, pattern, handler] of ROUTES) {
    const match = verb === method && address.match(pattern);
    if (match)
      return handler({
        parts: match.slice(1),
        query: new URLSearchParams(search),
        body: typeof body === "string" ? JSON.parse(body) : body,
      });
  }
  throw new PlayerError("That isn't part of the demo.");
};

export const answer = (path: string, options: RequestInit = {}): Response => {
  try {
    return Response.json({ success: true, payload: run(path, options) });
  } catch (error) {
    if (!(error instanceof PlayerError)) throw error;
    return Response.json({ success: false, message: error.message });
  }
};
