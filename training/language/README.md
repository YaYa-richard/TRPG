# 中文行动意图模型：训练试验

这里训练的是六分类编码器（调查、移动、询问、交谈、观察、未知），不生成 NPC 台词、不识别实体、不修改游戏状态，也没有接入游戏。它不是可发布模型；类别覆盖、真实语料、实体识别、低置信度拒绝、规则协同和 Windows 推理仍需开发。

## 安装与训练

Python 3.10；在 Linux 创建虚拟环境并安装 CPU 依赖（首次需要网络）：

```bash
python3 -m venv training/language/.venv
source training/language/.venv/bin/activate
python -m pip install --index-url https://download.pytorch.org/whl/cpu torch==2.5.1
python -m pip install transformers==4.46.3 numpy==1.26.4 safetensors==0.8.0
python training/language/train.py
python training/language/predict.py "向管家打听情况"
```

Windows 使用 `training\language\.venv\Scripts\activate` 激活，其他命令一致。CPU PyTorch wheel 与 Python 版本需匹配。脚本下载固定版本的 `uer/chinese_roberta_L-2_H-128` 预训练权重，默认只用 CPU；演示结果、模型和报告写入 `models/experiments/intent-demo`，该目录不会提交 Git。`--epochs`、`--threads`、`--seed`、`--output` 可调整。重复运行会覆盖同目录的模型和报告；要保留之前结果请指定新的输出目录。

## 数据与质量

`demo-data.json` 是手写的少量演示句子，不足以训练可靠模型。脚本拒绝空值、重复文本和训练集与验证集完全相同的文本，但无法自动识别模板相似、同一会话或同一作者带来的泄漏。示例验证集与训练集同样由开发者编写，指标只用于证明流程运行，不能用来估计真实效果。报告包含逐条预测和混淆矩阵，不能把 softmax 或训练集准确率直接当成安全置信度。

真正训练前应先确定标签和多行动、否定、未知的标注规则；收集经许可的真实表达并按会话/表达模板拆分，保留独立测试集；验证标签一致性；对基线和模型使用同一测试集，记录每类指标、误接受率和 Windows CPU 的延迟与内存。目标实体只能映射到玩家有权看到的实体，所有模型建议仍须由权威规则引擎验证。生成式 KP 需要另一套模型或模板。

## 本机试验记录（2026-12-23）

Linux、CPU（4 线程）、Python 3.10、PyTorch 2.5.1+cpu、Transformers 4.46.3；固定基座版本为 `151f4204cbb5784c4126a89a94ef0bb044273ac0`。训练集 72 条，验证集 12 条，均为手写演示数据。同一种子先跑 3 轮，再根据第一次结果尝试 10 轮：

| 轮数 | 验证集完全分类正确 | UNKNOWN 被判作其他类别 |
| --- | --- | --- |
| 3 | 5 / 12 | 2 / 2 |
| 10 | 9 / 12 | 0 / 2 |

10 轮时两条 MOVE 都被判为 UNKNOWN，另一条 OBSERVE 被判为 INVESTIGATE。由于重复查看同一小验证集并据此试验轮数，它不再是独立验证，结果不能作为实际准确率、安全性或模型优劣的证据。10 轮模型和逐条结果在本机 `models/experiments/intent-demo-10/`，运行 `python training/language/predict.py "向管家打听情况" --model models/experiments/intent-demo-10` 可查看未经校准的分数。仅做本地试验；未做 ONNX 导出、实体识别、Windows CPU 测试、规则接入或真实语料评测，禁止用于自动行动。

本机没有 `python3-venv`，所以本次依赖安装在临时目录 `/tmp/trpg-model-deps`，预测时需在命令前加 `PYTHONPATH=/tmp/trpg-model-deps`；临时目录清理后需按上方步骤重新安装依赖。


## 外部语料探索（2026-12-23）

从公开的 [openclaw-zh-intents-50k](https://huggingface.co/datasets/trytax/openclaw-zh-intents-50k) 训练集中选取 12 条天气和编程请求作为 `UNKNOWN`，原语料标注为 MIT、合成数据；来源、版本、选取方式和使用边界见 [外部语料说明](external/README.md)。其原始类别并非跑团动作，不能直接作为跑团意图正样本。增强后重新训练，并尝试按类别频率加权，样本组成、训练步数均与原模型不同。

另写了 26 条探针，做完全重复检查；与训练样例同属开发者手写，且平衡训练是在查看前两组结果后追加，因此不能作为独立测试集。以下是探索结果，不可推广为真实准确率：

| 模型 | 26 条完全分类正确 | 6 条 UNKNOWN 中误判为行动 |
| --- | --- | --- |
| 原模型（72 条训练） | 21 | 4 |
| 加入外部负例（84 条训练） | 11 | 1 |
| 加入负例并按类别加权 | 20 | 3 |

外部负例模型把不少正常行动判为未知；加权模型仍会把“不用检查门锁”“检查柜子再攻击守卫”判作调查。没有任何模型接入游戏或自动执行；继续以现有规则和人工澄清为保底。完整逐条结果见 [探索报告](reports/2026-12-23-exploratory.json)。

复现训练（需要先按上文安装依赖）：

```bash
python training/language/train.py --epochs 10 --threads 4 --extra-unknown training/language/external/unknown-sample.jsonl --output models/experiments/intent-external-10
python training/language/train.py --epochs 10 --threads 4 --class-balanced --extra-unknown training/language/external/unknown-sample.jsonl --output models/experiments/intent-balanced-10
python training/language/evaluate.py models/experiments/intent-demo-10 models/experiments/intent-external-10 models/experiments/intent-balanced-10
```

本机仍使用临时依赖目录，需在命令前添加 `PYTHONPATH=/tmp/trpg-model-deps`。未来需要经授权、经标注的真实跑团正负样例与独立测试数据，才能判断这些方法是否有效。
