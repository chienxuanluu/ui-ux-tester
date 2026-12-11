import type {
  FigmaExport,
  FigmaExportFrame,
  FigmaFrameStyle,
  FigmaText,
  FigmaTextStyle
} from './figma-export.js';

interface FigmaColor {
  r: number;
  g: number;
  b: number;
  a?: number;
}

interface FigmaPaint {
  type?: string;
  visible?: boolean;
  color?: FigmaColor;
}

interface FigmaRestNode {
  id: string;
  name: string;
  type: string;
  characters?: string;
  absoluteBoundingBox?: { width: number; height: number };
  paddingTop?: number;
  paddingRight?: number;
  paddingBottom?: number;
  paddingLeft?: number;
  itemSpacing?: number;
  cornerRadius?: number;
  fills?: FigmaPaint[];
  style?: {
    fontFamily?: string;
    fontWeight?: number;
    fontSize?: number;
    lineHeightPx?: number;
    letterSpacing?: number;
    textCase?: string;
    textAlignHorizontal?: string;
  };
  children?: FigmaRestNode[];
}

export interface FigmaRestResponse {
  nodes: Record<string, { document?: FigmaRestNode }>;
}

export function parseFigmaRef(ref: string): { fileKey: string; nodeId: string } {
  let url: URL;
  try {
    url = new URL(ref);
  } catch {
    throw new Error('Invalid Figma URL.');
  }
  const parts = url.pathname.split('/').filter(Boolean);
  const keyIndex = parts[0] === 'design' || parts[0] === 'file' ? 1 : 0;
  const fileKey = parts[keyIndex];
  const rawNode = url.searchParams.get('node-id') ?? '';
  const nodeId = rawNode.replace(/-/g, ':');
  if (!fileKey || !nodeId) {
    throw new Error('Figma URL must include /design/<fileKey> and ?node-id=<node>.');
  }
  return { fileKey, nodeId };
}

function toHex(value: number): string {
  return Math.round(Math.max(0, Math.min(1, value)) * 255)
    .toString(16)
    .padStart(2, '0');
}

function colorHex(color?: FigmaColor): string | undefined {
  if (!color) return undefined;
  return `#${toHex(color.r)}${toHex(color.g)}${toHex(color.b)}`;
}

function solidColor(fills?: FigmaPaint[]): string | undefined {
  if (!Array.isArray(fills)) return undefined;
  const solid = fills.find((paint) => paint?.type === 'SOLID' && paint.visible !== false);
  return colorHex(solid?.color);
}

function textStyle(node: FigmaRestNode): FigmaTextStyle | undefined {
  if (!node.style) return undefined;
  return {
    fontFamily: node.style.fontFamily,
    fontWeight: node.style.fontWeight,
    fontSize: node.style.fontSize,
    lineHeightPx: node.style.lineHeightPx,
    letterSpacing: node.style.letterSpacing,
    textCase: node.style.textCase,
    textAlignHorizontal: node.style.textAlignHorizontal,
    color: solidColor(node.fills)
  };
}

function collectTexts(node: FigmaRestNode, out: FigmaText[]): void {
  if (node.type === 'TEXT') {
    out.push({ id: node.id, name: node.name, characters: node.characters, style: textStyle(node) });
  }
  for (const child of node.children ?? []) collectTexts(child, out);
}

function frameStyle(node: FigmaRestNode): FigmaFrameStyle {
  return {
    paddingTop: node.paddingTop,
    paddingRight: node.paddingRight,
    paddingBottom: node.paddingBottom,
    paddingLeft: node.paddingLeft,
    itemSpacing: node.itemSpacing,
    cornerRadius: node.cornerRadius,
    backgroundColor: solidColor(node.fills)
  };
}

function serializeFrame(node: FigmaRestNode): FigmaExportFrame {
  const texts: FigmaText[] = [];
  collectTexts(node, texts);
  return {
    id: node.id,
    name: node.name,
    type: node.type,
    bounds: node.absoluteBoundingBox
      ? { width: node.absoluteBoundingBox.width, height: node.absoluteBoundingBox.height }
      : undefined,
    style: frameStyle(node),
    texts
  };
}

function topFrames(document: FigmaRestNode): FigmaRestNode[] {
  const frameTypes = ['FRAME', 'COMPONENT', 'COMPONENT_SET', 'SECTION'];
  const frames = (document.children ?? []).filter((node) => frameTypes.includes(node.type));
  const pageLike = document.type === 'CANVAS' || document.type === 'PAGE' || document.type === 'SECTION';
  const namedLikePage = /home|homepage|page|template|landing|index/i.test(document.name);
  if (frames.length && (pageLike || namedLikePage)) return frames;
  if (frameTypes.includes(document.type)) return [document];
  return frames.length ? frames : [document];
}

export function figmaRestToExport(response: FigmaRestResponse, ref: string): FigmaExport {
  const { fileKey, nodeId } = parseFigmaRef(ref);
  const root =
    response.nodes?.[nodeId]?.document ??
    Object.values(response.nodes ?? {}).find((entry) => entry.document)?.document;
  if (!root) throw new Error('Figma response did not contain a document node.');
  return {
    source: 'figma-rest',
    file: { name: root.name, key: fileKey },
    exportedAt: new Date().toISOString(),
    frames: topFrames(root).map(serializeFrame)
  };
}

export async function fetchFigmaExport(
  ref: string,
  token: string,
  fetchImpl: typeof fetch = fetch
): Promise<FigmaExport> {
  const { fileKey, nodeId } = parseFigmaRef(ref);
  const url = `https://api.figma.com/v1/files/${encodeURIComponent(fileKey)}/nodes?ids=${encodeURIComponent(nodeId)}`;
  const response = await fetchImpl(url, {
    headers: { 'X-Figma-Token': token }
  });
  if (!response.ok) {
    throw new Error(`Figma API ${response.status} ${response.statusText}`.trim());
  }
  const json = (await response.json()) as FigmaRestResponse;
  return figmaRestToExport(json, ref);
}