# AuraBot V2 插件模板

一个目录对应一个可独立安装的插件。开发时从 `@aurabot/plugin-api` 导入类型、Schema、消息元素和 Bot 基类。模板的 `vendor/` 保存与框架同版的 SDK 包，宿主运行时提供这些接口。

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

从 `modules/ping` 复制一份开始，改目录名、`package.json` 的 name 和插件导出的 name。在包清单中使用完整作用域名，例如 `@aurabot-plugin/ping`。配置表单由 Schema 生成。

如果新插件提供服务，按服务给包起名。例如 Puppeteer 浏览器服务用 `@my-scope/puppeteer`，数据库驱动用 `@my-scope/database-xxx`，后缀写存储后端。其他类别见[社区服务插件命名](https://aureth-labs.github.io/dsh-aurabot-qq-docs/dev/market-publish#社区服务插件命名)。

## 编译和试运行

```sh
pnpm install --frozen-lockfile
pnpm --dir modules/ping run check
pnpm --dir modules/ping run build
pnpm run dry-run
```

本地开发可把源码包放入控制台显示的本地插件目录。入口由 package.json 的 main 指定；使用源码热重载时将它设为 `src/index.ts`。保存后宿主重新加载插件并回收原实例的监听和定时器。发行清单的 main 应指向编译产物，例如 `lib/index.js`。

## 选用示例

| 目录 | 可以参考的写法 |
| --- | --- |
| remind | 会话目标和随插件卸载自动取消的定时器 |
| ping | 最短的指令调用路径 |
| auto-reply | 中间件、规则测试接口、TSX 配置面板 |
| bv-parse | 从入站消息识别视频链接 |

## 发行

`pnpm run dry-run` 将 ZIP 写入根目录的 dist。正式发布由仓库工作流根据插件版本生成 Release，并将下载地址、字节数和 SHA-256 写回各包清单。将该清单的稳定链接交给市场收录。


## 面板与编辑器类型

参考 `modules/auto-reply/client/`。在 `client.ts` 导出入口，在 `Panel.tsx` 写组件，在 `panel.css` 写样式。后端通过 `ctx.server` 提供面板调用的路由。

SDK 统一从 `@aurabot/plugin-api` 导入。VS Code 中对 `Ctx`、`Session` 或 `Bot` 使用「转到定义」，即可进入对应的声明文件。模板仓根目录的 `vendor/` 随示例提供开发依赖。
