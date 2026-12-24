import { readFile } from 'node:fs/promises';
import { RuleBasedLanguageEngine, type ActionIntent, type VisibleEntity } from '../packages/language-engine/src/index';

interface Example { text: string; intent: ActionIntent; targetId?: string }
interface Dataset { description: string; entities: VisibleEntity[]; examples: Example[] }
const path = process.argv[2] ?? 'data-examples/language/eval.seed.json';
const data = JSON.parse(await readFile(path, 'utf8')) as Dataset;
const engine = new RuleBasedLanguageEngine();
let intentCorrect = 0, exactCorrect = 0, unsafeAccepts = 0;
for (const example of data.examples) {
  const actual = await engine.parse(example.text, data.entities);
  if (actual.intent === example.intent) intentCorrect++;
  if (actual.intent === example.intent && actual.targetId === example.targetId) exactCorrect++;
  if (example.intent === 'UNKNOWN' && actual.status === 'recognized') unsafeAccepts++;
  if (actual.intent !== example.intent || actual.targetId !== example.targetId) {
    console.log(JSON.stringify({ text: example.text, expected: { intent: example.intent, targetId: example.targetId }, actual }));
  }
}
console.log(JSON.stringify({ dataset: path, description: data.description, total: data.examples.length, intentCorrect, exactCorrect, unsafeAccepts }, null, 2));
