# AuraBot 插件模板（API 3）

一个目录对应一个可独立安装的插件。开发时从 `@aurabot/plugin-api` 导入类型、Schema、消息元素和 Bot 基类。各插件在 `devDependencies` 中引用主框架的 SDK 源码分支 `plugin-api-latest`。安装插件开发依赖时，`aurabot-build-sdk` 将 TypeScript 源码编译为 JavaScript 和类型声明；同一工作区共用编译结果。宿主在运行时提供这些接口。

## 写第一个指令

```ts
import { Schema, type Ctx } from '@aurabot/plugin-api'

export const name = 'hello'
export const config = Schema.object({ greeting: Schema.string().default('你好') })

export function apply(ctx: Ctx, config: { greeting: string }) {
  ctx.command('hello <text:string>').action(async ({ session }, text) => {
    await session.send(`${config.greeting}，${text}`)
  })
}
```

从 `modules/auto-reply` 复制一份开始，改目录名、`package.json` 的 name 和插件导出的 name。社区插件使用 GitHub 用户或组织名作为包的作用域，例如 `@your-org/my-plugin`。模板中的 `@aurabot-plugin` 是官方作用域。配置表单由 Schema 生成。

> 如果只是简单的指令或消息解析（如 BV 号解析、`ping`、定时提醒），无需创建完整包目录，直接写成单文件 ESM `.js` 脚本放入 `data/modules/<id>.js` 或投稿到「脚本市场」即可。

默认情况下，主框架会自动为插件代理按适配器/机器人隔离的配置作用域（可在面板里为指定机器人覆盖部分配置项）。如果插件本身是全局服务、主题、或已在内部自行区分机器人账号，请在入口导出 `export const botScoped = false` 关闭框架级按适配器作用域切换。插件注册的 AI 工具在暴露给模型时会自动加上 `aura-tool-` 前缀，开发时仍可按简短名称定义。

如果新插件提供服务，按服务给包起名。例如 Puppeteer 浏览器服务用 `@my-scope/puppeteer`，数据库驱动用 `@my-scope/database-xxx`，后缀写存储后端。其他类别见[社区服务插件命名](https://aureth-labs.github.io/dsh-aurabot-qq-docs/dev/market-publish#社区服务插件命名)。

## 编译和试运行

```sh
pnpm -r update @aurabot/plugin-api --lockfile-only
pnpm install --frozen-lockfile
pnpm --dir modules/auto-reply run check
pnpm --dir modules/auto-reply run build
pnpm run dry-run
```

本地开发可把源码包放入控制台显示的本地插件目录。入口由 package.json 的 main 指定；使用源码热重载时将它设为 `src/index.ts`。保存后宿主重新加载插件并回收原实例的监听和定时器。发行清单的 main 应指向编译产物，例如 `lib/index.js`。

## 选用示例

| 目录 | 可以参考的写法 |
| --- | --- |
| auto-reply | 中间件、规则测试接口、TSX 配置面板 |

轻量单文件示例（`bv-parse`、`ping`、`remind`）已迁至「脚本市场」以单文件 JS 形式提供。

## 发行

`pnpm run dry-run` 将 ZIP 写入根目录的 dist。正式发布由仓库工作流根据插件版本生成 Release，并将下载地址、字节数和 SHA-256 写入仓库根目录的 `.aurabot/versions.json`。将该清单的稳定链接交给市场收录。

Release 会先检查所有插件的 `package.json`，包括版本号保持不变的插件。发布流程根据清单中的包名和版本生成独立的产物记录。上传前会用实际 ZIP 的地址、大小和哈希再次检查清单，并按市场构建器生成索引条目。校验失败时，在 Actions 对应步骤可看到文件、字段和原因。两份发布规范见市场仓库的 [package.schema.json](https://github.com/aureth-labs/dsh-aurabot-qq-market-dev/blob/main/schemas/package.schema.json) 和 [market.schema.json](https://github.com/aureth-labs/dsh-aurabot-qq-market-dev/blob/main/schemas/market.schema.json)。


## 面板与编辑器类型

参考 `modules/auto-reply/client/`。在 `client.ts` 导出入口，在 `Panel.tsx` 写组件，在 `panel.css` 写样式。后端通过 `ctx.server` 提供面板调用的路由。

SDK 统一从 `@aurabot/plugin-api` 导入。VS Code 中对 `Ctx`、`Session` 或 `Bot` 使用「转到定义」，即可进入对应的声明文件。复制单个示例时保留其 `package.json` 中的 SDK 依赖即可。
