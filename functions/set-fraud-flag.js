/**
 * Owl Bank – Set Fraud Flag in Twilio Sync
 * Called from Studio when Robert replies "N" to the fraud SMS.
 * Stores context so WhatsApp and Voice channels can pick it up.
 */
const Twilio = require("twilio");

exports.handler = async function (context, event, callback) {
  const client = context.getTwilioClient();
  const syncSid = context.SYNC_SERVICE_SID;

  const phone = (event.phone || "").replace(/\D/g, "");
  if (!phone) {
    return callback(null, {
      success: false,
      error: "No phone number provided",
    });
  }

  const docKey = `fraud-${phone}`;
  const docData = {
    name: event.name || "Robert Tables",
    phone: event.phone,
    flagged: true,
    amount: event.amount || "$2,500.00",
    accountMask: event.accountMask || "*8943",
    channel: "sms",
    flaggedAt: new Date().toISOString(),
  };

  try {
    // Upsert the Sync document
    try {
      await client.sync.v1
        .services(syncSid)
        .documents(docKey)
        .update({ data: docData });
    } catch (e) {
      if (e.code === 20404) {
        await client.sync.v1.services(syncSid).documents.create({
          uniqueName: docKey,
          data: docData,
          ttl: 86400, // 24 hours
        });
      } else {
        throw e;
      }
    }

    console.log(`[set-fraud-flag] Stored fraud flag for ${phone}`);
    return callback(null, { success: true, docKey });
  } catch (err) {
    console.error("[set-fraud-flag] Error:", err.message);
    return callback(null, { success: false, error: err.message });
  }
};
