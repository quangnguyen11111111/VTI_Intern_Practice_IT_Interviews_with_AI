// Tác dụng: Khai báo (interface) các hàm của service quản lý khung cấu trúc buổi phỏng vấn
//   (blueprint). Dùng làm token để inject qua DI.
export interface IInterviewBlueprintService {
  getAllBlueprints(query: any): Promise<{ blueprints: any[]; pagination: any }>;
  getBlueprintById(id: string): Promise<any>;
  createBlueprint(data: any, actorId: string, requestId: string): Promise<any>;
  updateBlueprint(id: string, data: any, actorId: string, requestId: string): Promise<any>;
  publishBlueprint(id: string, actorId: string, requestId: string): Promise<any>;
  archiveBlueprint(id: string, actorId: string, requestId: string): Promise<any>;
}
