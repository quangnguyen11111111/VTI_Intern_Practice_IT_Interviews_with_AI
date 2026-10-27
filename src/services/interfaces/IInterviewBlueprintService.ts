export interface IInterviewBlueprintService {
  getAllBlueprints(query: any): Promise<{ blueprints: any[]; pagination: any }>;
  getBlueprintById(id: string): Promise<any>;
  createBlueprint(data: any, actorId: string, requestId: string): Promise<any>;
  updateBlueprint(id: string, data: any, actorId: string, requestId: string): Promise<any>;
  publishBlueprint(id: string, actorId: string, requestId: string): Promise<any>;
  archiveBlueprint(id: string, actorId: string, requestId: string): Promise<any>;
}
