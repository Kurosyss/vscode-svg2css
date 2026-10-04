import * as vscode from 'vscode';
import { convertSvg } from './converter';

const WEB_STUDIO_URL = 'https://svg2css.com';
const DOCS_URL = 'https://svg2css.com/docs';

type TargetFormat = 'background' | 'mask' | 'tailwind' | 'data-uri' | 'base64';

interface FormatConfig {
  format: TargetFormat;
  label: string;
}

const FORMAT_CONFIGS: Record<string, FormatConfig> = {
  'svg2css.copyBackground': {
    format: 'background',
    label: 'CSS background-image'
  },
  'svg2css.copyMask': {
    format: 'mask',
    label: 'CSS mask-image (currentColor)'
  },
  'svg2css.copyTailwind': {
    format: 'tailwind',
    label: 'Tailwind CSS class'
  },
  'svg2css.copyDataUri': {
    format: 'data-uri',
    label: 'URL-encoded Data URI'
  },
  'svg2css.copyBase64': {
    format: 'base64',
    label: 'Base64 Data URI'
  }
};

/**
 * Extract SVG string from either explorer Uri or active editor selection.
 */
async function resolveSvgContent(uri?: vscode.Uri): Promise<{ content: string; source: string } | null> {
  // Case 1: Triggered from File Explorer on an .svg file
  if (uri && uri.fsPath) {
    try {
      const fileBytes = await vscode.workspace.fs.readFile(uri);
      const content = Buffer.from(fileBytes).toString('utf8');
      return { content, source: uri.fsPath };
    } catch (e: any) {
      vscode.window.showErrorMessage(`Failed to read file: ${e.message}`);
      return null;
    }
  }

  // Case 2: Active text editor
  const editor = vscode.window.activeTextEditor;
  if (editor) {
    const selection = editor.selection;
    if (!selection.isEmpty) {
      const selectedText = editor.document.getText(selection);
      return { content: selectedText, source: 'selection' };
    }

    // If no text selected, but file is .svg or xml, grab whole document
    const docText = editor.document.getText();
    if (editor.document.languageId === 'svg' || editor.document.fileName.endsWith('.svg') || /<svg[\s>]/i.test(docText)) {
      return { content: docText, source: editor.document.fileName };
    }
  }

  return null;
}

/**
 * Handler for conversion commands.
 */
async function handleConversion(commandId: string, uri?: vscode.Uri) {
  const config = FORMAT_CONFIGS[commandId];
  if (!config) return;

  const resolved = await resolveSvgContent(uri);

  if (!resolved || !resolved.content.trim()) {
    const choice = await vscode.window.showWarningMessage(
      'SVG2CSS: No SVG file or code selection found.',
      'Open Web Studio',
      'Cancel'
    );
    if (choice === 'Open Web Studio') {
      vscode.env.openExternal(vscode.Uri.parse(WEB_STUDIO_URL));
    }
    return;
  }

  const result = convertSvg(resolved.content, config.format);

  if (!result.success) {
    vscode.window.showErrorMessage(`SVG2CSS Error: ${result.error}`);
    return;
  }

  // Copy output to clipboard
  await vscode.env.clipboard.writeText(result.output);

  // Success notification with link to interactive web studio
  const savingsNotice = result.savingsPercent > 0 ? ` (-${result.savingsPercent}% size)` : '';
  const message = `Copied ${config.label} to clipboard!${savingsNotice}`;

  const action = await vscode.window.showInformationMessage(
    message,
    'Preview in Web Studio',
    'Docs'
  );

  if (action === 'Preview in Web Studio') {
    vscode.env.openExternal(vscode.Uri.parse(WEB_STUDIO_URL));
  } else if (action === 'Docs') {
    vscode.env.openExternal(vscode.Uri.parse(DOCS_URL));
  }
}

export function activate(context: vscode.ExtensionContext) {
  // Register all copy commands
  for (const commandId of Object.keys(FORMAT_CONFIGS)) {
    const disposable = vscode.commands.registerCommand(commandId, (uri?: vscode.Uri) => {
      handleConversion(commandId, uri);
    });
    context.subscriptions.push(disposable);
  }

  // Register Open Web Studio command
  context.subscriptions.push(
    vscode.commands.registerCommand('svg2css.openWebStudio', () => {
      vscode.env.openExternal(vscode.Uri.parse(WEB_STUDIO_URL));
    })
  );
}

export function deactivate() {}
