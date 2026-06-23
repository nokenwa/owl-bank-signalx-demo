/**
 * Conversation Intelligence webhook plus SSE.
 * POST /intelligence-webhook receives CI operator-result events directly.
 * GET /intelligence-sse streams latest payload to Flex.
 */

import twilio from 'twilio';
import { FastifyInstance } from 'fastify';

export interface OperatorResult {
  name: string;
  operator_type: string;
  predicted_label?: string;
  predicted_probability?: number;
  normalized_result?: string;
  text_generation_result?: string;
  json_result?: any;
}

export interface IntelligencePayload {
  conversation_id: string;
  call_sid: string | null;
  operator_results: OperatorResult[];
  sentiment_label: string | null;
  sentiment_score: number | null;
  summary: string | null;
  next_best_response: string | null;
  handoff_triggered: boolean;
  handoff_call_sid: string | null;
  fetched_at: string;
}

let latestPayload: IntelligencePayload | null = null;
const sseClients = new Set<(data: string) => void>();
const handoffTriggeredCalls = new Set<string>();

const DEFAULT_WORKFLOW_SID = process.env.TWILIO_WORKFLOW_SID || '';
const DEFAULT_TASK_QUEUE_SID = process.env.TWILIO_TASK_QUEUE_SID || '';

function broadcast(payload: IntelligencePayload): void {
  latestPayload = payload;
  const msg = `data: ${JSON.stringify(payload)}\n\n`;
  for (const send of sseClients) send(msg);
}

function isCallSid(value: unknown): value is string {
  return typeof value === 'string' && /^CA[0-9a-fA-F]{32}$/.test(value);
}

function extractCallSid(body: Record<string, unknown>): string | null {
  // Check referenceIds in operator results
  const opResults = body.operatorResults as any[] | undefined;
  if (opResults) {
    for (const r of opResults) {
      const refs = r?.referenceIds as string[] | undefined;
      if (refs) {
        for (const ref of refs) {
          if (isCallSid(ref)) return ref;
        }
      }
    }
  }

  // Direct fields
  for (const key of ['call_sid', 'CallSid', 'callSid']) {
    if (isCallSid(body[key])) return body[key] as string;
  }

  return null;
}

function parseOperatorResults(body: Record<string, unknown>): {
  results: OperatorResult[];
  sentimentLabel: string | null;
  sentimentScore: number | null;
  summary: string | null;
  nextBestResponse: string | null;
} {
  const raw = body.operatorResults as any[] | undefined;
  if (!raw || !Array.isArray(raw)) {
    return { results: [], sentimentLabel: null, sentimentScore: null, summary: null, nextBestResponse: null };
  }

  let sentimentLabel: string | null = null;
  let sentimentScore: number | null = null;
  let summary: string | null = null;
  let nextBestResponse: string | null = null;

  const results: OperatorResult[] = raw.map(r => {
    const op = r.operator || {};
    const displayName: string = (op.displayName || '').toLowerCase();
    const result = r.result || {};
    const outputFormat: string = r.outputFormat || '';

    const mapped: OperatorResult = {
      name: op.displayName || 'unknown',
      operator_type: outputFormat.toLowerCase(),
    };

    if (outputFormat === 'CLASSIFICATION') {
      mapped.predicted_label = result.label;
      mapped.predicted_probability = result.probability;

      if (displayName.includes('sentiment')) {
        sentimentLabel = result.label || null;
        const label = (sentimentLabel || '').toLowerCase();
        if (label.includes('negative')) sentimentScore = 0.2;
        else if (label.includes('positive')) sentimentScore = 0.8;
        else sentimentScore = 0.5;
      }
    } else if (outputFormat === 'TEXT') {
      mapped.text_generation_result = result.text;
      if (displayName.includes('summar')) {
        summary = result.text || null;
      }
    } else if (outputFormat === 'JSON') {
      mapped.json_result = result;
      if (displayName.includes('next') || displayName.includes('best') || displayName.includes('response')) {
        nextBestResponse = result.response || null;
      }
    }

    return mapped;
  });

  return { results, sentimentLabel, sentimentScore, summary, nextBestResponse };
}

async function maybeTriggerSentimentHandoff(params: {
  callSid: string | null;
  sentimentScore: number | null;
}): Promise<{ triggered: boolean; callSid: string | null }> {
  const { callSid, sentimentScore } = params;

  const thresholdStr = process.env.INTELLIGENCE_SENTIMENT_THRESHOLD;
  const threshold = thresholdStr ? Number(thresholdStr) : 0.35;
  if (sentimentScore === null || sentimentScore >= threshold) {
    return { triggered: false, callSid: null };
  }

  let resolvedCallSid = callSid;

  if (!resolvedCallSid) {
    // Fallback: find active call on TAC number
    try {
      const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
      const tacNumber = process.env.TWILIO_PHONE_NUMBER;
      const activeCalls = await client.calls.list({ status: 'in-progress', limit: 10 });
      if (tacNumber) {
        const match = activeCalls.find(c => c.to === tacNumber || c.from === tacNumber);
        if (match) resolvedCallSid = match.sid;
      }
      if (!resolvedCallSid && activeCalls.length > 0) {
        resolvedCallSid = activeCalls[0].sid;
      }
    } catch (err) {
      console.warn('[intelligence-webhook] Failed to list active calls:', err);
    }
  }

  if (!resolvedCallSid) {
    console.warn('[intelligence-webhook] Sentiment below threshold but no active call found');
    return { triggered: false, callSid: null };
  }

  if (handoffTriggeredCalls.has(resolvedCallSid)) {
    return { triggered: false, callSid: resolvedCallSid };
  }

  const workflowSid = process.env.TWILIO_WORKFLOW_SID || DEFAULT_WORKFLOW_SID;

  try {
    const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);

    const taskAttributes = JSON.stringify({
      type: 'inbound',
      name: 'Robert Tables',
      channel: 'voice',
      department: 'fraud',
      priority: 'high',
      case_ref: 'REF-2024-8943',
      issue: 'Unauthorized wire transfer $2500',
      ai_summary: 'Customer flagged a $2,500 wire transfer to ACCT *8943 as unauthorized. Transfer is on hold. Customer identity verified. Ready for human review.',
    });

    await client.calls(resolvedCallSid).update({
      twiml: '<Response>' +
        '<Say voice="Polly.Joanna">Please hold while I connect you to a fraud specialist who already has your full case details.</Say>' +
        `<Enqueue workflowSid="${workflowSid}">` +
        `<Task>${taskAttributes}</Task>` +
        '</Enqueue>' +
        '</Response>',
    });

    handoffTriggeredCalls.add(resolvedCallSid);
    console.log(
      '[intelligence-webhook] Sentiment handoff triggered:',
      `score=${sentimentScore}`,
      `threshold=${threshold}`,
      `callSid=${resolvedCallSid}`,
      `workflowSid=${workflowSid}`,
    );

    return { triggered: true, callSid: resolvedCallSid };
  } catch (err) {
    console.error('[intelligence-webhook] Failed to redirect call:', err);
    return { triggered: false, callSid: resolvedCallSid };
  }
}

export function registerIntelligenceRoutes(app: FastifyInstance): void {
  app.post('/intelligence-webhook', async (request, reply) => {
    const body = request.body as Record<string, unknown>;
    const conversationId = (body.conversationId || '') as string;
    const opResults = body.operatorResults as any[] | undefined;

    console.log(`\n[intelligence-webhook] conversationId=${conversationId} operators=${opResults?.length ?? 0}`);

    if (!opResults || opResults.length === 0) {
      console.warn('[intelligence-webhook] No operatorResults in payload, ignoring');
      return reply.code(204).send();
    }

    const callSid = extractCallSid(body);
    const { results, sentimentLabel, sentimentScore, summary, nextBestResponse } = parseOperatorResults(body);

    console.log(
      `[intelligence-webhook] sentiment=${sentimentLabel ?? 'n/a'}(${sentimentScore ?? 'n/a'})`,
      `summary=${summary ? summary.substring(0, 80) + '...' : 'n/a'}`,
      `callSid=${callSid ?? 'unknown'}`,
    );

    const handoff = await maybeTriggerSentimentHandoff({ callSid, sentimentScore });

    const payload: IntelligencePayload = {
      conversation_id: conversationId,
      call_sid: callSid,
      operator_results: results,
      sentiment_label: sentimentLabel,
      sentiment_score: sentimentScore,
      summary,
      next_best_response: nextBestResponse,
      handoff_triggered: handoff.triggered,
      handoff_call_sid: handoff.callSid,
      fetched_at: new Date().toISOString(),
    };

    broadcast(payload);
    reply.code(204).send();
  });

  app.get('/intelligence-sse', async (request, reply) => {
    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
      'Access-Control-Allow-Origin': '*',
    });

    if (latestPayload) {
      reply.raw.write(`data: ${JSON.stringify(latestPayload)}\n\n`);
    }

    const send = (data: string) => reply.raw.write(data);
    sseClients.add(send);
    request.raw.on('close', () => sseClients.delete(send));

    await new Promise(() => {});
  });
}
