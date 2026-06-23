# Codex용 인포그래픽 이미지 → Semantic SVG 구현 키트

이 폴더를 **Git 저장소 루트에 그대로 복사**하세요.

핵심 파일:

- `docs/CODEX_TASK_IMAGE_TO_SEMANTIC_SVG.md`: 1회성 구현 작업 명세
- `AGENTS.md`: Codex가 매 작업 전에 읽을 프로젝트 원칙
- `.agents/skills/infographic-image-to-semantic-svg/SKILL.md`: 반복 사용 가능한 Codex Skill
- `fixtures/references/`: 대화에서 제공된 뉴스 인포그래픽 참조 이미지
- `fixtures/specs/`: 이미지 속 사실값을 잠그는 입력 예시

## 가장 빠른 실행: Codex IDE

Codex 패널을 열고 다음처럼 입력합니다.

```text
@docs/CODEX_TASK_IMAGE_TO_SEMANTIC_SVG.md를 source of truth로 사용해.
먼저 저장소를 조사하고 Phase 0과 Phase 1만 구현해.
@fixtures/references/news-comparison-and-poll.jpeg를 첫 기준 이미지로 사용하고,
@fixtures/specs/news-comparison-and-poll.facts.json의 값은 절대 수정하지 마.
계획을 먼저 제시한 뒤 구현·테스트·렌더 검증까지 진행해.
```

이미지를 Codex 채팅 입력창에 드래그해서 함께 첨부해도 됩니다.

## Codex CLI 대화형 실행

```bash
codex \
  --image fixtures/references/news-comparison-and-poll.jpeg \
  "Read docs/CODEX_TASK_IMAGE_TO_SEMANTIC_SVG.md and implement Phase 0 and Phase 1 only. Treat fixtures/specs/news-comparison-and-poll.facts.json as immutable source of truth."
```

## Codex CLI 비대화형 실행

```bash
cat docs/CODEX_TASK_IMAGE_TO_SEMANTIC_SVG.md | \
  codex exec \
    --sandbox workspace-write \
    --image fixtures/references/news-comparison-and-poll.jpeg \
    -
```

비대화형 실행 전 Git 체크포인트를 남기는 것을 권장합니다.

## Skill로 반복 호출

Codex에서 `$`를 입력해 `infographic-image-to-semantic-svg` Skill을 선택하거나 다음처럼 요청합니다.

```text
$infographic-image-to-semantic-svg를 사용해서
fixtures/references/news-map-and-radial.jpeg를 편집 가능한 semantic SVG 템플릿으로 복원해.
사실값은 별도 spec 없이는 추정하지 말고 검토 대기 상태로 남겨.
```
