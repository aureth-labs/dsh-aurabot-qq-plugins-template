# 关键词自动回复（示例）

示例独立于插件工作区，默认不加载、不发布。先在插件仓库根目录运行 `pnpm install` 链接主框架，再按需执行以下命令。

```sh
pnpm --dir examples/auto-reply install --frozen-lockfile
pnpm --dir examples/auto-reply run check
pnpm --dir examples/auto-reply test
```

本例同时展示中间件和按需工具。中间件每条消息都能执行。管理员私聊时，模型可以从插件的 `toolSummary` 发现只读的 `auto_reply_check`，加载后用 `text` 检查规则是否命中。工具不会发消息或输出规则内容。普通成员和群聊看不到该工具。

实际开发时，使用 `toolNames` 声明工具清单。多工具插件可按当前可见的工具名生成概览，设置 `always: true` 的工具默认常驻。

比 `bv-parse` 多两件事：**有自己的面板**，**规则存在配置里**。

- 中间件：命中规则就直接回，不消耗模型（`alsoToModel` 打开才继续交给模型）
- 面板：加/删/改规则，保存后写回模块配置
- 接口：`GET /rules` 列出规则与正则编译错误，`POST /test` 拿一段话试匹配

```text
examples/auto-reply/
  src/index.ts          插件本体（中间件 + 两个接口）
  client/client.ts      面板入口，构建产物为 dist/panel.js
  client/Panel.tsx      React 面板组件
  client/panel.css      面板样式
  test/                 单测，不进发布包
```

面板读的是 `settings.rules`，保存用 `save({ rules })`；`call('/test', { text })` 打自己的 POST 接口。
正则写错不会抛异常，只会不命中，错误信息显示在对应那行的提示里。

## 规则数据与表格编辑

规则保存在宿主配置 JSON 的 `ext[模块 ID].rules` 数组里。面板按添加时间倒序展示，搜索匹配内容或回复不会改变匹配优先级。点击示例或用自然语言描述需求，发送后由全局模型生成草稿，核对并保存才会生效。`{match}` 引用命中的原文。例如 `^[0-9]{4,5}$` 配合 `https://example.com/t/topic/{match}/` 会回复纯数字 `12120`，跳过「我今天花了12120」。

规则按顺序保存在当前实例配置的 `rules` 数组中。编辑器一行对应一条规则，保存时提交整张表，匹配时采用第一条命中的规则。

| 列 | 存储字段 | 取值 |
| --- | --- | --- |
| 匹配方式 | match | contains 或 regex |
| 关键词或正则 | pattern | 必填字符串 |
| 回复内容 | reply | 必填字符串，支持 {user} |
| 继续交给模型 | alsoToModel | 布尔值，默认 false |

测试匹配只读取输入和当前规则。添加、修改或删除行后点击保存才会写入配置。
