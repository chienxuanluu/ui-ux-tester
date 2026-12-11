/* uiux-design-export: export selected Figma frames for section-level QA.
   Works without Dev Mode or a Figma token. */

figma.showUI(__html__, { width: 560, height: 620, themeColors: true });

function componentToHex(value) {
  return Math.round(value * 255).toString(16).padStart(2, '0');
}

function solidColor(fills) {
  if (!Array.isArray(fills)) return undefined;
  const solid = fills.find((paint) => paint && paint.type === 'SOLID' && paint.visible !== false);
  if (!solid || !solid.color) return undefined;
  return `#${componentToHex(solid.color.r)}${componentToHex(solid.color.g)}${componentToHex(solid.color.b)}`;
}

function textStyle(node) {
  if (!node.style) return undefined;
  const style = node.style;
  return {
    fontFamily: style.fontFamily,
    fontWeight: style.fontWeight,
    fontSize: style.fontSize,
    lineHeightPx: style.lineHeightPx,
    letterSpacing: style.letterSpacing,
    textCase: style.textCase,
    textAlignHorizontal: style.textAlignHorizontal,
    color: solidColor(node.fills)
  };
}

function collectTexts(node, out) {
  if (!node || node.visible === false) return;
  if (node.type === 'TEXT') {
    out.push({
      id: node.id,
      name: node.name,
      characters: node.characters,
      style: textStyle(node)
    });
  }
  if ('children' in node && Array.isArray(node.children)) {
    for (const child of node.children) collectTexts(child, out);
  }
}

function serializeFrame(node) {
  const bounds = node.absoluteBoundingBox;
  const texts = [];
  collectTexts(node, texts);
  const style = {
    paddingTop: typeof node.paddingTop === 'number' ? node.paddingTop : undefined,
    paddingRight: typeof node.paddingRight === 'number' ? node.paddingRight : undefined,
    paddingBottom: typeof node.paddingBottom === 'number' ? node.paddingBottom : undefined,
    paddingLeft: typeof node.paddingLeft === 'number' ? node.paddingLeft : undefined,
    itemSpacing: typeof node.itemSpacing === 'number' ? node.itemSpacing : undefined,
    cornerRadius: typeof node.cornerRadius === 'number' ? node.cornerRadius : undefined,
    backgroundColor: solidColor(node.fills)
  };
  return {
    id: node.id,
    name: node.name,
    type: node.type,
    bounds: bounds ? { width: bounds.width, height: bounds.height } : undefined,
    style,
    texts
  };
}

function selectedFrames() {
  const selection = figma.currentPage.selection;
  const frames = [];
  const frameTypes = ['FRAME', 'COMPONENT', 'COMPONENT_SET', 'SECTION'];
  for (const node of selection) {
    if (frameTypes.includes(node.type)) {
      const children = Array.isArray(node.children)
        ? node.children.filter((child) => frameTypes.includes(child.type))
        : [];
      const pageLike = /home|homepage|page|template|landing|index/i.test(node.name);
      if (children.length && pageLike) frames.push(...children);
      else frames.push(node);
    } else if (node.type === 'PAGE') {
      for (const child of node.children) {
        if (frameTypes.includes(child.type)) frames.push(child);
      }
    }
  }
  return frames;
}

const frames = selectedFrames();
if (frames.length === 0) {
  figma.ui.postMessage({
    type: 'error',
    message: 'Select at least one frame, component or section. Each selected frame becomes a design section.'
  });
} else {
  figma.ui.postMessage({
    type: 'export',
    data: {
      source: 'figma-plugin',
      file: { name: figma.root.name, key: figma.fileKey || '' },
      exportedAt: new Date().toISOString(),
      frames: frames.map(serializeFrame)
    }
  });
}

figma.ui.onmessage = (message) => {
  if (message.type === 'notify') figma.notify(message.message);
  if (message.type === 'close') figma.closePlugin();
};