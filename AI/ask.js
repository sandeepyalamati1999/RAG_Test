// Ask your documents from the terminal: npm run ask -- "your question"
const { answerQuestion } = require('./ragService');

const question = process.argv.slice(2).join(' ').trim();

async function main() {
  if (!question) return console.log('Usage: npm run ask -- "your question"');
  const { answer, sources } = await answerQuestion(question);
  console.log(`\nAnswer: ${answer}\n`);
  if (sources.length) console.log('Chunks given to the LLM:');
  sources.forEach((s) => console.log(`  ${s.score.toFixed(2)}  ${s.documentName} (chunk ${s.chunkIndex})`));
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exitCode = 1;
});
