process.stdin.resume();
process.stdin.on("end", () => {
  process.stdout.write(
    JSON.stringify({
      version: "1.0",
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><text x="1" y="5">vfig</text></svg>',
      confidence: 0.57,
      provenance: {
        fixture: "vfig-svg",
      },
    }),
  );
});
