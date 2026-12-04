# 메타인지 일기장

일기를 쓰면 일기장이 `내 주인이 오늘 하루 이랬나보다.` 코멘트와 철학자 명언, 그리고 캘린더 한 줄 요약을 남겨주는 웹앱입니다.

## 모든 사용자가 API 키 없이 한 LLM 쓰게 배포하기 (Vercel)
1. `https://aistudio.google.com/apikey` 에서 무료 Gemini API 키를 발급받습니다.
2. `https://vercel.com` 에 GitHub 계정으로 로그인 → **Add New → Project** → `project-meta-diary` 저장소를 **Import** 합니다.
3. 배포 화면의 **Environment Variables** 에 아래 값을 추가한 뒤 **Deploy** 합니다.
   - Key(Name): `GEMINI_API_KEY`
   - Value: 발급받은 `AIza...` 키
4. 배포 완료 후 생성된 `https://xxx.vercel.app` 주소로 공유하면 모든 방문자가 키 입력 없이 공용 AI 답장을 받을 수 있습니다. (`api/reflect.js`가 자동으로 호출됩니다.)

## 정적 배포만 할 때 (GitHub Pages)
- GitHub Pages에서는 서버가 없어 기본 탑재 문맥 분석기로 동작하며, 원할 경우 방문자가 상단 `🔑 AI 키 연결 (기본)`에서 본인 API 키를 넣어 쓸 수 있습니다.
