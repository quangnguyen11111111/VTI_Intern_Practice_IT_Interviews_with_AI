// Tác dụng: Đọc nội dung chữ từ file DOCX (chạy trong tiến trình cô lập).
import { IFileParser } from './IFileParser';
import { parseIsolated } from './isolated-parser';

export class DocxParser implements IFileParser {
  async parse(buffer: Buffer): Promise<string> {
    return parseIsolated(buffer, 'docx');
  }
}
