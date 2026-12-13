# AuraBot 插件模板

用 **Use this template** 创建自己的插件仓库。一个仓库可以维护多个插件，每个插件独立发版。

在 [AuraBot 主框架](https://github.com/aureth-labs/dsh-aurabot/tree/v2) 根目录运行 `pnpm clone 用户名/仓库名`，再用 `pnpm new weather` 创建插件。

在插件仓库运行 `pnpm install`，把新插件和锁文件一起提交。只有 `modules/` 下的插件参与开发加载和发布。[自动回复示例](./examples/auto-reply/) 仅供参考。

[写第一个插件](https://aureth-labs.github.io/dsh-aurabot-qq-docs/dev/first-plugin) · [编写面板](https://aureth-labs.github.io/dsh-aurabot-qq-docs/dev/panel) · [构建与发布](https://aureth-labs.github.io/dsh-aurabot-qq-docs/dev/build-release)
