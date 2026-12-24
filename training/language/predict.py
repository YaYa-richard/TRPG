"""Inspect an experimental intent classifier; never execute its output."""
import argparse
import json
import torch
from transformers import AutoModelForSequenceClassification, AutoTokenizer

parser = argparse.ArgumentParser()
parser.add_argument('text')
parser.add_argument('--model', default='models/experiments/intent-demo')
args = parser.parse_args()
tokenizer = AutoTokenizer.from_pretrained(args.model, local_files_only=True)
model = AutoModelForSequenceClassification.from_pretrained(args.model, local_files_only=True)
model.eval()
with torch.no_grad():
    scores = torch.softmax(model(**tokenizer(args.text, truncation=True, max_length=64, return_tensors='pt')).logits, dim=-1)[0]
ranked = sorted(((model.config.id2label[i], float(score)) for i, score in enumerate(scores)), key=lambda x: x[1], reverse=True)
print(json.dumps({'warning': '演示模型，不得直接执行；分数未经校准。', 'text': args.text, 'scores': dict(ranked)}, ensure_ascii=False, indent=2))
