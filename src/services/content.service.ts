import type { Query } from "firebase-admin/firestore";
import { AppError } from "@/lib/errors";
import { conceptsRef, topicsRef } from "@/lib/firestore/collections";
import type { Concept, ListTopicsQuery, Topic } from "@/lib/validation/content.schema";

export interface TopicPage {
  items: Topic[];
  nextCursor: string | null;
}

/**
 * Cursor pagination over topics. The cursor is the last topic's slug.
 * Requires a composite index on (category, order) when filtering by category.
 */
export async function listTopics(input: ListTopicsQuery): Promise<TopicPage> {
  let query: Query = topicsRef();

  if (input.category) {
    query = query.where("category", "==", input.category);
  }
  query = query.orderBy("order");

  if (input.cursor) {
    const cursorSnap = await topicsRef().doc(input.cursor).get();
    if (!cursorSnap.exists) {
      throw new AppError(400, "INVALID_CURSOR", "Cursor does not match any topic.");
    }
    query = query.startAfter(cursorSnap);
  }

  const snap = await query.limit(input.limit).get();
  const items = snap.docs.map((doc) => doc.data() as Topic);
  const lastDoc = snap.docs[snap.docs.length - 1];

  // A full page means there may be more results. A short page means we're at the end.
  const nextCursor = snap.docs.length === input.limit && lastDoc ? lastDoc.id : null;

  return { items, nextCursor };
}

export async function listConceptsByTopic(topicSlug: string): Promise<Concept[]> {
  const snap = await conceptsRef()
    .where("topicSlug", "==", topicSlug)
    .orderBy("order")
    .limit(50)
    .get();
  return snap.docs.map((doc) => doc.data() as Concept);
}

export async function getConceptBySlug(slug: string): Promise<Concept> {
  const snap = await conceptsRef().doc(slug).get();
  if (!snap.exists) {
    throw new AppError(404, "NOT_FOUND", "Concept not found.");
  }
  return snap.data() as Concept;
}
