// Tác dụng: Khai báo (interface) các hàm của service quản lý cây kỹ năng. Dùng làm token để inject qua
//   DI.
export interface ISkillNodeService {
  getAllSkillNodes(query: any): Promise<{ skillNodes: any[]; pagination: any }>;
  getSkillNodeById(id: string): Promise<any>;
  updateSkillNode(id: string, data: any, actorId: string, requestId: string): Promise<any>;
  approveSkillNode(id: string, actorId: string, requestId: string): Promise<any>;
}
