exports.handler = function (_context, _event, callback) {
  const response = new Twilio.Response();
  response.setStatusCode(302);
  response.appendHeader("Location", "/approval.html");
  callback(null, response);
};
