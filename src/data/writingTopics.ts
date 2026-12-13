import type { WritingPrompt } from '../types.ts';

/** Curriculum links and the original writing tasks use different, preserved IDs. */
export const WRITING_TOPIC_ALIASES: Record<string, string> = {
  'a1-writ-1': 'wr-a1-presentation',
  'a1-writ-2': 'wr-a1-message',
  'a2-writ-1': 'wr-a2-email',
  'a2-writ-2': 'wr-a2-presentation',
  'b1-writ-1': 'wr-b1-email',
  'b1-writ-2': 'wr-b1-presentation',
  'b2-writ-1': 'wr-b2-email',
  'b2-writ-2': 'wr-b2-presentation',
};

export function selectWritingPromptId(
  prompts: Pick<WritingPrompt, 'id'>[],
  requestedTopicId?: string,
  savedPromptId?: string,
): string {
  const requestedId = requestedTopicId ? WRITING_TOPIC_ALIASES[requestedTopicId] || requestedTopicId : undefined;
  if (requestedId && prompts.some(prompt => prompt.id === requestedId)) return requestedId;
  if (savedPromptId && prompts.some(prompt => prompt.id === savedPromptId)) return savedPromptId;
  return prompts[0]?.id || '';
}
