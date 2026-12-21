// fontkit ships no type declarations. This declares only the part of its API
// that lib/capabilities/records/pdf.ts uses: create() and the glyph-coverage
// check on the font it returns.
declare module 'fontkit' {
  export interface FontGlyphCoverage {
    hasGlyphForCodePoint(codePoint: number): boolean;
  }

  export function create(bytes: Uint8Array): FontGlyphCoverage;
}
