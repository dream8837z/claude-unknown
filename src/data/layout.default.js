// 기본 배치. 좌표는 평면 cm(원점 = 침실 남서 모서리, +x 동, +y 북), rot 0 = 정면이 남쪽(창 쪽).
// 냉장고·세탁기·전자레인지·인덕션·에어컨·붙박이장·신발장·팬트리는 집에 기본으로 달려 있어 여기 넣지 않는다.
export const DEFAULT_LAYOUT = [
  // 침실: 라지킹 침대를 창과 수직(머리맡이 창 쪽)으로, 양옆 협탁
  { type: 'bedLK', x: 146, y: 130, rot: 180 },
  { type: 'nightstand', x: 26, y: 42, rot: 180 },
  { type: 'nightstand', x: 266, y: 42, rot: 180 },
  // 거실: 서쪽 벽 소파 ↔ 동쪽 벽 TV, 가운데 러그, 소파 옆 협탁
  { type: 'sofa3', x: 351, y: 170, rot: 90, v: { fabric: 'oat', wood: 'oak' } },
  { type: 'tvConsole', x: 610, y: 205, rot: 270 },
  { type: 'tv55', x: 610, y: 205, rot: 270, h: 45 },
  { type: 'rug', x: 470, y: 188, rot: 90, v: { tone: 'sage' } },
  { type: 'sideTable', x: 328, y: 40, rot: 0 },
  // 거실 북쪽(주방 카운터 앞): 컴퓨터 책상 + 의자
  { type: 'deskSet', x: 600, y: 370, rot: 270 },
  { type: 'officeChair', x: 535, y: 370, rot: 90 },
  { type: 'plant', x: 328, y: 416, rot: 0 },
  // 반도형 카운터를 식탁으로: 스툴 2개
  { type: 'stool', x: 455, y: 522, rot: 0 },
  { type: 'stool', x: 525, y: 522, rot: 0 },
];
