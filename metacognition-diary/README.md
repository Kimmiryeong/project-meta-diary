# 메타인지 일기장

일기를 쓰면 일기장이 `내 주인이 오늘 하루 이랬나보다.` 코멘트와 철학자 명언, 그리고 캘린더 한 줄 요약을 남겨주는 정적 웹앱입니다.

## 포함된 배포용 파일
- `index.html`, `styles.css`, `app.js` — 앱 본체 (빌드 과정 없이 바로 실행)
- `og-image.png` (1200×630) — 카카오톡/SNS 링크 공유 썸네일
- `favicon.svg` — 브라우저 탭 아이콘

## 무료 배포 방법 (택 1)
1. **Netlify Drop (가장 간단)**
   - `https://app.netlify.com/drop` 에 접속해 이 프로젝트 폴더를 통째로 끌어다 놓으면 즉시 공유 URL이 생성됩니다.
2. **Vercel**
   - GitHub 저장소에 이 폴더를 push한 뒤 `https://vercel.com` 에서 해당 저장소를 Import → Deploy 하세요. (Framework Preset: `Other`)
3. **GitHub Pages**
   - GitHub 저장소 `Settings → Pages` 에서 `Deploy from a branch` (`main` / `/ (root)`)를 선택하면 배포됩니다.

## 카카오톡 공유 썸네일 팁
배포 URL(예: `https://my-diary.vercel.app`)이 정해진 뒤에는 `index.html`의 `og:image`, `twitter:image` 경로를 `./og-image.png` 대신 **절대 주소(`https://my-diary.vercel.app/og-image.png`)**로 바꿔 두면 카카오톡 공유 시 이미지 인식률이 가장 안정적입니다.
변경 후에는 카카오 공유 디버거(`https://developers.kakao.com/tool/debugger/sharing`)에서 캐시를 한 번 초기화해 주세요.
