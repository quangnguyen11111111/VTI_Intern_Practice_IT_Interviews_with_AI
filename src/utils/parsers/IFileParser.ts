// Tác dụng: Interface chung cho các bộ đọc file.
export interface IFileParser {
  parse(buffer: Buffer): Promise<string>;
}
