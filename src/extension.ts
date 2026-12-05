import * as https from "node:https";
import * as path from "node:path";
import { randomBytes } from "node:crypto";
import * as vscode from "vscode";

const TOKEN_SECRET_KEY = "nlnoj.automationToken";
const SUBMISSIONS_URL = "https://nlnoj.top/otk/v1/submissions";
const SUBMISSION_PAGE_URL = "https://nlnoj.top/submissions/";
const PROBLEM_PAGE_URL = "https://nlnoj.top/problems/";
const PROBLEM_VIEW_ID = "nlnoj.problemView";
const PROBLEM_CONTAINER_COMMAND = "workbench.view.extension.nlnoj";

interface SubmissionResponse {
  id: string | number;
}

class QuickActionItem extends vscode.TreeItem {
  constructor(
    label: string,
    commandId: string,
    icon: string,
  ) {
    super(label, vscode.TreeItemCollapsibleState.None);
    this.command = { command: commandId, title: label };
    this.iconPath = new vscode.ThemeIcon(icon);
  }
}

class QuickActionsProvider
  implements vscode.TreeDataProvider<QuickActionItem>
{
  getTreeItem(element: QuickActionItem): vscode.TreeItem {
    return element;
  }

  getChildren(): QuickActionItem[] {
    return [
      new QuickActionItem(
        "提交当前文件",
        "nlnoj-vscode.submitCurrentFile",
        "cloud-upload",
      ),
      new QuickActionItem(
        "打开题目页",
        "nlnoj-vscode.openProblemPage",
        "globe",
      ),
      new QuickActionItem(
        "设置自动化令牌",
        "nlnoj-vscode.setToken",
        "key",
      ),
      new QuickActionItem(
        "清除自动化令牌",
        "nlnoj-vscode.clearToken",
        "trash",
      ),
    ];
  }
}

class ProblemPageViewProvider implements vscode.WebviewViewProvider {
  resolveWebviewView(webviewView: vscode.WebviewView): void {
    webviewView.webview.options = { enableScripts: true };
    webviewView.webview.html = this.getHtml();
    webviewView.webview.onDidReceiveMessage(async (message: unknown) => {
      if (
        !isRecord(message) ||
        (message.type !== "openProblem" &&
          message.type !== "openProblemExternal") ||
        typeof message.problem !== "string"
      ) {
        return;
      }

      const problem = message.problem.trim();
      if (!/^[A-Za-z0-9_-]+$/.test(problem)) {
        await webviewView.webview.postMessage({
          type: "error",
          message: "请输入有效的题目编号（字母、数字、下划线或连字符）。",
        });
        return;
      }

      const problemUrl = vscode.Uri.parse(
        `${PROBLEM_PAGE_URL}${encodeURIComponent(problem)}`,
      );
      try {
        if (message.type === "openProblemExternal") {
          const opened = await vscode.env.openExternal(problemUrl);
          if (!opened) {
            await webviewView.webview.postMessage({
              type: "error",
              message: "无法在浏览器中打开 NLNOJ 题目页。",
            });
          }
        } else {
          await vscode.commands.executeCommand(
            "simpleBrowser.show",
            problemUrl.toString(),
          );
          await webviewView.webview.postMessage({
            type: "status",
            message: "题目页已在 VS Code 内置浏览器中打开。",
          });
        }
      } catch (error) {
        const detail =
          error instanceof Error ? error.message : "发生了未知错误。";
        const target =
          message.type === "openProblemExternal" ? "浏览器" : "VS Code 内置浏览器";
        await webviewView.webview.postMessage({
          type: "error",
          message: `无法在${target}中打开 NLNOJ 题目页：${detail}`,
        });
      }
    });
  }

  private getHtml(): string {
    const nonce = randomBytes(16).toString("base64");
    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';">
  <title>NLNOJ 题目页</title>
  <style>
    body { padding: 0 12px 12px; color: var(--vscode-foreground); font-family: var(--vscode-font-family); }
    form { margin: 8px 0; }
    input { box-sizing: border-box; width: 100%; padding: 5px 7px; color: var(--vscode-input-foreground); background: var(--vscode-input-background); border: 1px solid var(--vscode-input-border, transparent); }
    button { width: 100%; margin-top: 8px; padding: 6px 8px; color: var(--vscode-button-foreground); background: var(--vscode-button-background); border: 0; cursor: pointer; }
    button:hover { background: var(--vscode-button-hoverBackground); }
    #status { min-height: 1.4em; font-size: 0.9em; }
  </style>
</head>
<body>
  <form id="problem-form">
    <input id="problem-id" type="text" placeholder="输入题目编号" aria-label="题目编号" autocomplete="off">
    <button type="submit">在 VS Code 中打开题目</button>
    <button id="open-external" type="button" class="secondary">在外部浏览器中打开</button>
  </form>
  <div id="status" role="status">输入题目编号，在 VS Code 内置浏览器或外部浏览器中查看题面。</div>
  <style>
    button.secondary { color: var(--vscode-button-secondaryForeground); background: var(--vscode-button-secondaryBackground); }
    button.secondary:hover { background: var(--vscode-button-secondaryHoverBackground); }
  </style>
  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    const form = document.getElementById("problem-form");
    const input = document.getElementById("problem-id");
    const status = document.getElementById("status");

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      vscode.postMessage({ type: "openProblem", problem: input.value });
    });
    document.getElementById("open-external").addEventListener("click", () => {
      vscode.postMessage({ type: "openProblemExternal", problem: input.value });
    });
    window.addEventListener("message", (event) => {
      const message = event.data;
      if (message.type === "error" || message.type === "status") {
        status.textContent = message.message;
      }
    });
  </script>
</body>
</html>`;
  }
}

export function activate(context: vscode.ExtensionContext): void {
  const problemPageProvider = new ProblemPageViewProvider();
  const quickActionsProvider = new QuickActionsProvider();
  context.subscriptions.push(
    vscode.commands.registerCommand("nlnoj-vscode.hello", () => {
      void vscode.window.showInformationMessage("NLNOJ extension is ready.");
    }),
    vscode.commands.registerCommand("nlnoj-vscode.setToken", () =>
      setAutomationToken(context),
    ),
    vscode.commands.registerCommand("nlnoj-vscode.clearToken", () =>
      clearAutomationToken(context),
    ),
    vscode.commands.registerCommand("nlnoj-vscode.submitCurrentFile", () =>
      submitCurrentFile(context),
    ),
    vscode.commands.registerCommand("nlnoj-vscode.openProblemPage", () =>
      vscode.commands.executeCommand(PROBLEM_CONTAINER_COMMAND),
    ),
    vscode.window.registerWebviewViewProvider(
      PROBLEM_VIEW_ID,
      problemPageProvider,
    ),
    vscode.window.registerTreeDataProvider(
      "nlnoj.actionsView",
      quickActionsProvider,
    ),
  );
}

export function deactivate(): void {}

async function setAutomationToken(
  context: vscode.ExtensionContext,
): Promise<void> {
  const token = await vscode.window.showInputBox({
    title: "NLNOJ Automation Token",
    prompt: "输入自动化令牌。令牌仅保存在 VS Code 安全存储中。",
    password: true,
    ignoreFocusOut: true,
  });

  if (token === undefined) {
    return;
  }

  if (!token.trim()) {
    void vscode.window.showErrorMessage("自动化令牌不能为空。");
    return;
  }

  await context.secrets.store(TOKEN_SECRET_KEY, token.trim());
  void vscode.window.showInformationMessage("NLNOJ 自动化令牌已安全保存。");
}

async function clearAutomationToken(
  context: vscode.ExtensionContext,
): Promise<void> {
  const confirmation = await vscode.window.showWarningMessage(
    "确定要删除已保存的 NLNOJ 自动化令牌吗？",
    { modal: true },
    "删除令牌",
  );

  if (confirmation === "删除令牌") {
    await context.secrets.delete(TOKEN_SECRET_KEY);
    void vscode.window.showInformationMessage("已删除 NLNOJ 自动化令牌。");
  }
}

async function submitCurrentFile(
  context: vscode.ExtensionContext,
): Promise<void> {
  const editor = vscode.window.activeTextEditor;
  if (!editor) {
    void vscode.window.showErrorMessage("请先打开要提交的代码文件。");
    return;
  }

  const token = await context.secrets.get(TOKEN_SECRET_KEY);
  if (!token) {
    void vscode.window.showErrorMessage(
      "尚未配置 NLNOJ 自动化令牌。请先运行「NLNOJ: Set Automation Token」。",
    );
    return;
  }

  const problem = await vscode.window.showInputBox({
    title: "提交到 NLNOJ",
    prompt: "输入题目编号",
    placeHolder: "例如 P1007",
    value: path.parse(editor.document.fileName).name,
    ignoreFocusOut: true,
  });
  if (problem === undefined) {
    return;
  }
  if (!problem.trim()) {
    void vscode.window.showErrorMessage("题目编号不能为空。");
    return;
  }

  const language = await vscode.window.showInputBox({
    title: "提交到 NLNOJ",
    prompt: "输入 NLNOJ 使用的语言标识",
    placeHolder: "例如 cpp、python",
    value: getDefaultLanguage(editor.document.languageId),
    ignoreFocusOut: true,
  });
  if (language === undefined) {
    return;
  }
  if (!language.trim()) {
    void vscode.window.showErrorMessage("语言标识不能为空。");
    return;
  }

  try {
    const submission = await postSubmission(
      token,
      problem.trim(),
      language.trim(),
      editor.document.getText(),
    );
    try {
      await vscode.commands.executeCommand(
        "simpleBrowser.show",
        `${SUBMISSION_PAGE_URL}${encodeURIComponent(String(submission.id))}`,
      );
      void vscode.window.showInformationMessage(
        `已提交到 NLNOJ，正在 VS Code 内打开评测记录：${submission.id}`,
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "发生了未知错误。";
      void vscode.window.showWarningMessage(
        `提交成功（编号：${submission.id}），但无法在 VS Code 内打开评测页面：${message}`,
      );
    }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "发生了未知错误。";
    void vscode.window.showErrorMessage(`提交失败：${message}`);
  }
}

function getDefaultLanguage(languageId: string): string {
  const languageIds: Record<string, string> = {
    c: "c",
    cpp: "cpp",
    go: "go",
    java: "java",
    javascript: "javascript",
    python: "python",
    rust: "rust",
    typescript: "typescript",
  };

  return languageIds[languageId] ?? languageId;
}

function postSubmission(
  token: string,
  problem: string,
  language: string,
  source: string,
): Promise<SubmissionResponse> {
  const requestBody = JSON.stringify({ problem, language, source });

  return new Promise((resolve, reject) => {
    const request = https.request(
      SUBMISSIONS_URL,
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json; charset=utf-8",
          "Content-Length": Buffer.byteLength(requestBody),
        },
      },
      (response) => {
        let responseBody = "";
        response.setEncoding("utf8");
        response.on("data", (chunk: string) => {
          responseBody += chunk;
        });
        response.on("end", () => {
          const statusCode = response.statusCode;
          if (statusCode === undefined) {
            reject(new Error("NLNOJ 响应缺少 HTTP 状态码。"));
            return;
          }

          let payload: unknown;
          try {
            payload = JSON.parse(responseBody);
          } catch {
            reject(
              new Error(
                `NLNOJ 返回了无效 JSON（HTTP ${statusCode}）。`,
              ),
            );
            return;
          }

          if (statusCode < 200 || statusCode >= 300) {
            const apiError = getApiError(payload);
            reject(
              new Error(
                apiError
                  ? `HTTP ${statusCode}：${apiError}`
                  : `NLNOJ 返回 HTTP ${statusCode}。`,
              ),
            );
            return;
          }

          if (
            !isRecord(payload) ||
            (typeof payload.id !== "string" &&
              typeof payload.id !== "number") ||
            String(payload.id).length === 0
          ) {
            reject(new Error("NLNOJ 响应缺少有效的提交编号。"));
            return;
          }

          resolve({ id: payload.id });
        });
      },
    );

    request.setTimeout(30_000, () => {
      request.destroy(new Error("连接 NLNOJ 超时。"));
    });
    request.on("error", reject);
    request.end(requestBody);
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getApiError(payload: unknown): string | undefined {
  if (
    isRecord(payload) &&
    typeof payload.error === "string" &&
    payload.error.trim()
  ) {
    return payload.error;
  }
  return undefined;
}
