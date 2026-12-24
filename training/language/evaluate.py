"""Compare models on an explicitly exploratory probe; no automatic deployment."""
import argparse
import json
from collections import Counter
from pathlib import Path
import torch
from transformers import AutoModelForSequenceClassification, AutoTokenizer

parser = argparse.ArgumentParser()
parser.add_argument('--probe', default='training/language/probe.json')
parser.add_argument('--train-data', default='training/language/demo-data.json')
parser.add_argument('--extra-unknown', default='training/language/external/unknown-sample.jsonl')
parser.add_argument('models', nargs='+')
args = parser.parse_args()
data = json.loads(Path(args.probe).read_text(encoding='utf-8'))
items = data['examples']
source = json.loads(Path(args.train_data).read_text(encoding='utf-8'))
used = {x for texts in source['train'].values() for x in texts} | {x['text'] for x in source['validation']}
used |= {json.loads(line)['text'] for line in Path(args.extra_unknown).read_text(encoding='utf-8').splitlines()}
probe_texts = [x['text'] for x in items]
if len(set(probe_texts)) != len(probe_texts) or set(probe_texts) & used:
    raise ValueError('探针与训练、验证数据或自身存在完全重复的文本')
for path in args.models:
    tok = AutoTokenizer.from_pretrained(path, local_files_only=True)
    model = AutoModelForSequenceClassification.from_pretrained(path, local_files_only=True).eval()
    encoded = tok(probe_texts, padding=True, truncation=True, max_length=64, return_tensors='pt')
    with torch.no_grad(): scores = model(**encoded).logits.argmax(dim=-1).tolist()
    predictions = [model.config.id2label[x] for x in scores]
    matrix = {label: dict(Counter(p for p, item in zip(predictions, items) if item['intent'] == label)) for label in sorted({x['intent'] for x in items})}
    print(json.dumps({'model':path, 'notice':data['notice'], 'total':len(items), 'correct':sum(p == i['intent'] for p,i in zip(predictions,items)), 'unknown_false_accepts':sum(p != 'UNKNOWN' and i['intent'] == 'UNKNOWN' for p,i in zip(predictions,items)), 'confusion':matrix, 'mistakes':[{'text':i['text'], 'expected':i['intent'], 'predicted':p} for p,i in zip(predictions,items) if p != i['intent']]}, ensure_ascii=False, indent=2))
