# AuraBot 插件模板（API 3）

每个仓库可以维护多个插件，每个插件有独立的配置和版本号。

## 启动开发环境

准备 DeepSeek Harness、Node.js 22.18 或更高版本和 pnpm 12.x（推荐）。克隆[主框架 v2](https://github.com/aureth-labs/dsh-aurabot/tree/v2)，在主框架根目录运行 `pnpm install --frozen-lockfile`。

1. 在 GitHub 点击 **Use this template**，创建自己的仓库，例如 `alice/my-bots`。
2. 在已安装依赖的 AuraBot V2 主框架根目录执行 `pnpm clone`，分别填写 GitHub 用户名和仓库名。也可以直接运行 `pnpm clone alice/my-bots`。
3. 在同一位置执行 `pnpm new weather`。选择目标仓库，确认插件名和显示名，然后选择是否涉及独立前端。
4. 编辑 `plugins/alice/my-bots/modules/weather/src/index.ts`。需要独立前端时，编辑 `client/Panel.tsx`。开发模式自动发现插件和文件变更。在主框架根目录运行 `pnpm dev`。已运行时无需重启，嵌套的新版模板仓库也可作为启动入口。

只克隆可信仓库。提交插件时进入 `plugins/alice/my-bots`，该目录保留自己的 Git 历史和远程地址。框架会提供 `aurabot` 开发接口，无需手动复制 SDK。

在插件仓库根目录执行 `pnpm install --frozen-lockfile`，安装脚本会将 `aurabot` 链接到主框架的 `packages/sdk`。刚用 `pnpm new` 添加插件或修改依赖时，改用 `pnpm install` 并提交更新后的锁文件。

### 已有独立仓库

也可将插件仓库与主框架 `dsh-aurabot` 放在同一父目录，在插件仓库根目录安装依赖并执行 `pnpm dev`。其他布局请在安装前设置 `AURABOT_FRAMEWORK_DIR` 为主框架绝对路径。更换路径或跳过安装脚本后，执行 `pnpm run link:framework`。

启动器复用主框架的 Harness Web、配置和热重载，额外加载当前仓库的插件源码。打开终端打印的完整登录链接，在「Aurabot」里用聊天沙盒验证。只运行可信仓库。同一数据目录只启动一个实例，切换入口前用 Ctrl+C 停掉原实例。自定义 Harness 安装位置可运行 `pnpm dev --configure`。

保存 `src/` 下的源码后，在终端查看带有 `hmr` 的文件名和耗时。改 `client/client.ts` 或它引用的面板组件时，已打开的面板自动更新，后台订阅保持运行。检查配置时，在 WebUI 按 Ctrl+S，再触发一次指令。重复保存相同设置应只收到一条回复。

在 `apply` 内通过 `ctx` 注册指令、监听和定时器。异步任务要返回 Promise，并在收到 `ctx.signal` 的取消信号后停止发送。自行创建的资源通过 `ctx.on('dispose', ...)` 关闭，异步关闭也要返回 Promise。配置决定指令名或定时间隔时，在 `package.json` 的 `aurabot` 中设置 `reloadOnConfig: true`。

保存 `src/index.ts` 后插件自动重载，自定义面板从 `client/client.ts` 加载。无需预先构建发行包。若变更没有生效，检查安全模式、插件开关和已安装的同 ID 插件。额外的第三方依赖需在对应插件工程安装。

模板的插件位于 `modules/<名称>/`。已有平级仓库时可以直接编辑 `modules/auto-reply`，不用再克隆。

## 写第一个指令

```ts
import { Schema, type Ctx } from 'aurabot'

export const name = 'hello'
export const config = Schema.object({ greeting: Schema.string().default('你好') })

export function apply(ctx: Ctx, config: { greeting: string }) {
  ctx.command('hello <text:string>').action(async ({ session }, text) => {
    await session.send(`${config.greeting}，${text}`)
  })
}
```

`pnpm new` 会生成目录、清单和插件入口。社区插件使用 GitHub 用户或组织名作为包的作用域，例如 `@your-org/my-plugin`。模板中的 `@aurabot-plugin` 是官方作用域。配置表单由 Schema 生成。

> 如果只是简单的指令或消息解析（如 BV 号解析、`ping`、定时提醒），无需创建完整包目录，直接写成单文件 ESM `.js` 脚本放入 `data/modules/<id>.js` 或投稿到「脚本市场」即可。

默认情况下，主框架会自动为插件代理按适配器/机器人隔离的配置作用域（可在面板里为指定机器人覆盖部分配置项）。如果插件本身是全局服务、主题、或已在内部自行区分机器人账号，请在入口导出 `export const botScoped = false` 关闭框架级按适配器作用域切换。插件注册的 AI 工具在暴露给模型时会自动加上 `aura-tool-` 前缀，开发时仍可按简短名称定义。

如果新插件提供服务，按服务给包起名。例如 Puppeteer 浏览器服务用 `@my-scope/puppeteer`，数据库驱动用 `@my-scope/database-xxx`，后缀写存储后端。其他类别见[社区服务插件命名](https://aureth-labs.github.io/dsh-aurabot-qq-docs/dev/market-publish#社区服务插件命名)。

## 单独检查和构建发行包

```sh
pnpm install --frozen-lockfile
pnpm --dir modules/auto-reply run check
pnpm --dir modules/auto-reply run build
pnpm run dry-run
```

两个仓库的 `pnpm dev` 都优先读取 `src/index.ts`，无需更改清单中的 `lib/index.js` 发布入口。上面的编译步骤适用于单独检查模板仓库。

## 选用示例

| 目录 | 可以参考的写法 |
| --- | --- |
| auto-reply | 中间件、规则测试接口、TSX 配置面板 |

轻量单文件示例（`bv-parse`、`ping`、`remind`）已迁至「脚本市场」以单文件 JS 形式提供。

## 发行

`pnpm run dry-run` 将 ZIP 写入根目录的 dist。正式发布由仓库工作流根据插件版本生成 Release，并将下载地址、字节数和 SHA-256 写入仓库根目录的 `.aurabot/versions.json`。将该清单的稳定链接交给市场收录。

Release 会检出主框架 `v2`，安装两边的锁定依赖，运行类型检查和测试。它会检查所有插件的 `package.json`，包括版本号保持不变的插件。发布流程根据清单中的包名和版本生成独立的产物记录。上传前会用实际 ZIP 的地址、大小和哈希再次检查清单，并按市场构建器生成索引条目。校验失败时，在 Actions 对应步骤可看到文件、字段和原因。两份发布规范见市场仓库的 [package.schema.json](https://github.com/aureth-labs/dsh-aurabot-qq-market-dev/blob/main/data/schemas/package.schema.json) 和 [market.schema.json](https://github.com/aureth-labs/dsh-aurabot-qq-market-dev/blob/main/data/schemas/market.schema.json)。


## 面板与编辑器类型

参考 `modules/auto-reply/client/`。在 `client.ts` 导出入口，在 `Panel.tsx` 写组件，在 `panel.css` 写样式。后端通过 `ctx.server` 提供面板调用的路由。

SDK 统一从 `aurabot` 导入。VS Code 中对 `Ctx`、`Session` 或 `Bot` 使用「转到定义」，即可进入对应的声明文件。插件清单无需声明该依赖。发行包保留此导入，由宿主在加载时提供实现。

## 平台范围、消息与任务（V2 beta.32 起）

插件从 `aurabot` 导入 `h`、`Schema` 和类型。构建时保留这个导入，交给宿主加载。跨平台插件使用 Satori 元素。文字用 `h.text(text)` 包裹，图片用 `h.image(url)`，语音用 `h.voice(url)`，引用用 `h.quote(messageId)`。富媒体和合并转发应按 Satori XML 结构组织，先检查目标适配器是否支持，必要时降级为普通消息。不要把用户文本拼进 XML，也不要向通用会话发送 CQ 码。

整个插件只供 QQ 使用时，在 package.json 的 aurabot 对象中声明 `"platforms": ["qq", "onebot"]`。通用插件声明 `["*"]`。命令可能仍出现在管理页面，实际匹配、消息中间件和聊天工具按会话平台过滤。通用插件中的 QQ 专用部分用子上下文注册。仍需核对账号、群角色和接口权限。

~~~ts
import { h, type Ctx } from 'aurabot'

export function apply(ctx: Ctx) {
  const qq = ctx.platform('qq', 'onebot')
  qq.command('示例').action(() => h.text('这是 QQ 限定命令'))
  qq.tool(({ target }) => !target ? [] : [{
    name: 'qq_target_info',
    description: '查看当前 QQ 会话类型，不发消息',
    properties: {},
    execute: () => ({ type: target.type }),
  }])
}
~~~

### 后台任务

`ctx.setInterval(fn, ms, label)` 和 `ctx.setTimeout(fn, ms)` 均返回取消函数。推荐给业务任务起名，便于在「日志 → 后台任务」中查看。一次执行结束后才排下一次。示例中的任务定义应放在插件 apply 内。

~~~ts
const stop = ctx.scheduler.every('检查订阅', '60s', async signal => {
  signal.throwIfAborted()
  await checkUpdates(signal)
}, { timeoutMs: 30000 })
ctx.scheduler.cron('每日整理', '0 3 * * *', organize)
ctx.scheduler.at('单次提醒', Date.now() + 60000, remind)
~~~

间隔可用正整数毫秒或 ms、s、m、h、d。cron 使用宿主本地时区，顺序为分、时、日、月、星期，支持星号、范围、逗号和步长。at 接收 Date 或毫秒时间戳。停止插件、热重载或关闭总开关时释放任务。手动提前取消可调用 stop()。超时或取消会中止 signal，请传给网络请求并在产生副作用前再次检查。宿主不能强行中断同步代码。调度注册只在内存中存在，重启需从插件存储恢复业务计划，重新检查到期时间和完成条件。

### 统一订阅投递

安装并启用社区服务「订阅推送中心」后，来源插件可使用 `ctx.subscriptions.publish`。插件只负责检测业务事件并保存订阅，不接受模型指定任意投递目标。source 来自实际已授权的订阅会话，必须包含 platform、botId、type、id。相同事件重试必须复用 key。

~~~ts
const service = ctx.subscriptions
if (!service) return
const result = await service.publish({
  source,
  key: 'post:' + postId,
  content: [h.text(title), h.image(cover)],
  expiresAt: publishedAt + 86400000,
})
if (result.ok) await markSent(postId)
~~~

路由按来源插件实例和原会话匹配。配置接收人时只能选择在线账号下明确列出的白名单群或私聊。全量模式逐目标记录成功，随机模式首次选择后固定。重试由来源插件在有效期内重新提交，服务会限制重试频率并跳过已确认目标。平台没有确认时仍可能发生重复投递。B站动态、Steam 和洛克王国订阅在未启用服务时沿用原先的订阅目标。使用 `ctx.llm` 时框架会自动归属调用来源，开发者无需改写调用。
