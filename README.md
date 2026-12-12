# AuraBot 插件模板（API 3）

每个仓库可以维护多个插件，每个插件有独立的配置和版本号。

## 启动开发环境

准备 DeepSeek Harness、Node.js 22.18 或更高版本和 pnpm 11.1.2。克隆[主框架 v2](https://github.com/aureth-labs/dsh-aurabot/tree/v2)，在主框架根目录运行 `pnpm install --frozen-lockfile`。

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
