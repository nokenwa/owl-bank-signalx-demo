# 🦉 Owl Bank — Cross-Channel Fraud Demo

A live demo showcasing Twilio's cross-channel capabilities for Signal X. The scenario follows **Robert Tables**, a high-net-worth banking customer who discovers a fraudulent $2,500 wire transfer and moves across SMS → WhatsApp → AI Voice → Human Agent — with full context preserved at every hop.

## What This Demo Shows

| Capability                           | Product                             |
| ------------------------------------ | ----------------------------------- |
| Cross-channel context continuity     | Twilio Conversations, Sync, Memory  |
| AI voice agent with streaming speech | Twilio Agent Connect (TAC) + OpenAI |
| Real-time sentiment & summarisation  | Twilio Conversation Intelligence    |
| AI-to-human handoff with full brief  | Twilio Flex + TaskRouter            |
| Fake banking app (PWA)               | Twilio Serverless Assets            |

---

## Architecture

```
┌─────────────┐   SMS/WhatsApp    ┌──────────────────┐
│  Robert's   │ ───────────────── │  Twilio Studio    │
│  iPhone     │                   │  Flows            │
│  (PWA app)  │   Voice call      ├──────────────────┤
│             │ ───────────────── │  TAC Server       │──── OpenAI GPT-5.4-mini
└─────────────┘                   │  (owl-bank-agent) │
                                  └────────┬─────────┘
                                           │
                    ┌──────────────────────┼──────────────────────┐
                    │                      │                      │
             Intelligence            Flex Plugin           TaskRouter
             Webhook + SSE          (CRM + Intel)          (Handoff)
                    │                      │                      │
                    └──────────────────────┼──────────────────────┘
                                           │
                                    ┌──────┴──────┐
                                    │  Twilio Flex │
                                    │  (Agent UI)  │
                                    └─────────────┘
```

---

## Project Structure

```
signalX/
├── assets/                      # Fake banking app (deployed to Twilio Assets)
│   ├── index.html               #   Main app — dashboard, notification, chat, timeout
│   ├── approval.html            #   Push notification approval page
│   └── manifest.json            #   PWA manifest for Add to Home Screen
│
├── functions/                   # Twilio Functions (serverless)
│   ├── set-fraud-flag.js        #   Stores fraud context in Twilio Sync
│   ├── get-fraud-context.js     #   Retrieves fraud context for WhatsApp flow
│   ├── voice-entry-record.js    #   Starts call recording before routing to TAC
│   ├── delay.js                 #   8-second delay function for demo pacing
│   └── approval.js              #   Redirect to approval.html
│
├── owl-bank-agent/              # TAC AI Voice Agent (Node.js/TypeScript)
│   ├── src/
│   │   ├── main.ts              #   TAC server — voice streaming, handoff tool
│   │   ├── intelligence.ts      #   CI webhook + SSE stream to Flex plugin
│   │   ├── messaging.ts         #   SMS/WhatsApp channel handler
│   │   └── prompts.ts           #   System prompts
│   ├── purge-profile.js         #   Cleanup script — delete Memory observations
│   └── .env.example             #   Environment variable template
│
├── owl-bank-flex-plugin/        # Twilio Flex Plugin (React)
│   └── src/
│       ├── OwlBankFlexPlugin.js #   Plugin entry — registers tabs + CRM panel
│       └── components/
│           ├── CRMPanel/        #   Fake CRM panel (right side of Flex)
│           ├── CustomTaskList/  #   Fraud Brief tab (case context for agent)
│           └── LiveIntelligence/#   Real-time CI panel (sentiment, summary, suggestions)
│
├── DEMO-RUNSHEET.md             # Step-by-step demo script with trigger commands
├── close_conversations.js       # Cleanup script — close open conversations
└── package.json                 # Root config (serverless deploy metadata)
```

---

## Prerequisites

- **Node.js** ≥ 22.13
- **Twilio CLI** with `@twilio-labs/plugin-serverless` and `@twilio-labs/plugin-flex`
- **ngrok** with a reserved domain (e.g. `your-domain.ngrok.io`)
- A Twilio account with:
  - A UK phone number (SMS + Voice + WhatsApp enabled)
  - Flex project (workspace, workflows, task queues)
  - Conversation Intelligence with operators configured
  - Twilio Memory store
  - Studio flows (SMS, WhatsApp, IVR, Handoff)
- **OpenAI API key** (GPT-5.4-mini or similar)
- A demo phone (Robert Tables' device)

---

## Setup

### 1. Clone and install

```bash
cd signalX

# Serverless functions
npm install

# TAC agent
cd owl-bank-agent
npm install
cp .env.example .env
# Fill in your credentials in .env

# Flex plugin
cd ../owl-bank-flex-plugin
npm install
```

### 2. Configure environment variables

Edit `owl-bank-agent/.env`:

```env
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=your_auth_token
TWILIO_API_KEY=SKxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_API_SECRET=your_api_secret
TWILIO_PHONE_NUMBER=+447782334718
TWILIO_WHATSAPP_NUMBER=whatsapp:+447782334718
OPENAI_API_KEY=sk-proj-...
TWILIO_CONVERSATION_CONFIGURATION_ID=conv_configuration_xxxxx
TWILIO_MEMORY_STORE_ID=mem_store_xxxxx
TWILIO_VOICE_PUBLIC_DOMAIN=your-domain.ngrok.io
TWILIO_STUDIO_HANDOFF_FLOW_SID=FWxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_LOG_LEVEL=warn
```

### 3. Deploy the serverless app (functions + assets)

```bash
cd signalX
twilio serverless:deploy --profile owlBank --service-name owl-bank-demo --environment dev
```

This deploys the fake banking PWA and all Twilio Functions.

### 4. Deploy the Flex plugin

```bash
cd owl-bank-flex-plugin
npm run build
npm run deploy -- --changelog "Initial deploy"
```

Then release it via the Twilio Console or CLI.

### 5. Configure Twilio webhooks

| Resource                  | Webhook URL                                         |
| ------------------------- | --------------------------------------------------- |
| Phone number → Voice      | `https://your-domain.ngrok.io/twiml`                |
| Phone number → SMS        | Studio SMS flow                                     |
| WhatsApp number           | Studio WhatsApp flow                                |
| Conversation Intelligence | `https://your-domain.ngrok.io/intelligence-webhook` |

---

## Running the Demo

### Start the TAC server

```bash
# Terminal 1 — ngrok tunnel
ngrok http --domain=your-domain.ngrok.io 8000

# Terminal 2 — TAC agent
cd owl-bank-agent
npm run dev
```

### Install the PWA on Robert's phone

Open `https://<YOUR_SERVERLESS_DOMAIN>/index.html` in Safari → Share → Add to Home Screen.

### Run the demo

Follow the step-by-step script in **[DEMO-RUNSHEET.md](./DEMO-RUNSHEET.md)** — it covers all three acts with exact trigger commands.

**Quick reference — trigger commands:**

```bash
# Act 1: Send "bad journey" fraud SMS
twilio api:studio:v2:flows:executions:create \
  --flow-sid FWa60d6fedb77f4dff6b5a554651550712 \
  --to +447356176448 --from +447782334718 --profile owlBank

# Act 2: Send "good journey" fraud SMS (context-aware)
twilio api:studio:v2:flows:executions:create \
  --flow-sid FW8d1c50fd28f33c32435f35999b968ba3 \
  --to +447356176448 --from +447782334718 --profile owlBank

# Act 3: Trigger AI voice call
twilio api:core:calls:create \
  --to +447356176448 --from +447782334718 \
  --url 'https://your-domain.ngrok.io/twiml' --profile owlBank
```

---

## The Three Acts

### Act 1 — The Bad Journey 😈

Demonstrates a typical fragmented customer experience:

1. Customer sees fraud alert in banking app
2. Tries live chat → bot can't help → session times out
3. Gets SMS asking to confirm → replies N → told to call 1-800 number
4. Calls → IVR menu → "estimated wait: 45 minutes" → hangs up

### Act 2 — The Good Journey (Twilio Conversations) ✨

Same scenario, but with cross-channel context:

1. **SMS** — fraud alert, Robert replies N, context stored in Sync
2. **WhatsApp** — Robert messages the same number, flow fetches Sync context, already knows the situation
3. **Voice** — AI agent answers with full context from SMS + WhatsApp, no repeating

### Act 3 — Agent Connect + Intelligence + Flex 🚀

The full AI-powered experience:

1. **TAC AI Agent** answers the call, streams real-time voice via ConversationRelay
2. **Conversation Intelligence** analyses the call live — sentiment, summary, next-best-response
3. **Flex plugin** shows the human agent real-time CI data as it streams in
4. **Sentiment handoff** — if sentiment drops below threshold (0.35), automatically enqueues to Flex
5. **Agent handoff** — customer can ask to speak to a human, AI invokes handoff tool
6. **Flex agent** receives the task with full fraud context, AI summary, and case reference

---

## Key Twilio Products Used

- **Twilio Agent Connect** — AI voice agent framework with ConversationRelay
- **Conversation Intelligence** — Real-time sentiment, summarisation, operator results
- **Twilio Flex** — Agent desktop with custom plugin
- **Studio** — SMS/WhatsApp flows, IVR, handoff orchestration
- **Twilio Memory** — Cross-channel customer context store
- **TaskRouter** — Skills-based routing for human handoff
- **Sync** — Real-time fraud flag storage
- **Serverless** — Functions + Assets hosting

---

## Cleanup / Reset

```bash
# Purge Memory observations for Robert Tables
cd owl-bank-agent
node purge-profile.js

# Close any open conversations
cd ..
node close_conversations.js
```

---

## Troubleshooting

| Issue                                                | Fix                                                                           |
| ---------------------------------------------------- | ----------------------------------------------------------------------------- |
| `conversationConfiguration` XML warning (12200)      | Known TAC beta issue — harmless, doesn't affect functionality                 |
| "No active WebSocket connection" error after handoff | Expected — ConversationRelay closes but a queued message arrives late         |
| Intelligence webhook shows no data                   | Check CI operator configuration in Twilio Console and verify webhook URL      |
| Flex plugin not updating                             | Hard refresh Flex, check plugin is released (not just deployed)               |
| Studio handoff returns 400                           | The sentiment handoff bypasses Studio — uses direct `<Enqueue>` TwiML instead |
| Logs too noisy                                       | Set `TWILIO_LOG_LEVEL=warn` in `.env`                                         |

---

## Customising for Your Own Demo

1. **Change the customer** — update the phone number in `.env` (`+447356176448`) and the system prompt in `main.ts`
2. **Change the scenario** — edit the system instructions in `main.ts` (lines 25–43) and the Studio flow copy
3. **Change the voice** — TAC ConversationRelay voice is configured in the TwiML response
4. **Change the handoff threshold** — set `INTELLIGENCE_SENTIMENT_THRESHOLD` in `.env` (default: 0.35)
5. **Change the Flex layout** — edit components in `owl-bank-flex-plugin/src/components/`
