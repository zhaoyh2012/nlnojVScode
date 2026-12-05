# NLNOJ VS Code 插件

这是一个基于 TypeScript 的 VS Code 扩展，可以将当前编辑器中的代码提交到 NLNOJ。

## 开发环境

- Node.js 18 或更高版本
- Visual Studio Code

## 安装和运行

只是用的话可以只下nlnoj-vscode-0.0.1.vsix

在vscode扩展页面点右上三个点中最后一个Install from VSIX...并选入文件nlnoj-vscode-0.0.1.vsix。

1. 运行 **NLNOJ: Set Automation Token**，输入自动化令牌。令牌保存在 VS Code `SecretStorage` 中，不会写入项目文件。
2. 打开要提交的代码文件，运行 **NLNOJ: Submit Current File**。
3. 输入题目编号和评测机使用的语言标识（例如 `cpp` 或 `python`）。提交内容取自当前编辑器，包括尚未保存的改动；提交成功后会自动在 VS Code 内置浏览器打开该提交的评测记录。
4. 运行 **NLNOJ: Show Problem Page**，在右侧 NLNOJ 视图中输入题目编号。点击“在 VS Code 中打开题目”会使用 VS Code 内置浏览器显示题面；也可以点击“在外部浏览器中打开”。

提交使用 `https://nlnoj.top/otk/v1/submissions` 的 OTK Remote 协议。若站点尚未启用该协议，插件会显示服务端返回的错误。运行 **NLNOJ: Clear Automation Token** 可删除本机保存的令牌。

## 项目结构

- `src/extension.ts`：扩展入口、令牌管理和代码提交
- `package.json`：扩展清单、命令声明和 npm 脚本
- `tsconfig.json`：TypeScript 编译配置

NLNOJ 题目页地址使用 `https://nlnoj.top/problems/题号`。题目页和提交记录使用 VS Code 内置浏览器显示，需要当前 VS Code 版本提供 Simple Browser 功能。
