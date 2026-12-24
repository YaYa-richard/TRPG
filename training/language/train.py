"""Train a small CPU intent-classification demonstration, not a deployable KP."""
from __future__ import annotations
import argparse
import hashlib
import json
import random
import time
from collections import Counter
from pathlib import Path
import numpy as np
import torch
import transformers
from torch.utils.data import DataLoader, Dataset
from transformers import AutoModelForSequenceClassification, AutoTokenizer

MODEL = 'uer/chinese_roberta_L-2_H-128'
REVISION = '151f4204cbb5784c4126a89a94ef0bb044273ac0'
LABELS = ['INVESTIGATE', 'MOVE', 'QUESTION', 'TALK', 'OBSERVE', 'UNKNOWN']

class TextDataset(Dataset):
    def __init__(self, examples, tokenizer):
        self.items = examples
        self.encodings = tokenizer([item['text'] for item in examples], truncation=True, padding=True, max_length=64, return_tensors='pt')
    def __len__(self): return len(self.items)
    def __getitem__(self, i):
        return {**{k: v[i] for k, v in self.encodings.items()}, 'labels': torch.tensor(LABELS.index(self.items[i]['intent']))}

def load_data(path):
    data = json.loads(Path(path).read_text(encoding='utf-8'))
    train = [{'text': text, 'intent': label} for label, texts in data['train'].items() for text in texts]
    val = data['validation']
    for split in (train, val):
        if not split or any(not x['text'].strip() or x['intent'] not in LABELS for x in split): raise ValueError('无效或空的样本')
        if len({x['text'].strip() for x in split}) != len(split): raise ValueError('同一数据集存在重复文本')
    if set(x['text'].strip() for x in train) & set(x['text'].strip() for x in val): raise ValueError('训练与验证数据有重复')
    if set(x['intent'] for x in train) != set(LABELS): raise ValueError('训练集必须覆盖所有标签')
    return train, val

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--data', default='training/language/demo-data.json')
    parser.add_argument('--output', default='models/experiments/intent-demo')
    parser.add_argument('--extra-unknown', help='可选 JSONL：外部 UNKNOWN 训练样例；必须与原始训练和验证集不重复')
    parser.add_argument('--model', default=MODEL)
    parser.add_argument('--revision', default=REVISION)
    parser.add_argument('--epochs', type=int, default=3)
    parser.add_argument('--class-balanced', action='store_true', help='按训练类别频率对交叉熵加权')
    parser.add_argument('--seed', type=int, default=42)
    parser.add_argument('--threads', type=int, default=4)
    args = parser.parse_args()
    if args.epochs < 1 or args.threads < 1: parser.error('epochs 和 threads 必须大于零')
    random.seed(args.seed); np.random.seed(args.seed); torch.manual_seed(args.seed); torch.set_num_threads(args.threads)
    train, val = load_data(args.data)
    extra = []
    if args.extra_unknown:
        for line in Path(args.extra_unknown).read_text(encoding='utf-8').splitlines():
            item = json.loads(line)
            if item.get('intent') != 'UNKNOWN' or not isinstance(item.get('text'), str) or not item['text'].strip():
                raise ValueError('外部训练样例必须包含非空文本和 UNKNOWN 标签')
            extra.append({'text': item['text'].strip(), 'intent': 'UNKNOWN'})
        seen = {x['text'].strip() for x in train + val}
        for item in extra:
            if item['text'] in seen: raise ValueError('外部数据与训练集、验证集或自身重复')
            seen.add(item['text'])
        train.extend(extra)
    tok = AutoTokenizer.from_pretrained(args.model, revision=args.revision)
    model = AutoModelForSequenceClassification.from_pretrained(args.model, revision=args.revision, num_labels=len(LABELS), id2label=dict(enumerate(LABELS)), label2id={label: i for i, label in enumerate(LABELS)})
    model.to('cpu')
    dataset = TextDataset(train, tok); validation = TextDataset(val, tok)
    loader = DataLoader(dataset, batch_size=8, shuffle=True, generator=torch.Generator().manual_seed(args.seed))
    optimizer = torch.optim.AdamW(model.parameters(), lr=5e-5)
    counts = Counter(item['intent'] for item in train)
    weights = torch.tensor([len(train) / (len(LABELS) * counts[label]) for label in LABELS], dtype=torch.float32) if args.class_balanced else None
    criterion = torch.nn.CrossEntropyLoss(weight=weights)
    started = time.monotonic()
    for epoch in range(args.epochs):
        model.train(); losses = []
        for batch in loader:
            optimizer.zero_grad(); labels = batch.pop('labels'); logits = model(**batch).logits; loss = criterion(logits, labels); loss.backward(); optimizer.step(); losses.append(loss.item())
        print(f'epoch {epoch+1}/{args.epochs}: loss={sum(losses)/len(losses):.4f}', flush=True)
    model.eval()
    with torch.no_grad():
        logits = model(**{k: v for k, v in validation.encodings.items()}).logits
        predictions = logits.argmax(dim=-1).tolist()
    correct = sum(LABELS[pred] == item['intent'] for pred, item in zip(predictions, val))
    matrix = {label: dict(Counter(LABELS[p] for p, item in zip(predictions, val) if item['intent'] == label)) for label in LABELS}
    output = Path(args.output); output.mkdir(parents=True, exist_ok=True)
    model.save_pretrained(output, safe_serialization=True); tok.save_pretrained(output)
    report = {'warning': '演示数据极少，验证集非独立真实数据，不可用于部署或推断泛化能力。', 'base_model': args.model, 'revision': args.revision, 'seed': args.seed, 'device': 'cpu', 'epochs': args.epochs, 'class_balanced': args.class_balanced, 'train_class_counts': dict(counts), 'train_count': len(train), 'extra_unknown_count': len(extra), 'extra_unknown_sha256': hashlib.sha256(Path(args.extra_unknown).read_bytes()).hexdigest() if args.extra_unknown else None, 'validation_count': len(val), 'validation_correct': correct, 'validation_accuracy': correct/len(val), 'unknown_false_accepts': sum(item['intent'] == 'UNKNOWN' and LABELS[pred] != 'UNKNOWN' for pred, item in zip(predictions, val)), 'data_sha256': hashlib.sha256(Path(args.data).read_bytes()).hexdigest(), 'torch_version': torch.__version__, 'transformers_version': transformers.__version__, 'confusion': matrix, 'elapsed_seconds': round(time.monotonic()-started, 2), 'predictions': [{'text': x['text'], 'expected': x['intent'], 'predicted': LABELS[p]} for x, p in zip(val, predictions)]}
    (output/'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps(report, ensure_ascii=False, indent=2), flush=True)

if __name__ == '__main__': main()
