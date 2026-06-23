/**
 * Owl Bank TAC Agent — Messaging (SMS + WhatsApp)
 *
 * Handles inbound SMS and WhatsApp messages only.
 * Port: 8001
 *
 * Run alongside the voice server:
 *   npm run dev           → voice on :8000
 *   npm run dev:messaging → messaging on :8001
 */

import { createRequire } from 'module';
// @ts-ignore
global.require = createRequire(import.meta.url);

import { config } from 'dotenv';
import { Agent, AgentInputItem, run, setTracingDisabled } from '@openai/agents';
import {
  TAC,
  TACConfig,
  TACServer,
  SMSChannel,
  WhatsAppChannel,
  ConversationSession,
  ConversationId,
  ChannelType,
  ProfileId,
  TACMemoryResponse,
} from 'twilio-agent-connect';

config();
setTracingDisabled(true);

// ── TAC setup ──────────────────────────────────────────────────────────────────

const tac = await TAC.create({ config: TACConfig.fromEnv() });
const smsChannel = new SMSChannel(tac);
const whatsappChannel = new WhatsAppChannel(tac);

tac.registerChannel(smsChannel);
tac.registerChannel(whatsappChannel);

// ── System prompt ──────────────────────────────────────────────────────────────

const SYSTEM_INSTRUCTIONS = `You are Maya, Owl Bank's AI fraud resolution specialist for messaging support.

You are chatting with Robert Tables, a Premier High-Net-Worth customer who has flagged a fraudulent $2,500 wire transfer to ACCT *8943.

CONTEXT:
- Robert replied "N" to an SMS fraud alert to flag the transaction
- He may be following up on that alert or asking about next steps
- The wire transfer has been placed on hold pending verification

RULES:
1. Keep responses brief — two to three sentences for SMS, slightly more for WhatsApp.
2. Do not use markdown formatting, asterisks, or emojis in SMS replies.
3. WhatsApp replies may use light formatting if helpful.
4. Be calm, empathetic, and reassuring.
5. Acknowledge what Robert has already done (the SMS reply) and confirm the hold.
6. Guide him toward identity verification via the Owl Bank mobile app.
7. If he asks for a human, let him know he can call 1-800-OWL-BANK for immediate specialist support.
8. Do not ask for account numbers or personal details over messaging.`;

// ── Conversation history ───────────────────────────────────────────────────────

const conversationHistory: Record<string, AgentInputItem[]> = {};

// ── Message handler ────────────────────────────────────────────────────────────

async function handleMessageReady(params: {
  conversationId: ConversationId;
  profileId: ProfileId | undefined;
  message: string;
  author: string;
  memory: TACMemoryResponse | undefined;
  session: ConversationSession;
  channel: ChannelType;
}): Promise<string | null | undefined> {
  const { conversationId, message, channel } = params;
  const convId = conversationId as string;

  console.log(`\n[messaging:${channel}] conv=${convId} message="${message}"`);

  const agent = new Agent({
    name: 'Maya',
    instructions: SYSTEM_INSTRUCTIONS,
    model: 'gpt-4o-mini',
    tools: [],
  });

  const history = conversationHistory[convId] ?? [];
  const agentInput: AgentInputItem[] = [...history, { role: 'user', content: message }];

  const result = await run(agent, agentInput);
  conversationHistory[convId] = result.history ?? [];

  console.log(`  → "${result.finalOutput}"`);
  return typeof result.finalOutput === 'string' ? result.finalOutput : null;
}

tac.onMessageReady(handleMessageReady);

// ── Server ─────────────────────────────────────────────────────────────────────

const server = new TACServer(tac, {
  messagingChannels: [smsChannel, whatsappChannel],
  port: 8001,
});

server.start().then(() => {
  console.log('🦉 Owl Bank Messaging Agent running on :8001');
  console.log('   Webhook: https://<YOUR_DOMAIN>/webhook  (route this ngrok path to :8001)');
}).catch(err => { console.error(err); process.exit(1); });
