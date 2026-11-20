// Tác dụng: Interface chung cho mọi trạng thái phiên phỏng vấn (State pattern): getName, generate,
//   submit, saveProgress.




import { InterviewContext } from './InterviewContext';
import { GeneratePayload, SubmitPayload, SaveProgressPayload } from './types';

export type InterviewStatus = 
  | 'PENDING'
  | 'GENERATING'
  | 'IN_PROGRESS'
  | 'EVALUATING'
  | 'COMPLETED'
  | 'FAILED';

export interface IInterviewState {
  getName(): InterviewStatus;
  
  /**
   * Action to trigger AI generation of questions
   */
  generate(context: InterviewContext, payload: GeneratePayload): Promise<void>;
  
  /**
   * Action to submit answers and trigger evaluation
   */
  submit(context: InterviewContext, payload: SubmitPayload): Promise<void>;

  /**
   * Action to save progress incrementally
   */
  saveProgress(context: InterviewContext, payload: SaveProgressPayload): Promise<void>;
}
