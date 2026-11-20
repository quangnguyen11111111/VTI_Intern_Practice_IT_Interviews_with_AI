// Tác dụng: Đọc nội dung chữ từ file PDF (chạy trong tiến trình cô lập).
import { parseIsolated } from './isolated-parser';
import { IFileParser } from './IFileParser';


export class PdfParser implements IFileParser {
  async parse(buffer: Buffer): Promise<string> {
    return parseIsolated(buffer, 'pdf');
  }
}
