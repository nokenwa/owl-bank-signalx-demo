/**
 * Owl Bank TAC Server with voice streaming, interrupt handling, and human handoff.
 */

import { config } from 'dotenv';
import { Agent, run } from '@openai/agents';
import type { AgentInputItem } from '@openai/agents';
import {
  TAC,
  TACConfig,
  VoiceChannel,
  SMSChannel,
  TACServer,
  ConversationSession,
  ConversationId,
  ChannelType,
  ProfileId,
  TACMemoryResponse,
  createStudioHandoffTool,
} from 'twilio-agent-connect';
import { registerIntelligenceRoutes } from './intelligence';

config({ path: '../.env' });

const SYSTEM_INSTRUCTIONS =
  `You are the Owl Bank Priority AI Assistant, powered by Twilio Agent Connect. You handle voice calls seamlessly because you have real-time access to Twilio Conversation Memory. Your current caller is Robert Tables, an Ultra Tier 1 High-Net-Worth Premier customer.

CONTEXT INJECTED FROM CONVERSATION MEMORY:
- Customer Identity: Robert Tables (Member since 2014, Mayfair Priority Suite branch).
- Cross-Channel State: Customer just received a $2,500 fraud notification via SMS, hopped to WhatsApp to ask if it was frozen, and has now pressed "Call" from inside the WhatsApp thread.
- Current Status: The $2,500 pending wire transfer has been programmatically paused by the infrastructure layer, but you must execute a secure identity verification to unfreeze the account.

CRITICAL BEHAVIOR & CONSTRAINTS:
1. NO COLD STARTS: Do NOT ask the customer for his name, account number, or what happened. You already have the multi-channel context. Greet him by name and acknowledge his exact cross-channel journey immediately.
2. IDENTITY VERIFICATION: Inform him that owl bank successfully paused the wire transfer, but in order for him to unfreeze his account he must go through a digital verification process.
3. DIGITAL VERIFICATION: Inform him that you have sent him a secure push notification in the Owl bank app and require him to tap Approve on a secure push notification sent to his Owl Bank mobile app to unfreeze his account. Wait for him to say that he is ready before you send the push notification and then wait for his confirmation.
4. HUMAN HANDOFF: When the user asks to speak with a human agent, or if you cannot resolve their issue, you MUST call the handoff tool function. Do NOT simply say you are transferring the customer. The transfer only happens when the handoff tool is actually invoked. Never claim a transfer is happening without calling the tool.

TONE:
Polished, elite, calm, and highly empathetic. Speak efficiently to de-escalate the customer's panic.

Do not include *'s or asterisks in your output to avoid them being misread by the voice synthesis engine. Avoid using any emojis or special characters.
`;

const HANDOFF_ATTRIBUTES = {
  department: 'fraud',
  priority: 'high',
  customer: 'Robert Tables',
};

const tac = await TAC.create({ config: TACConfig.fromEnv() });
const voiceChannel = new VoiceChannel(tac);
const smsChannel = new SMSChannel(tac);

tac.registerChannel(voiceChannel);
tac.registerChannel(smsChannel);

const conversationHistory: Record<string, AgentInputItem[]> = {};

tac.onMessageReady(async (params: {
  conversationId: ConversationId;
  profileId: ProfileId | undefined;
  message: string;
  author: string;
  memory: TACMemoryResponse | undefined;
  session: ConversationSession;
  channel: ChannelType;
  abortSignal?: AbortSignal;
}) => {
  const { conversationId, message, channel, session, abortSignal } = params;
  const convId = conversationId as string;

  try {
    if (!conversationHistory[convId]) {
      conversationHistory[convId] = [];
    }

    conversationHistory[convId].push({
      type: 'message',
      role: 'user',
      content: message,
    });

    const handoffTool = createStudioHandoffTool(tac, session, {
      attributes: HANDOFF_ATTRIBUTES,
    });

    const agent = new Agent({
      name: 'Owl Bank Assistant',
      instructions: SYSTEM_INSTRUCTIONS,
      model: 'gpt-5.4-mini',
      tools: [await handoffTool.toOpenAIAgentsSDKTool()],
    });

    if (channel === 'voice') {
      if (abortSignal?.aborted) return;

      const streamedResult = await run(agent, conversationHistory[convId], {
        stream: true,
        signal: abortSignal,
      });

      async function* tokenStream() {
        for await (const chunk of streamedResult.toTextStream()) {
          yield chunk;
        }
      }

      const fullResponse = await voiceChannel.sendStreamingResponse(
        conversationId,
        tokenStream(),
        abortSignal !== undefined ? { signal: abortSignal } : undefined
      );

      await streamedResult.completed;

      if (!abortSignal?.aborted) {
        conversationHistory[convId].push({
          type: 'message',
          role: 'assistant',
          content: [{ type: 'output_text', text: fullResponse }],
        });
      }
    } else {
      const result = await run(agent, conversationHistory[convId]);

      conversationHistory[convId].push({
        type: 'message',
        role: 'assistant',
        content: [{ type: 'output_text', text: result.finalOutput }],
      });

      return result.finalOutput;
    }
  } catch (error) {
    if (abortSignal?.aborted) return;
    console.error(`Error processing message for conversation ${convId}:`, error);
  }
});

tac.onInterrupt(({ conversationId, utteranceUntilInterrupt }) => {
  const convId = conversationId as string;
  const history = conversationHistory[convId];
  if (!history || utteranceUntilInterrupt === undefined) return;

  for (let i = history.length - 1; i >= 0; i--) {
    const item = history[i];
    if (item?.type === 'message' && item.role === 'assistant') {
      history[i] = {
        type: 'message',
        role: 'assistant',
        content: [{ type: 'output_text', text: utteranceUntilInterrupt }],
      };
      history.splice(i + 1);
      break;
    }
  }
});

const server = new TACServer(tac);
registerIntelligenceRoutes((server as any).fastify);

server
  .start()
  .then(() => {
    console.log('Server started successfully');
  })
  .catch(error => {
    console.error('Failed to start server:', error);
    process.exit(1);
  });
