exports.handler = async function (context, event, callback) {
  const client = context.getTwilioClient();
  const twiml = new Twilio.twiml.VoiceResponse();

  const callSid = event.CallSid;
  const tacTwimlUrl = context.TAC_TWIML_URL;
  const transcribeCallback = context.TRANSCRIBE_CALLBACK_URL;

  twiml.say(
    "This call will be recorded and transcribed. Please leave your message after the beep.",
  );
  const start = twiml.start();
  start.recording({
    channels: "dual",
    transcribe: true,
  });
  twiml.redirect({ method: "POST" }, tacTwimlUrl);
  return callback(null, twiml);
};
