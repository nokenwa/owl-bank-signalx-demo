#!/usr/bin/env node

/**
 * Script to delete all observations and conversation summaries for a profile
 * Usage: node purge-profile.js <profileId or phone/email>
 */

import { config } from "dotenv";
import axios from "axios";

config({ path: ".env" });

const ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID;
const AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN;
const MEMORY_STORE_ID = process.env.TWILIO_MEMORY_STORE_ID || process.argv[3];

if (!ACCOUNT_SID || !AUTH_TOKEN) {
  console.error(
    "Missing required env vars: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN",
  );
  process.exit(1);
}

if (!MEMORY_STORE_ID) {
  console.error(
    "Missing TWILIO_MEMORY_STORE_ID env var or pass as second argument: node purge-profile.js <identifier> <memoryStoreId>",
  );
  process.exit(1);
}

const BASE_URL = "https://memory.twilio.com/v1";

const client = axios.create({
  auth: {
    username: ACCOUNT_SID,
    password: AUTH_TOKEN,
  },
  baseURL: BASE_URL,
});

async function lookupProfile(identifier) {
  console.log(`Looking up profile for: ${identifier}`);

  // Try to determine if it's a phone or email
  const isPhone = /^\+?[\d\s\-()]+$/.test(identifier);
  const idType = isPhone ? "phone" : "email";

  try {
    const response = await client.get(
      `/Stores/${MEMORY_STORE_ID}/ProfilesLookup`,
      {
        params: {
          identifier_type: idType,
          identifier_value: identifier,
        },
      },
    );

    if (response.data && response.data.profile_id) {
      console.log(`✓ Found profile: ${response.data.profile_id}`);
      return response.data.profile_id;
    } else {
      console.error("Profile not found");
      return null;
    }
  } catch (error) {
    console.error(
      "Failed to lookup profile:",
      error.response?.data || error.message,
    );
    return null;
  }
}

async function listObservations(profileId) {
  console.log(`\nFetching observations for profile ${profileId}...`);

  try {
    const response = await client.get(
      `/Stores/${MEMORY_STORE_ID}/Profiles/${profileId}/Observations`,
    );

    console.log("Full response:", JSON.stringify(response.data, null, 2));
    return response.data.observations || [];
  } catch (error) {
    console.error(
      "Failed to list observations:",
      error.response?.data || error.message,
    );
    return [];
  }
}

async function deleteObservation(profileId, observationId) {
  try {
    await client.delete(
      `/Stores/${MEMORY_STORE_ID}/Profiles/${profileId}/Observations/${observationId}`,
    );
    console.log(`  ✓ Deleted observation: ${observationId}`);
  } catch (error) {
    console.error(
      `  ✗ Failed to delete observation ${observationId}:`,
      error.response?.data || error.message,
    );
  }
}

async function listSummaries(profileId) {
  console.log(`\nFetching conversation summaries for profile ${profileId}...`);

  try {
    const response = await client.get(
      `/Stores/${MEMORY_STORE_ID}/Profiles/${profileId}/ConversationSummaries`,
    );

    console.log("Response status:", response.status);
    console.log("Response keys:", Object.keys(response.data));
    console.log("Full response:", JSON.stringify(response.data, null, 2));

    return (
      response.data.conversation_summaries ||
      response.data.summaries ||
      response.data ||
      []
    );
  } catch (error) {
    console.error(
      "Failed to list summaries:",
      error.response?.data || error.message,
    );
    return [];
  }
}

async function deleteSummary(profileId, summaryId) {
  try {
    await client.delete(
      `/Stores/${MEMORY_STORE_ID}/Profiles/${profileId}/ConversationSummaries/${summaryId}`,
    );
    console.log(`  ✓ Deleted summary: ${summaryId}`);
  } catch (error) {
    console.error(
      `  ✗ Failed to delete summary ${summaryId}:`,
      error.response?.data || error.message,
    );
  }
}

async function main() {
  const input = process.argv[2];

  if (!input) {
    console.error('Usage: node purge-profile.js <profileId>');
    process.exit(1);
  }

  console.log(`Memory Store ID: ${MEMORY_STORE_ID}\n`);

  // Use the profile ID directly (skip lookup)
  const profileId = input;
  console.log(`Using profile: ${profileId}\n`);

  // Delete observations
  const observations = await listObservations(profileId);
  const obsArray = Array.isArray(observations) ? observations : [];
  console.log(`Found ${obsArray.length} observation(s)\n`);
  if (obsArray.length > 0) {
    console.log(
      "Sample observation structure:",
      JSON.stringify(obsArray[0], null, 2),
    );
  }
  for (const obs of obsArray) {
    const obsId = obs.sid || obs.id || obs.observation_id;
    if (obsId) {
      await deleteObservation(profileId, obsId);
    }
  }

  // Delete summaries
  const summaries = await listSummaries(profileId);
  const summaryArray = Array.isArray(summaries) ? summaries : [];
  console.log(`Found ${summaryArray.length} summary/summaries\n`);
  if (summaryArray.length > 0) {
    console.log(
      "Sample summary structure:",
      JSON.stringify(summaryArray[0], null, 2),
    );
  }
  for (const summary of summaryArray) {
    const summaryId = summary.sid || summary.id || summary.summary_id;
    if (summaryId) {
      await deleteSummary(profileId, summaryId);
    }
  }

  console.log("\n✓ Profile cleanup complete");
}

main().catch(console.error);
