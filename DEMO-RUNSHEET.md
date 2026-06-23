# 🦉 Owl Bank Demo — Run Sheet

## Signal X: Twilio Conversations (Bad Customer Journey)

---

## 📱 App URL

**https://<YOUR_SERVERLESS_DOMAIN>/index.html**

> On Robert's iPhone: open Safari → visit URL → tap Share → "Add to Home Screen" for full-screen PWA experience.

---

## 🎬 Demo Sequence

| Step | Action                          | What happens                                                                             |
| ---- | ------------------------------- | ---------------------------------------------------------------------------------------- |
| 1    | Open Owl Bank on iPhone         | Dashboard shows, pending -$2,500 wire transfer visible                                   |
| 2    | **Tap anywhere**                | iOS notification banner slides down: "Urgent: Wire transfer of $2,500.00 to ACCT \*8943" |
| 3    | **Tap to dismiss**              | Banner slides away                                                                       |
| 4    | **Tap "Live Chat"**             | Chat interface opens                                                                     |
| 5    | **Tap anywhere**                | Robert's message appears: "Help, someone is stealing $2500!"                             |
| 6    | **Tap anywhere**                | Typing indicator (3 dots) animates...                                                    |
| 7    | _(auto-advances)_               | Bot reply: "I can help secure your mobile login, but I cannot cancel wire transfers."    |
| 8    | **Tap anywhere**                | ❗ Red exclamation + "Session Timed Out / Disconnected" overlay                          |
| 9    | **Switch to Messages app**      | —                                                                                        |
| 10   | **Run SMS trigger** (see below) | SMS arrives: "Did you authorize a wire transfer of $2,500? Reply Y or N."                |
| 11   | Robert replies: **N**           | System responds: "We have flagged this. Call 1-800-OWL-BANK."                            |
| 12   | **Run IVR trigger** (see below) | Phone rings, IVR plays full menu                                                         |
| 13   | Press **3** (Fraud)             | "Estimated wait time is 45 minutes. Goodbye." 😈                                         |

---

## 💻 Trigger Commands

Run these from your laptop at the right moment in the demo.

### Step 10 — Send Fraud SMS

```bash
twilio api:studio:v2:flows:executions:create \
  --flow-sid <SMS_FLOW_SID> \
  --to +447356176448 \
  --from +447782334718 \
  --profile owlBank
```

### Step 12 — Trigger IVR Call

```bash
twilio api:core:calls:create \
  --to +447356176448 \
  --from +447782334718 \
  --url 'https://webhooks.twilio.com/v1/Accounts/<YOUR_ACCOUNT_SID>/Flows/<IVR_FLOW_SID>' \
  --profile owlBank
```

---

## 📋 Resource SIDs

| Resource                    | SID                                |
| --------------------------- | ---------------------------------- |
| Twilio Account              | <YOUR_ACCOUNT_SID> |
| Serverless Service          | <SERVERLESS_SERVICE_SID> |
| SMS Flow (OwlBank-FraudSMS) | <SMS_FLOW_SID> |
| IVR Flow (OwlBank-FraudIVR) | <IVR_FLOW_SID> |
| Sender Number (Owl Loans)   | +447782334718                      |
| Robert Tables (demo phone)  | +447356176448                      |

---

---

---

# 🦉 ACT 2 — The Good Journey (Twilio Conversations)

## Pre-Demo Setup (run once before Act 2)

```bash
cd /Users/nokenwa/Documents/talks/signalX
./start-relay.sh
```

This will:

- Start the ConversationRelay WebSocket server (port 3000)
- Open an ngrok tunnel
- Auto-configure the +447782334718 voice webhook → AI relay
- Print the live demo trigger commands

---

## 🎬 Act 2 Demo Sequence

| Step | Action                                                                 | What happens                                                                                                                                                                                |
| ---- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | **Run SMS trigger** (Hop 1)                                            | Robert gets fraud alert SMS with context-aware copy                                                                                                                                         |
| 2    | Robert replies: **N**                                                  | Studio calls set-fraud-flag Function → context stored in Twilio Sync → Robert gets: _"We've put the transfer on hold. You can continue on WhatsApp or call — we'll have the full picture."_ |
| 3    | Robert opens **WhatsApp** → messages +447782334718 (Hop 2)             | Studio WA flow fetches Sync context → responds: _"Hi Robert! Yes — we can see you just flagged the $2,500 wire...Would you like to speak with our AI fraud specialist?"_                    |
| 4    | Robert taps **Call** from WhatsApp thread (Hop 3) — OR run IVR trigger | AI voice answers instantly: _"Hello Robert. We see you just rejected a $2,500 wire transfer via text. Let's get this sorted out right now."_                                                |
| 5    | Live AI conversation                                                   | Robert can speak naturally — OpenAI GPT-4 handles the conversation with full context                                                                                                        |

**The "wow" moment**: The AI on Hop 3 _already knows_ what happened in Hops 1 & 2. No repeating. No hold music. No menu.

---

## 💻 Act 2 Trigger Commands

> `start-relay.sh` prints these dynamically. Use them as backup.

### Hop 1 — Send Fraud SMS (Conversations flow)

```bash
twilio api:studio:v2:flows:executions:create \
  --flow-sid <CONV_SMS_FLOW_SID> \
  --to +447356176448 \
  --from +447782334718 \
  --profile owlBank
```

### Hop 2 — WhatsApp (Robert sends manually, OR configure WA number)

Configure `+447782334718` WhatsApp webhook in Twilio Console:

```
https://webhooks.twilio.com/v1/Accounts/<YOUR_ACCOUNT_SID>/Flows/<CONV_WA_FLOW_SID>
```

### Hop 3 — Trigger AI Voice Call (if Robert doesn't call directly)

```bash
twilio api:core:calls:create \
  --to +447356176448 \
  --from +447782334718 \
  --url '<VOICE_URL from start-relay.sh output>' \
  --profile owlBank
```

---

## 📋 Act 2 Resource SIDs

| Resource                        | SID                                                      |
| ------------------------------- | -------------------------------------------------------- |
| SMS Flow (OwlBank-Conv-SMS)     | <CONV_SMS_FLOW_SID>                       |
| WhatsApp Flow (OwlBank-Conv-WA) | <CONV_WA_FLOW_SID>                       |
| Sync Service (fraud context)    | <SYNC_SERVICE_SID>                       |
| Function: set-fraud-flag        | https://<YOUR_SERVERLESS_DOMAIN>/set-fraud-flag    |
| Function: get-fraud-context     | https://<YOUR_SERVERLESS_DOMAIN>/get-fraud-context |

---

# 🤖 ACT 3 — Twilio Agent Connect (TAC) AI Voice Agent

## Pre-Demo Setup (run once before Act 3)

```bash
cd /Users/nokenwa/Documents/talks/signalX/owl-bank-agent
npm run dev       # starts server on port 8000
# In separate terminal:
ngrok http --domain=your-domain.ngrok.io 8000
```

Verify server health: `curl https://your-domain.ngrok.io/twiml`

---

## 🎬 Act 3 Demo Sequence

| Step | Action                                         | What happens                                                                                                                       |
| ---- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| 1    | **Inbound call to +447782334718**              | TAC answers, Maya (AI voice) speaks: _"Hello Robert. We see you just rejected a $2,500 wire transfer. Let's sort this right now."_ |
| 2    | Customer asks questions                        | Maya answers with full fraud context, streaming voice response                                                                     |
| 3    | Customer says **"I want to speak to someone"** | Maya triggers Studio handoff → Flex TaskRouter queue                                                                               |
| 4    | Flex agent receives task                       | Task arrives with full JSON context: fraud case ref, AI summary, priority                                                          |

**The "wow" moment**: No hold music, no menu, no repeating — the AI already knows the context and hands off seamlessly with a full brief for the human agent.

---

## 💻 Act 3 Trigger Commands

### Trigger AI Call to Robert

```bash
twilio api:core:calls:create \
  --to +447356176448 \
  --from +447782334718 \
  --url 'https://your-domain.ngrok.io/twiml' \
  --profile owlBank
```

### Human Handoff (Maya triggers automatically when customer asks)

Maya calls Studio flow → Enqueues to Flex TaskRouter with these attributes:

```json
{
  "department": "fraud",
  "priority": "high",
  "case_ref": "REF-2024-8943",
  "issue": "Unauthorized wire transfer $2500",
  "ai_summary": "Customer flagged a $2,500 wire transfer to ACCT *8943 as unauthorized. Transfer is on hold. Customer identity verified. Ready for human review.",
  "channel": "voice"
}
```

---

## 📋 Act 3 Resource SIDs

| Resource                                 | SID                                           |
| ---------------------------------------- | --------------------------------------------- |
| TAC Server                               | https://your-domain.ngrok.io                      |
| TwiML webhook                            | https://your-domain.ngrok.io/twiml                |
| WebSocket                                | wss://your-domain.ngrok.io/ws                     |
| Handoff Flow (OwlBank-VoiceHandoff-Flex) | <HANDOFF_FLOW_SID>            |
| Flex Workspace                           | <WORKSPACE_SID>            |
| TaskRouter Queue (Everyone)              | <TASK_QUEUE_SID>            |
| TaskRouter Workflow (Assign to Anyone)   | <WORKFLOW_SID>            |
| Conversation Config                      | <CONVERSATION_CONFIG_ID> |

---

## 🔄 Redeploy App (after edits)

```bash
cd /Users/nokenwa/Documents/talks/signalX
twilio serverless:deploy --profile owlBank --service-name owl-bank-demo --environment dev
```

## 🔄 Update Studio Flows (after edits)

```bash
# SMS flow
twilio api:studio:v2:flows:update \
  --sid <SMS_FLOW_SID> \
  --status published \
  --definition "$(cat /tmp/sms-flow.json)" \
  --profile owlBank

# IVR flow
twilio api:studio:v2:flows:update \
  --sid <IVR_FLOW_SID> \
  --status published \
  --definition "$(cat /tmp/ivr-flow.json)" \
  --profile owlBank
```
