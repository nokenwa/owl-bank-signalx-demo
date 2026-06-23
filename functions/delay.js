exports.handler = async (context, event, callback) => {
  // Delay for 8 seconds
  await new Promise((resolve) => setTimeout(resolve, 8000));

  // Return success response for Studio flow
  const response = new Twilio.Response();
  response.setStatusCode(200);
  response.appendHeader("Content-Type", "application/json");
  response.setBody({
    success: true,
    message: "Delay complete",
  });

  callback(null, response);
};
