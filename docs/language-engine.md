# 无模型中文行动解析器

`RuleBasedLanguageEngine` 使用词典和可见实体名称/别名做保守匹配，不加载模型、不访问网络；可用于低配置主机。它输出建议，不能执行行动、创建实体或修改世界。调用者必须只提供当前玩家可见、当前可交互的实体，并在执行前通过权威游戏引擎进行身份、权限、目标、规则和状态版本校验。

```ts
import { RuleBasedLanguageEngine } from '../packages/language-engine/src/index';

const engine = new RuleBasedLanguageEngine();
const result = await engine.parse('我打算检查一下这个箱子', [
  { id: 'chest-1', name: '木箱', aliases: ['箱子'] },
]);
// { intent: 'INVESTIGATE', targetId: 'chest-1', status: 'recognized', confidence: 0.8 }
```

`status: 'clarification'` 时展示 `clarification`，不得执行；目标缺失、重名、多行动、常见否定、假设和引号表达会请求澄清。支持的词汇与规则集中在 `packages/language-engine/src/index.ts`；`confidence` 是固定启发式值，不是经过评测的概率，不代表行动合法。

该解析器使用简单字符串匹配，不理解完整语义，复杂句、省略、指代、错别字、未收录动作、歧义和多步骤行动可能无法识别，也可能误判，不能将上述检查当成完备的安全机制。开发时应持续补充真实样例和评测；更复杂的请求应交由房主裁定或未来可选的模型辅助。当前还没有将解析器接入房间、网络或游戏界面。

## 模型评测起步

运行 `npm run eval:language` 可用手工样例检查当前规则基线。样例位于 `data-examples/language/eval.seed.json`，仅用于检查评测流程，样本极少、不独立且非真实数据；不可当训练数据、正式测试集或泛化能力证据。2026-12-23 首次运行：12 条中 10 条意图和目标完全匹配，两个未识别样例为“打听”和“说说话”，未知样例未被错误接受。后续需采集经许可、人工标注且按表达或游戏会话去重拆分的训练、验证和独立测试数据，并评估各类召回、歧义拒绝、实体映射和 CPU 延迟。
