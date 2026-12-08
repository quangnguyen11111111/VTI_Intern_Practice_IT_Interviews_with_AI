// Tác dụng: Trả sơ đồ luồng chức năng cho trang admin. Dữ liệu là file JSON đã sinh sẵn lúc phát triển
//   (import tĩnh nên được tsc chép vào dist/, server production không cần đọc mã nguồn).
import { injectable } from 'tsyringe';

import { ProjectMap } from './flow-types';
import generatedMap from './project-map.generated.json';

@injectable()
export class ProjectMapService {
  getMap(): ProjectMap {
    return generatedMap as ProjectMap;
  }
}
