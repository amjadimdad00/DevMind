import {
  buildTutorSystemPrompt,
  type ExplanationLanguage,
} from "@/lib/ai/prompts/tutor.prompts";
import { enforceDailyQuota } from "@/lib/ai/quota";
import { runChat } from "@/lib/ai/router";
import type { ChatMessage } from "@/lib/ai/types";

interface TutorChatInput {
  userId: string;
  messages: Pick<ChatMessage, "role" | "content">[];
  language: ExplanationLanguage;
}

export async function tutorChat({
  userId,
  messages,
  language,
}: TutorChatInput) {
  await enforceDailyQuota(userId);

  const result = await runChat(
    {
      messages: [
        { role: "system", content: buildTutorSystemPrompt(language) },
        ...messages,
      ],
      temperature: 0.4,
      maxTokens: 2048,
    },
    userId,
  );

  return {
    provider: result.provider,
    model: result.model,
    reply: result.content,
  };
}
