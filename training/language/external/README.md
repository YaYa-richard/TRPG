# 外部语料来源

`unknown-sample.jsonl` 采样自 [trytax/openclaw-zh-intents-50k](https://huggingface.co/datasets/trytax/openclaw-zh-intents-50k)，数据卡声明 MIT 许可、中文、合成生成；源数据集作者为 trytax。固定版本 `5201fbdbf875b5ad87335d5d114a61636e6243fe` 的 `data/train.jsonl`，SHA-256 为 `e36ed5d119e9ce7f83562a1b823b30ca5faaf4b94e4f35d6ef2dd673e53fa90f`。原始语料与其许可证信息可在上述地址获取。

以 Python `random.Random(42)` 从原始训练集按文本去重后，分别从 `weather.query`、`code.write`、`code.debug` 随机选 4 条；保留原始 ID、源类别和文本。人工检查后把这些显然不属于本项目当前 5 种跑团行动的句子映射为 `UNKNOWN`。原始数据为模板合成且领域是日常助手，它只提供离题负例，不能证明能识别跑团行动或拒绝复杂游戏语句，也不代表真实用户分布。此采样未经外部人工标注审核，不用于正式部署。
