import { describe, it, expect } from 'vitest';
import { parseFigmaRef, figmaRestToExport, fetchFigmaExport } from '../../src/design/figma-rest.js';

const ref = 'https://www.figma.com/design/abc123/My-File?node-id=1552-29804';

const nodeResponse = {
  nodes: {
    '1552:29804': {
      document: {
        id: '1552:29804',
        name: 'Homepage',
        type: 'FRAME',
        children: [
          {
            id: '1:1',
            name: 'Hero',
            type: 'FRAME',
            absoluteBoundingBox: { width: 1440, height: 800 },
            paddingTop: 80,
            paddingBottom: 80,
            paddingLeft: 64,
            paddingRight: 64,
            itemSpacing: 24,
            fills: [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }],
            children: [
              {
                id: '1:2',
                name: 'Heading',
                type: 'TEXT',
                characters: 'Welcome',
                style: {
                  fontFamily: 'Assistant',
                  fontWeight: 600,
                  fontSize: 48,
                  lineHeightPx: 57.6,
                  letterSpacing: 0,
                  textAlignHorizontal: 'LEFT'
                },
                fills: [{ type: 'SOLID', color: { r: 0.1, g: 0.1, b: 0.1 } }]
              }
            ]
          }
        ]
      }
    }
  }
};

describe('Figma REST export', () => {
  it('parses file key and node id from a Figma link', () => {
    expect(parseFigmaRef(ref)).toEqual({ fileKey: 'abc123', nodeId: '1552:29804' });
  });

  it('converts a REST node tree into the shared export format', () => {
    const exported = figmaRestToExport(nodeResponse, ref);
    expect(exported.frames).toHaveLength(1);
    expect(exported.frames[0].name).toBe('Hero');
    expect(exported.frames[0].style?.paddingTop).toBe(80);
    expect(exported.frames[0].texts?.[0].style).toMatchObject({
      fontFamily: 'Assistant',
      fontWeight: 600,
      fontSize: 48,
      lineHeightPx: 57.6
    });
    expect(exported.frames[0].texts?.[0].style?.color).toBe('#1a1a1a');
  });

  it('sends the token in the header and never in the URL', async () => {
    let seenUrl = '';
    let seenHeaders: Record<string, string> = {};
    const mockFetch = async (url: string, init: any) => {
      seenUrl = String(url);
      seenHeaders = init.headers;
      return { ok: true, json: async () => nodeResponse } as any;
    };
    const exported = await fetchFigmaExport(ref, 'secret-token', mockFetch as any);
    expect(exported.frames[0].name).toBe('Hero');
    expect(seenUrl).toContain('abc123');
    expect(seenUrl).not.toContain('secret-token');
    expect(seenHeaders['X-Figma-Token']).toBe('secret-token');
  });
});