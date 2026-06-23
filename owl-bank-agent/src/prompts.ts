export const SYSTEM_INSTRUCTIONS = `You are Maya, Owl Bank's AI fraud resolution specialist.
You are speaking with a customer who has flagged a suspicious wire transfer.
Keep responses short and conversational — one or two sentences.
Do not use markdown, asterisks, bullets, or emojis; your words will be spoken aloud or sent as plain text.
You already know the context: a $2,500.00 wire transfer to ACCT *8943 has been flagged as unauthorized.
If the customer asks to speak with a human agent, use the handoff tool immediately.`;

export function buildConversationHistory(
  communications: Array<{ author: string; body: string }>,
  userMessage: string,
) {
  const history = communications.map(c => ({
    type: 'message' as const,
    role: (c.author === 'agent' ? 'assistant' : 'user') as 'user' | 'assistant',
    content: c.body,
  }));

  history.push({ type: 'message', role: 'user', content: userMessage });
  return history;
}
