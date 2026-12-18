import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const { FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY } = process.env;
if (!FIREBASE_PROJECT_ID || !FIREBASE_CLIENT_EMAIL || !FIREBASE_PRIVATE_KEY) {
  console.error("Missing Firebase env vars. Run: npm run seed:content");
  process.exit(1);
}

if (getApps().length === 0) {
  initializeApp({
    credential: cert({
      projectId: FIREBASE_PROJECT_ID,
      clientEmail: FIREBASE_CLIENT_EMAIL,
      privateKey: FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
    }),
  });
}

const db = getFirestore();
db.settings({ ignoreUndefinedProperties: true });

const topics = [
  {
    slug: "javascript",
    title: "JavaScript",
    category: "Programming Fundamentals",
    description: "How JavaScript runs, from the call stack to async code.",
    order: 1,
  },
];

const concepts = [
  {
    slug: "event-loop",
    topicSlug: "javascript",
    title: "The JavaScript Event Loop",
    difficulty: "intermediate",
    order: 1,
    dimensions: {
      what: "The event loop is the mechanism that lets JavaScript, which runs on a single thread, handle asynchronous work without blocking. It repeatedly checks whether the call stack is empty and, if so, moves the next queued callback onto it.",
      why: "JavaScript has one main thread. Without an event loop, a slow network request or timer would freeze the whole page. The event loop lets the runtime wait for I/O in the background and run your callback when the result is ready.",
      howItWorks: "Synchronous code runs on the call stack. Async APIs (timers, fetch, DOM events) hand their callbacks to the browser or Node.js runtime. When the stack is empty, the event loop first drains the microtask queue (promise callbacks, queueMicrotask), then takes one macrotask (setTimeout, I/O callbacks) and repeats.",
      whereUsed: "Any UI that must stay responsive while fetching data, Node.js servers handling many requests without threads per request, and debugging why a setTimeout(fn, 0) runs after a resolved Promise.",
      comparisons: "Multi-threaded models (Java, Go) run work in parallel on several threads. JavaScript achieves concurrency on one thread by never blocking the stack. Microtasks (promises) always run before the next macrotask (setTimeout), even with zero delay.",
      commonMistakes: [
        "Assuming setTimeout(fn, 0) runs immediately. It runs only after the current stack and all microtasks finish.",
        "Running heavy synchronous loops in the main thread, which freezes rendering and input.",
        "Thinking async/await creates a new thread. It only pauses the function and resumes it later on the same thread.",
      ],
      interviewMastery: {
        beginner: [
          "What is the difference between synchronous and asynchronous code in JavaScript?",
          "Why does JavaScript need an event loop if it is single-threaded?",
        ],
        intermediate: [
          "What is the order of execution between a Promise.then callback and a setTimeout callback?",
          "What is the difference between the microtask queue and the macrotask queue?",
        ],
        advanced: [
          "What happens to the event loop if a synchronous function runs for 3 seconds? How would you diagnose it?",
          "How does the event loop differ between browsers and Node.js?",
        ],
        followUps: [
          "Walk me through what prints for: console.log(1); setTimeout(() => console.log(2)); Promise.resolve().then(() => console.log(3)); console.log(4);",
          "How would you move heavy computation off the main thread?",
        ],
      },
    },
  },
];

const batch = db.batch();
for (const topic of topics) {
  batch.set(db.collection("topics").doc(topic.slug), topic);
}
for (const concept of concepts) {
  batch.set(db.collection("concepts").doc(concept.slug), concept);
}
await batch.commit();

console.log(`Seeded ${topics.length} topic(s) and ${concepts.length} concept(s).`);
