// Tác dụng: Khai báo (interface) các hàm của service quản lý cấp độ kinh nghiệm. Dùng làm token để
//   inject qua DI.
export interface ILevelService {
  getAllLevels(query: any): Promise<{ levels: any[]; pagination: any }>;
  getLevelById(id: string): Promise<any>;
  createLevel(data: any, actorId: string, requestId: string): Promise<any>;
  updateLevel(id: string, data: any, actorId: string, requestId: string): Promise<any>;
  deleteLevel(id: string, actorId: string, requestId: string): Promise<any>;
}
