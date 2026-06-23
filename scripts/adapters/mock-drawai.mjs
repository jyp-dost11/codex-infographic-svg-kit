const scenePath = process.argv[2];

if (!scenePath) {
  console.error(
    "Usage: node scripts/adapters/mock-drawai.mjs path/to/scene.json",
  );
  process.exit(1);
}

process.stdin.resume();
process.stdin.on("end", () => {
  process.stdout.write(
    JSON.stringify({
      version: "1.0",
      scenePath,
      confidence: 0.81,
      provenance: {
        fixture: "drawai-scene-path",
      },
    }),
  );
});
