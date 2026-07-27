const {
  parseCredentialPayload,
  prepareRotationArtifact,
} = require('./adminCredentialRotation');

async function readStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function main() {
  const payload = await readStdin();
  const input = parseCredentialPayload(payload);
  const result = await prepareRotationArtifact(input);

  console.log(`Rotation artifact prepared at ${result.outputPath}`);
  console.log('The plaintext password was not written to disk.');
}

main().catch((error) => {
  console.error(`Unable to prepare rotation: ${error.message}`);
  process.exitCode = 1;
});
