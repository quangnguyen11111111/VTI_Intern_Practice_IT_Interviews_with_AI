// Tác dụng: Kiểm thử tiện ích cây sơ đồ: tìm đường đi, lấy id mở được, tìm kiếm không dấu theo file /
//   hàm / mô tả.
import { describe, expect, it } from 'vitest';

import { collectExpandableIds, fileBaseName, findPath, searchNodes, toRootNode } from './treeUtils';
import type { ProjectMapFeature } from './types';

const feature: ProjectMapFeature = {
  id: 'conversation',
  title: 'Phỏng vấn theo lượt',
  group: 'INTERVIEW',
  summary: 'Tóm tắt',
  nodeCount: 3,
  children: [
    {
      id: 'conversation.0',
      title: 'Gửi câu trả lời',
      layer: 'api-client',
      file: 'client/src/services/api/interviewApi.ts',
      symbols: ['answerTurn'],
      children: [
        {
          id: 'conversation.0.0',
          title: 'Xử lý một lượt',
          layer: 'service',
          file: 'src/services/conversation/ConversationService.ts',
          symbols: ['answerTurn'],
          children: []
        }
      ]
    },
    { id: 'conversation.1', title: 'Đếm giờ', layer: 'hook', children: [] }
  ]
};

const descriptions = {
  'src/services/conversation/ConversationService.ts': 'Nhận một câu trả lời, quyết định câu tiếp theo.'
};

describe('treeUtils', () => {
  const root = toRootNode(feature);

  it('findPath trả đường từ gốc tới ô', () => {
    expect(findPath(root, 'conversation.0.0')?.map((item) => item.id)).toEqual([
      'conversation',
      'conversation.0',
      'conversation.0.0'
    ]);
    expect(findPath(root, 'khong-co')).toBeNull();
  });

  it('collectExpandableIds chỉ lấy ô có con', () => {
    expect(collectExpandableIds(root)).toEqual(['conversation', 'conversation.0']);
  });

  it('searchNodes tìm theo tên hàm và trả trail cha', () => {
    const hits = searchNodes([feature], 'answerTurn', descriptions);
    expect(hits.map((hit) => hit.node.id)).toEqual(['conversation.0', 'conversation.0.0']);
    expect(hits[1].trail).toEqual(['Gửi câu trả lời']);
  });

  it('searchNodes không phân biệt dấu và tìm được trong mô tả file', () => {
    expect(searchNodes([feature], 'dem gio').map((hit) => hit.node.id)).toEqual(['conversation.1']);
    expect(searchNodes([feature], 'quyet dinh cau tiep', descriptions).map((hit) => hit.node.id)).toEqual([
      'conversation.0.0'
    ]);
    expect(searchNodes([feature], '   ')).toEqual([]);
  });

  it('fileBaseName lấy tên file cuối', () => {
    expect(fileBaseName('src/services/fit/FitEngine.ts')).toBe('FitEngine.ts');
  });
});
