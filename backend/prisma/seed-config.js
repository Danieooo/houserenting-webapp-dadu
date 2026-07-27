function getRequiredEnv(env, name) {
  const value = env[name]?.trim();
  if (!value) {
    throw new Error(`${name} is required to create the seed admin user`);
  }
  return value;
}

function getSeedAdminCredentials(env = process.env) {
  return {
    email: getRequiredEnv(env, 'SEED_ADMIN_EMAIL'),
    password: getRequiredEnv(env, 'SEED_ADMIN_PASSWORD'),
  };
}

module.exports = { getSeedAdminCredentials };
