/** svg-to-pdfkit 는 타입을 싣고 오지 않습니다. lib/card-print.ts 가 쓰는 만큼만 적습니다. */
declare module "svg-to-pdfkit" {
  type Color = [number[], number];
  type Options = {
    width?: number;
    height?: number;
    preserveAspectRatio?: string;
    assumePt?: boolean;
    colorCallback?: (color: Color | undefined, raw?: string) => Color | undefined;
    warningCallback?: (message: string) => void;
    fontCallback?: (family: string, bold: boolean, italic: boolean, options: Record<string, unknown>) => string;
  };
  export default function SVGtoPDF(doc: PDFKit.PDFDocument, svg: string, x?: number, y?: number, options?: Options): void;
}
