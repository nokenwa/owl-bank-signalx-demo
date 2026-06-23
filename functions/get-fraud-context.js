/**
 * Owl Bank – Get Fraud Context from Twilio Sync
 * Called from Studio/WhatsApp flow to retrieve cross-channel context.
 */
const Twilio = require("twilio");

exports.handler = async function (context, event, callback) {
  const client = context.getTwilioClient();
  const syncSid = context.SYNC_SERVICE_SID;

  const phone = (event.phone || "").replace(/\D/g, "");
  if (!phone) {
    return callback(null, { found: false });
  }

  try {
    const doc = await client.sync.v1
      .services(syncSid)
      .documents(`fraud-${phone}`)
      .fetch();

    return callback(null, { found: true, ...doc.data });
  } catch (err) {
    if (err.code === 20404) {
      return callback(null, { found: false });
    }
    return callback(null, { found: false, error: err.message });
  }
};
