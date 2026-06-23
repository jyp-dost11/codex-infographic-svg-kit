process.stdin.resume();
process.stdin.on("end", () => {
  process.stdout.write(
    JSON.stringify({
      version: "1.0",
      ocrBlocks: [
        {
          id: "ocr-mutated-value",
          text: "25.3%",
          bbox: {
            x: 100,
            y: 100,
            width: 50,
            height: 20,
          },
          confidence: 0.83,
          language: "ko",
        },
      ],
      confidence: 0.54,
      provenance: {
        fixture: "ocr-json",
      },
    }),
  );
});
