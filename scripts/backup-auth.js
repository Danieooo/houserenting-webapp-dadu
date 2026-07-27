function selectAuthMethod({
  clientId,
  clientSecret,
  refreshToken,
  serviceAccountKey,
}) {
  if (clientId && clientSecret && refreshToken) {
    return 'oauth2';
  }

  if (serviceAccountKey) {
    return 'service-account';
  }

  return null;
}

module.exports = { selectAuthMethod };
