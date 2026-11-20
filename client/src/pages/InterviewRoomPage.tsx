// Tác dụng: Trang phòng phỏng vấn: chọn ConversationRoom (hội thoại) hoặc InterviewRoom (kiểu cũ)
//   (route /interview/:sessionId).
import React from 'react';
import { useParams, Navigate } from 'react-router-dom';
import { InterviewRoom } from '../features/InterviewRoom/InterviewRoom';

export const InterviewRoomPage: React.FC = () => {
  const { sessionId } = useParams<{ sessionId: string }>();

  if (!sessionId) {
    return <Navigate to="/setup" replace />;
  }

  return (
    <div className="bg-surface-2">
      <InterviewRoom />
    </div>
  );
};
